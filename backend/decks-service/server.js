import dotenv from "dotenv";
import express from "express";
import {
    getAllDecks,
    getDeckById,
    createDeck,
    updateDeck,
    deleteDeck,
    addCardToDeck,
    updateCardMastery,
    getLowMasteryCards,
    restoreStarterDecks,
    getCardById
} from "./db.js";
// Check for a .env file in this folder first; if none exists yet, use the shared backend/.env
dotenv.config();
dotenv.config({ path: "../.env" });
import fs from "node:fs";
import swaggerUi from "swagger-ui-express";
import YAML from "yaml";
//import express from "express";
const app = express();
const PORT = process.env.PORT || 3002;
const SERVICE_API_KEY = process.env.SERVICE_API_KEY || "tcss460-secret";
const USER_URL = process.env.USER_URL || "http://localhost:3003";
app.use(express.json());
const spec = YAML.parse(
    fs.readFileSync(new URL("./openapi.yaml", import.meta.url), "utf8")
);
app.use("/docs", swaggerUi.serve, swaggerUi.setup(spec));

function requireApiKey(req, res, next) {
    if (req.header("x-api-key") !== SERVICE_API_KEY) {
        return res
            .status(401)
            .json({ error: "Missing or invalid x-api-key header." });
    }
    next();
}
app.get("/health", (req, res) => {
    res.json({
        status: "ok",
        service: "Decks Service",
        port: Number(PORT)
    });
});
// added try/catch + timeout so stopping user-service returns 502 instead of 500
async function authUser(req) {
    let response;
    try {
        response = await fetch(`${USER_URL}/me/`, {
            headers: {
                "x-api-key": SERVICE_API_KEY,
                cookie: req.headers.cookie || ""
            },
            signal: AbortSignal.timeout(8000)
        });
    } catch {
        const err = new Error("Could not reach user-service to verify session.");
        err.status = 502;
        throw err;
    }
    const userData = await response.json().catch(() => ({ authenticated: false }));
    return userData;
}
// List all decks with their cards
app.get("/decks", requireApiKey, async (req, res) => {
    try {
        const userData = await authUser(req);
        if (!userData.authenticated) {
            // using error key to keep error JSON consistent across all services
            return res.status(401).json({ error: "User not Authenticated" });
        }
        const decks = await getAllDecks(userData.user.id);
        res.status(200).json({ decks });
    } catch (err) {
        console.error("GET /decks error:", err);
        res.status(err.status || 500).json({
            error: err.status === 502 ? err.message : "Failed to load decks."
        });
    }
});
// Must be registered before /decks/:deckId
app.post("/decks/restore-starter", requireApiKey, async (req, res) => {
    try {
        const userData = await authUser(req);

        if (!userData.authenticated) {
            return res.status(401).json({ error: "User not Authenticated" });
        }
        const { decks, restoredTitles } = await restoreStarterDecks(
            userData.user.id
        );
        const message =
            restoredTitles.length > 0
                ? `Restored ${restoredTitles.join(", ")} (mastery scores reset to 0).`
                : "Nothing to restore — all starter decks are already present.";

        res.status(200).json({
            message,
            restoredCount: restoredTitles.length,
            decks
        });
    } catch (err) {
        console.error("POST /decks/restore-starter error:", err);
        res.status(err.status || 500).json({
            error:
                err.status === 502
                    ? err.message
                    : "Failed to restore starter decks."
        });
    }
});
// Get one deck by ID
app.get("/decks/:deckId", requireApiKey, async (req, res) => {
    try {
        const userData = await authUser(req);
        if (!userData.authenticated) {
            return res.status(401).json({ error: "User not Authenticated" });
        }
        const deck = await getDeckById(req.params.deckId);

        if (!deck) {
            return res
                .status(404)
                .json({ error: `Deck '${req.params.deckId}' was not found.` });
        }
        if (deck.userId !== userData.user.id) {
            return res
                .status(401)
                .json({ error: "Not Permitted to Access Deck!" });
        }
        res.status(200).json(deck);
    } catch (err) {
        console.error("GET /decks/:deckId error:", err);
        res.status(err.status || 500).json({
            error: err.status === 502 ? err.message : "Failed to fetch deck."
        });
    }
});

// Create a new deck with optional initial cards
app.post("/decks", requireApiKey, async (req, res) => {
    try {
        const { title, cards } = req.body || {};
        const userData = await authUser(req);
        if (!userData.authenticated) {
            return res.status(401).json({ error: "User not Authenticated" });
        }
        if (typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                error: "Deck title is required and must be a non-empty string."
            });
        }
        if (cards !== undefined && !Array.isArray(cards)) {
            return res.status(400).json({ error: "cards must be an array." });
        }

        const created = await createDeck({
            title,
            userId: userData.user.id,
            cards
        });
        res.status(201).json(created);
    } catch (err) {
        console.error("POST /decks error:", err);
        res.status(err.status || 500).json({
            error: err.status === 502 ? err.message : "Failed to create deck."
        });
    }
});

// Rename an existing deck
app.put("/decks/:deckId", requireApiKey, async (req, res) => {
    try {
        const { title } = req.body || {};
        const userData = await authUser(req);
        if (!userData.authenticated) {
            return res.status(401).json({ error: "User not Authenticated" });
        }
        if (typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                error: "Deck title is required and must be a non-empty string."
            });
        }
        const existingDeck = await getDeckById(req.params.deckId);
        if (!existingDeck) {
            return res
                .status(404)
                .json({ error: `Deck '${req.params.deckId}' was not found.` });
        }
        if (existingDeck.userId !== userData.user.id) {
            return res
                .status(401)
                .json({ error: "Not Permitted to Access Deck!" });
        }
        const updated = await updateDeck(req.params.deckId, { title });

        res.status(200).json(updated);
    } catch (err) {
        console.error("PUT /decks/:deckId error:", err);
        res.status(err.status || 500).json({
            error: err.status === 502 ? err.message : "Failed to update deck."
        });
    }
});

// Delete a deck and its flashcards
app.delete("/decks/:deckId", requireApiKey, async (req, res) => {
    try {
        const userData = await authUser(req);
        if (!userData.authenticated) {
            return res.status(401).json({ error: "User not Authenticated" });
        }
        const existingDeck = await getDeckById(req.params.deckId);
        if (!existingDeck) {
            return res
                .status(404)
                .json({ error: `Deck '${req.params.deckId}' was not found.` });
        }
        // removed debug console.logs before submission
        if (existingDeck.userId !== userData.user.id) {
            return res
                .status(401)
                .json({ error: "Not Permitted to Access Deck!" });
        }
        await deleteDeck(req.params.deckId);

        res.status(204).send();
    } catch (err) {
        console.error("DELETE /decks/:deckId error:", err);
        res.status(err.status || 500).json({
            error: err.status === 502 ? err.message : "Failed to delete deck."
        });
    }
});

// Add a single flashcard to an existing deck
app.post("/decks/:deckId/cards", requireApiKey, async (req, res) => {
    try {
        const { question, answer, mastery_score } = req.body || {};
        const userData = await authUser(req);
        if (!userData.authenticated) {
            return res.status(401).json({ error: "User not Authenticated" });
        }
        if (
            typeof question !== "string" ||
            !question.trim() ||
            typeof answer !== "string" ||
            !answer.trim()
        ) {
            return res.status(400).json({
                error: "Both question and answer must be non-empty strings."
            });
        }
        const existingDeck = await getDeckById(req.params.deckId);
        if (!existingDeck) {
            return res
                .status(404)
                .json({ error: `Deck '${req.params.deckId}' was not found.` });
        }
        if (existingDeck.userId !== userData.user.id) {
            return res
                .status(401)
                .json({ error: "Not Permitted to Access Deck!" });
        }
        const card = await addCardToDeck(req.params.deckId, {
            question,
            answer,
            mastery_score
        });
        if (!card) {
            return res
                .status(404)
                .json({ error: `Deck '${req.params.deckId}' was not found.` });
        }
        res.status(201).json(card);
    } catch (err) {
        console.error("POST /decks/:deckId/cards error:", err);
        res.status(err.status || 500).json({
            error: err.status === 502 ? err.message : "Failed to add flashcard."
        });
    }
});

// Query cards below a mastery threshold (used by groq-service tool calls)
app.get("/cards/low-mastery", requireApiKey, async (req, res) => {
    try {
        const userData = await authUser(req);
        if (!userData.authenticated) {
            return res.status(401).json({ error: "User not Authenticated" });
        }
        const threshold =
            req.query.threshold !== undefined ? Number(req.query.threshold) : 0;
        if (Number.isNaN(threshold)) {
            return res
                .status(400)
                .json({ error: "threshold must be a valid number." });
        }
        // only validate deckId when it's actually provided (optional query param in openapi)
        if (req.query.deckId) {
            const existingDeck = await getDeckById(req.query.deckId);
            if (!existingDeck) {
                return res
                    .status(404)
                    .json({ error: `Deck '${req.query.deckId}' was not found.` });
            }
            if (existingDeck.userId !== userData.user.id) {
                return res
                    .status(401)
                    .json({ error: "Not Permitted to Access Deck!" });
            }
        }
        const cards = await getLowMasteryCards({
            userId: userData.user.id,
            deckId: req.query.deckId,
            threshold
        });
        res.status(200).json({ cards });
    } catch (err) {
        console.error("GET /cards/low-mastery error:", err);
        res.status(err.status || 500).json({
            error:
                err.status === 502
                    ? err.message
                    : "Failed to fetch low-mastery cards."
        });
    }
});

// Update card mastery_score by delta (+1 / -1) or explicit value
app.patch("/cards/:cardId", requireApiKey, async (req, res) => {
    try {
        const { delta, mastery_score, question, answer } = req.body || {};
        const userData = await authUser(req);
        if (!userData.authenticated) {
            return res.status(401).json({ error: "User not Authenticated" });
        }
        const hasDelta = typeof delta === "number" && !Number.isNaN(delta);
        const hasScore =
            typeof mastery_score === "number" && !Number.isNaN(mastery_score);
        const hasQuestion = typeof question === "string" && question.trim().length > 0;
        const hasAnswer = typeof answer === "string" && answer.trim().length > 0;

        if (!hasDelta && !hasScore && !hasQuestion && !hasAnswer) {
            return res.status(400).json({
                error: "Provide delta, mastery_score (-5 to 5), question, or answer."
            });
        }
        const existingCard = await getCardById(req.params.cardId);
        if (!existingCard) {
            return res
                .status(404)
                .json({ error: `Card '${req.params.cardId}' was not found.` });
        }

        if (existingCard.userId !== userData.user.id) {
            return res
                .status(401)
                .json({ error: "Not Permitted to Access Card!" });
        }
        const updated = await updateCardMastery(req.params.cardId, {
            delta: hasDelta ? delta : undefined,
            mastery_score: hasScore ? mastery_score : undefined,
            question: hasQuestion ? question : undefined,
            answer: hasAnswer ? answer : undefined
        });

        if (!updated) {
            return res.status(404).json({
                error: `Flashcard '${req.params.cardId}' was not found.`
            });
        }
        res.status(200).json(updated);
    } catch (err) {
        console.error("PATCH /cards/:cardId error:", err);
        res.status(err.status || 500).json({
            error:
                err.status === 502
                    ? err.message
                    : "Failed to update flashcard mastery."
        });
    }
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
    console.log(`Decks Service running at http://localhost:${PORT}`);
});