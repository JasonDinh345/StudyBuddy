import dotenv from "dotenv";
import express from "express";
dotenv.config();
dotenv.config({ path: "../.env" });

import fs from "node:fs";
import swaggerUi from "swagger-ui-express";
import YAML from "yaml";

const app = express();
const PORT = process.env.PORT || 3001;
const SERVICE_API_KEY = process.env.SERVICE_API_KEY || "tcss460-secret";
const DECKS_URL = process.env.DECKS_URL || "http://localhost:3002";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
const MAX_STEPS = 5;
const GROQ_TIMEOUT_MS = 15000;
const SERVICE_TIMEOUT_MS = 8000;
const MAX_NOTES_LENGTH = 8000;
// Exclusive upper bound (< -1 selects mastery_score <= -2, ignoring a single -1 miss)
const LOW_MASTERY_THRESHOLD = -1;
app.use(express.json());

const spec = YAML.parse(fs.readFileSync(new URL("./openapi.yaml", import.meta.url), "utf8"));
app.use("/docs", swaggerUi.serve, swaggerUi.setup(spec));

function requireApiKey(req, res, next) {
    if (req.header("x-api-key") !== SERVICE_API_KEY) {
        return res
            .status(401)
            .json({ error: "Missing or invalid x-api-key header." });
    }
    next();
}
app.get("/health", (req, res) => 
    res.json({
        status: ok,
        service: "Groq Service"
    })
);
app.post("/generate-flashcards", requireApiKey, async (req, res) => {
    const { notes } = req.body || {};
    if (!notes || typeof notes !== "string" || !notes.trim()) {
        return res.status(400).json({ error: "Notes input is required." });
    }
    if (notes.trim().length > MAX_NOTES_LENGTH) {
        return res.status(400).json({
            error: `Notes must be ${MAX_NOTES_LENGTH} characters or fewer.`,
        });
    }
    if (process.env.AI_MODE === "mock") {
        return res.status(200).json({
            cards: [
                {
                    question:
                        "[Mock] What does an API Gateway return when a microservice is stopped?",
                    answer: "502 Bad Gateway.",
                },
                {
                    question:
                        "[Mock] Why must microservices avoid sharing a database?",
                    answer:
                        "Each service owns its own data so services stay loosely coupled and communicate only through APIs.",
                },
            ],
            toolsUsed: [],
            aiGenerated: true,
            mock: true,
        });
    }
    if (!process.env.GROQ_API_KEY) {
        return res.status(503).json({
            error: "AI service is not configured (missing GROQ_API_KEY).",
        });
    }

    try {
        const prompt = `
You are helping a student study by creating flashcards.
Read the following notes and generate useful flashcards covering the important concepts, definitions, and details.

Notes:
${notes.trim()}

Return ONLY valid JSON in this exact format:
{
  "cards": [
    {
      "question": "A clear question about the notes",
      "answer": "A concise, accurate answer"
    }
  ]
}
Only use information supported by the notes.
`;

        const groqData = await callGroqChat({
            model: GROQ_MODEL,
            messages: [
                {
                    role: "system",
                    content:
                        "You are a helpful teaching assistant that creates accurate study flashcards.",
                },
                {
                    role: "user",
                    content: prompt,
                },
            ],
            temperature: 0.2,
            max_completion_tokens: 2000,
            response_format: { type: "json_object" },
        });

        const text = groqData.choices?.[0]?.message?.content?.trim() || "";
        const validCards = extractAndValidateCards(text);
        if (!validCards || validCards.length === 0) {
            return res.status(503).json({
                error: "AI service returned malformed flashcard data.",
            });
        }

        return res.status(200).json({
            cards: validCards,
            toolsUsed: [],
            aiGenerated: true,
        });
    } catch (err) {
        console.error("POST /generate-flashcards error:", err);
        return res.status(err.status || 500).json({
            error: err.message || "Internal Server Error during AI generation.",
        });
    }
});
// Agentic remedial drill endpoint using Groq tool calling
app.post("/low-mastery/:deckID", requireApiKey, async (req, res) => {
    const { deckID } = req.params;
    if (!deckID || !deckID.trim() || deckID.length > 100) {
        return res.status(400).json({ error: "Valid deckID parameter is required." });
    }

    try {
        const result = await runRemedialAgent(deckID.trim());
        return res.status(200).json(result);
    } catch (err) {
        console.error("POST /low-mastery/:deckID error:", err);
        return res.status(err.status || 500).json({
            error: err.message || "Internal Server Error during remedial AI run.",
        });
    }
});

app.use((req, res) => {
    res.status(404).json({ error: `No route for ${req.method} ${req.path}.` });
});

app.listen(PORT, () => {
    console.log(`Groq Service running at http://localhost:${PORT}`);
});