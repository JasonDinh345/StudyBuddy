import dotenv from "dotenv";
import express from "express";
import {
    createUser,
    findOrCreateGoogleUser,
    findUserByEmail,
    findUserById
} from "./db.js";
import session from "express-session";
import fs from "node:fs";
import swaggerUi from "swagger-ui-express";
import YAML from "yaml";
import bcrypt from "bcrypt";
dotenv.config();
dotenv.config({ path: "../.env" });

const spec = YAML.parse(
    fs.readFileSync(new URL("./openapi.yaml", import.meta.url), "utf8")
);

const app = express();
const PORT = process.env.PORT || 3003;
const SERVICE_API_KEY = process.env.SERVICE_API_KEY || "tcss460-secret";
app.use(express.json());
app.use("/docs", swaggerUi.serve, swaggerUi.setup(spec));
app.use(
    session({
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            secure: false, // true in production with HTTPS
            sameSite: "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000
        }
    })
);
// Public health check for gateway monitoring
app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "user-service", port: Number(PORT) });
});

function requireApiKey(req, res, next) {
    if (req.header("x-api-key") !== SERVICE_API_KEY) {
        return res
            .status(401)
            .json({ error: "Missing or invalid x-api-key header." });
    }
    next();
}
app.get("/google/login", requireApiKey, (req, res) => {
    const googleURL = new URL("https://accounts.google.com/o/oauth2/v2/auth");

    googleURL.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID);

    googleURL.searchParams.set(
        "redirect_uri",
        `${process.env.GATEWAY_URL}/api/user/callback`
    );

    googleURL.searchParams.set("response_type", "code");

    googleURL.searchParams.set("scope", "openid email profile");

    res.redirect(googleURL.toString());
});
app.post("/login", requireApiKey, async (req, res) => {
    const { email, password } = req.body;
    if (!email.trim() || !password.trim()) {
        return res.status(400).json({ message: "Invalid Input" });
    }

    const user = findUserByEmail(email);

    if (!user) {
        return res
            .status(401)
            .json({ message: "Incorrect Email  or Password" });
    } else if (user.googleId) {
        return res.status(409).json({
            message: "Email in use! Please use original login method!"
        });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
        return res
            .status(401)
            .json({ message: "Incorrect Email  or Password" });
    }

    // Regenerate session to prevent session fixation

    await new Promise((resolve, reject) => {
        req.session.regenerate((err) => {
            if (err) return reject(err);

            req.session.userId = user.id;

            req.session.save((err) => {
                if (err) return reject(err);
                resolve();
            });
        });
    });

    res.status(200).json({ message: "Successful Login" });
});
app.get("/callback", requireApiKey, async (req, res) => {
    try {
        const { code } = req.query;

        const tokenResponse = await fetch(
            "https://oauth2.googleapis.com/token",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body: new URLSearchParams({
                    code,
                    client_id: process.env.GOOGLE_CLIENT_ID,
                    client_secret: process.env.GOOGLE_CLIENT_SECRET,
                    redirect_uri: `${process.env.GATEWAY_URL}/api/user/callback`,
                    grant_type: "authorization_code"
                })
            }
        );

        const tokens = await tokenResponse.json();

        if (!tokenResponse.ok) {
            console.error("Google token exchange failed:", tokens);
            throw new Error(tokens.error_description || tokens.error);
        }

        // Retrieve Google user information
        const userResponse = await fetch(
            "https://www.googleapis.com/oauth2/v3/userinfo",
            {
                headers: {
                    Authorization: `Bearer ${tokens.access_token}`
                }
            }
        );

        const googleUser = await userResponse.json();

        if (!userResponse.ok || !googleUser.sub || !googleUser.email_verified) {
            throw new Error("Failed to verify Google user");
        }

        // Find or create user in your User Service
        const user = await findOrCreateGoogleUser({
            googleId: googleUser.sub,
            email: googleUser.email,
            username: googleUser.name
        });

        if (!user) {
            throw new Error("Failed to create or retrieve user");
        }

        // Regenerate session to prevent session fixation
        await new Promise((resolve, reject) => {
            req.session.regenerate((err) => {
                if (err) return reject(err);

                req.session.userId = user.id;

                req.session.save((err) => {
                    if (err) return reject(err);
                    resolve();
                });
            });
        });

        res.redirect(process.env.FRONTEND_URL);
    } catch (error) {
        console.error(error);

        res.redirect(process.env.FRONTEND_URL + "/login");
    }
});
app.post("/register", requireApiKey, async (req, res) => {
    const { username, password, email } = req.body;
    console.log(req.body);
    if (!username.trim() || !password.trim() || !email.trim()) {
        return res.status(400).json({ message: "Invalid Input" });
    } else if (username.length < 5) {
        return res.status(400).json({ message: "Username too short!" });
    } else if (password.length < 8) {
        return res.status(400).json({ message: "Password too short!" });
    }
    const existingUser = findUserByEmail(email);
    if (existingUser) {
        return res.status(409).json({ message: "Email already in use!" });
    }
    const hashedPass = await bcrypt.hash(password, 10);
    const user = await createUser({ username, email, password: hashedPass });
    await new Promise((resolve, reject) => {
        req.session.regenerate((err) => {
            if (err) return reject(err);

            req.session.userId = user.id;

            req.session.save((err) => {
                if (err) return reject(err);
                resolve();
            });
        });
    });

    res.status(201).json({
        message: "Successful Registration"
    });
});
app.get("/me", requireApiKey, async (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({
            authenticated: false
        });
    }
    const user = await findUserById(req.session.userId);
    res.status(200).json({
        authenticated: true,
        user
    });
});
app.post("/logout", requireApiKey, (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({
                message: "Logout failed"
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            message: "Logged out successfully"
        });
    });
});
app.use((req, res) => {
    res.status(404).json({ error: `No route for ${req.method} ${req.path}.` });
});

app.use((err, req, res, next) => {
    res.status(err.status || 400).json({
        error: "Request body is not valid JSON."
    });
});

app.listen(PORT, () => {
    console.log(`User Service running at http://localhost:${PORT}`);
});
