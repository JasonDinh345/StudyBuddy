import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fs from "node:fs";
import swaggerUi from "swagger-ui-express";
import YAML from "yaml";

// check for a .env file in api-gateway first; if missing, use shared backend/.env
dotenv.config();
dotenv.config({ path: "../.env" });
const app = express();
app.use(
    cors({
        origin: process.env.FRONTEND_URL || "http://localhost:5173",
        credentials: true
    })
);
app.use(express.json());
const spec = YAML.parse(
    fs.readFileSync(new URL("./openapi.yaml", import.meta.url), "utf8")
);
app.use("/docs", swaggerUi.serve, swaggerUi.setup(spec));
const SERVICE_API_KEY = process.env.SERVICE_API_KEY || "tcss460-secret";
const SERVICES = {
    groq: process.env.GROQ_URL || "http://localhost:3001",
    decks: process.env.DECKS_URL || "http://localhost:3002",
    user: process.env.USER_URL || "http://localhost:3003"
};
const PORT = process.env.PORT || 3000;

async function forward(res, serviceName, targetPath, options = {}) {
    try {
        const response = await fetch(`${SERVICES[serviceName]}${targetPath}`, {
            method: options.method || "GET",
            headers: {
                "Content-Type": "application/json",
                "x-api-key": SERVICE_API_KEY,
                ...(options.cookie ? { cookie: options.cookie } : {})
            },
            body:
                options.body !== undefined
                    ? JSON.stringify(options.body)
                    : undefined,
            redirect: "manual"
        });
        const cookies = response.headers.getSetCookie?.() ?? [];

        if (cookies.length > 0) {
            res.setHeader("Set-Cookie", cookies);
        }
        if (response.status >= 300 && response.status < 400) {
            const location = response.headers.get("location");

            if (location) {
                return res.redirect(response.status, location);
            }
        }
        // Pass 204 No Content through without trying to parse an empty body
        if (response.status === 204) {
            return res.status(204).send();
        }

        const rawText = await response.text();
        let data = {};
        if (rawText) {
            try {
                data = JSON.parse(rawText);
            } catch {
                data = { error: rawText };
            }
        }

        return res.status(response.status).json(data);
    } catch (error) {
        console.error("Gateway Error:", error);

        return res.status(502).json({
            error: `API Gateway could not reach the ${serviceName} service.`,
            details: error.message
        });
    }
}

// Aggregated health check across all downstream services
app.get("/api/health", async (req, res) => {
    const services = {};
    for (const [name, url] of Object.entries(SERVICES)) {
        try {
            const response = await fetch(`${url}/health`);
            services[name] = response.ok ? "up" : "down";
        } catch {
            services[name] = "down";
        }
    }
    const allUp = Object.values(services).every((status) => status === "up");
    res.status(allUp ? 200 : 503).json({ gateway: "up", services });
});
// Groq AI routes
app.post("/api/groq/generate-flashcards", (req, res) => {
    forward(res, "groq", `/generate-flashcards`, {
        method: "POST",
        body: req.body
    });
});
app.post("/api/groq/low-mastery/:deckID", (req, res) => {
    forward(
        res,
        "groq",
        `/low-mastery/${encodeURIComponent(req.params.deckID)}`,
        {
            method: "POST",
            body: req.body,
            cookie: req.headers.cookie
        }
    );
});
// Decks and flashcards routes
app.get("/api/decks", (req, res) => {
    const qs = req.query.userId
        ? `?userId=${encodeURIComponent(req.query.userId)}`
        : "";
    forward(res, "decks", `/decks${qs}`, { cookie: req.headers.cookie });
});
// Must come before /api/decks/:deckId
app.post("/api/decks/restore-starter", (req, res) => {
    forward(res, "decks", "/decks/restore-starter", {
        method: "POST",
        cookie: req.headers.cookie
    });
});

app.get("/api/decks/:deckId", (req, res) => {
    forward(res, "decks", `/decks/${encodeURIComponent(req.params.deckId)}`, {
        cookie: req.headers.cookie
    });
});

app.post("/api/decks", (req, res) => {
    forward(res, "decks", "/decks", {
        method: "POST",
        body: req.body,
        cookie: req.headers.cookie
    });
});

app.put("/api/decks/:deckId", (req, res) => {
    forward(res, "decks", `/decks/${encodeURIComponent(req.params.deckId)}`, {
        method: "PUT",
        body: req.body,
        cookie: req.headers.cookie
    });
});

app.delete("/api/decks/:deckId", (req, res) => {
    forward(res, "decks", `/decks/${encodeURIComponent(req.params.deckId)}`, {
        method: "DELETE",
        cookie: req.headers.cookie
    });
});

app.post("/api/decks/:deckId/cards", (req, res) => {
    forward(
        res,
        "decks",
        `/decks/${encodeURIComponent(req.params.deckId)}/cards`,
        {
            method: "POST",
            body: req.body,
            cookie: req.headers.cookie
        }
    );
});

app.get("/api/cards/low-mastery", (req, res) => {
    const params = new URLSearchParams();
    if (req.query.userId) params.set("userId", req.query.userId);
    if (req.query.deckId) params.set("deckId", req.query.deckId);
    if (req.query.threshold !== undefined)
        params.set("threshold", req.query.threshold);
    const qs = params.toString() ? `?${params.toString()}` : "";
    forward(res, "decks", `/cards/low-mastery${qs}`, {
        cookie: req.headers.cookie
    });
});

app.patch("/api/cards/:cardId", (req, res) => {
    forward(res, "decks", `/cards/${encodeURIComponent(req.params.cardId)}`, {
        method: "PATCH",
        body: req.body,
        cookie: req.headers.cookie
    });
});
// user/oauth
app.get("/api/user/google/login", (req, res) => {
    forward(res, "user", "/google/login");
});

app.post("/api/user/login", (req, res) => {
    forward(res, "user", "/login", {
        body: req.body,
        method: "POST",
        cookie: req.headers.cookie
    });
});
app.post("/api/user/register", (req, res) => {
    forward(res, "user", "/register", {
        body: req.body,
        method: "POST",
        cookie: req.headers.cookie
    });
});
app.get("/api/user/callback", (req, res) => {
    const query = new URLSearchParams();

    for (const [key, value] of Object.entries(req.query)) {
        if (typeof value === "string") {
            query.set(key, value);
        }
    }

    forward(res, "user", `/callback?${query.toString()}`, {
        cookie: req.headers.cookie
    });
});
app.get("/api/user/me", (req, res) => {
    forward(res, "user", "/me", { cookie: req.headers.cookie });
});

app.post("/api/user/logout", (req, res, next) => {
    forward(res, "user", "/logout", {
        method: "POST",
        cookie: req.headers.cookie
    });
});
app.use((req, res) => {
    res.status(404).json({
        error: `No route for ${req.method} ${req.path}. See /docs.`
    });
});
app.use((err, req, res, next) => {
    res.status(err.status || 400).json({
        error: "Request body is not valid JSON."
    });
});
app.listen(PORT, () => console.log(`API Gateway running on port ${PORT}`));
