import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { JSONFilePreset } from "lowdb/node";
import {
    DEMO_USER_ID,
    STARTER_DECKS,
    STARTER_FLASHCARDS
} from "./seed.js";

const dataDir = fileURLToPath(new URL("./data", import.meta.url));
const dbPath = path.join(dataDir, "db.json");

let dbInstance = null;
async function getDb() {
    if (!dbInstance) {
        await mkdir(dataDir, { recursive: true });
        dbInstance = await JSONFilePreset(dbPath, {
            decks: [],
            flashcards: [],
            initializedUsers: []
        });
    }
    return dbInstance;
}
function clampMastery(score) {
    return Math.max(-5, Math.min(5, score));
}

function attachCards(decks, flashcards) {
    return decks.map((deck) => ({
        ...deck,
        cards: flashcards.filter((card) => card.deckId === deck.id)
    }));
}

async function seedStarterDecksForNewUser(db, userId) {
    if (!Array.isArray(db.data.initializedUsers)) {
        db.data.initializedUsers = [];
    }
    // Demo user is already seeded by seed.js; skip users who were already initialized
    if (userId === DEMO_USER_ID || db.data.initializedUsers.includes(userId)) {
        return;
    }

    const existingDecks = db.data.decks.filter((d) => d.userId === userId);
    if (existingDecks.length === 0) {
        const newDeckIds = new Map();
        for (const starterDeck of STARTER_DECKS) {
            const newDeckId = crypto.randomUUID();
            db.data.decks.push({
                ...starterDeck,
                userId,
                id: newDeckId
            });
            newDeckIds.set(starterDeck.id, newDeckId);
        }

        for (const starterCard of STARTER_FLASHCARDS) {
            const mappedDeckId = newDeckIds.get(starterCard.deckId);
            if (mappedDeckId) {
                db.data.flashcards.push({
                    ...starterCard,
                    userId,
                    deckId: mappedDeckId,
                    id: crypto.randomUUID()
                });
            }
        }
    }

    db.data.initializedUsers.push(userId);
    await db.write();
}

export async function getAllDecks(userId) {
    const db = await getDb();
    await seedStarterDecksForNewUser(db, userId);
    const filteredDecks = db.data.decks.filter((d) => d.userId === userId);

    return attachCards(filteredDecks, db.data.flashcards);
}

export async function getDeckById(deckId) {
    const db = await getDb();
    const deck = db.data.decks.find((d) => d.id === deckId);
    if (!deck) return null;
    const cards = db.data.flashcards.filter((c) => c.deckId === deckId);
    return { ...deck, cards };
}
export async function getCardById(cardId) {
    const db = await getDb();
    const card = db.data.flashcards.find((d) => d.id === cardId);
    return card;
}

export async function createDeck({ title, userId, cards = [] }) {
    const db = await getDb();

    const newDeck = {
        id: crypto.randomUUID(),
        userId,
        title: title.trim(),
        isStarter: false
    };

    db.data.decks.push(newDeck);

    const validCards = cards
        .filter(
            (c) =>
                c &&
                typeof c.question === "string" &&
                c.question.trim() &&
                typeof c.answer === "string" &&
                c.answer.trim()
        )
        .map((c) => ({
            id: crypto.randomUUID(),
            deckId: newDeck.id,
            userId,
            question: c.question.trim(),
            answer: c.answer.trim(),
            mastery_score:
                typeof c.mastery_score === "number"
                    ? clampMastery(c.mastery_score)
                    : 0
        }));

    db.data.flashcards.push(...validCards);
    await db.write();

    return { ...newDeck, cards: validCards };
}

export async function updateDeck(deckId, { title }) {
    const db = await getDb();
    const deck = db.data.decks.find((d) => d.id === deckId);
    if (!deck) return null;

    deck.title = title.trim();
    await db.write();

    const cards = db.data.flashcards.filter((c) => c.deckId === deckId);
    return { ...deck, cards };
}

export async function deleteDeck(deckId) {
    const db = await getDb();
    const idx = db.data.decks.findIndex((d) => d.id === deckId);
    if (idx === -1) return false;

    db.data.decks.splice(idx, 1);
    db.data.flashcards = db.data.flashcards.filter((c) => c.deckId !== deckId);
    await db.write();
    return true;
}

export async function addCardToDeck(
    deckId,
    { question, answer, mastery_score = 0 }
) {
    const db = await getDb();
    const deck = db.data.decks.find((d) => d.id === deckId);
    if (!deck) return null;

    const newCard = {
        id: crypto.randomUUID(),
        deckId: deck.id,
        userId: deck.userId,
        question: question.trim(),
        answer: answer.trim(),
        mastery_score:
            typeof mastery_score === "number" ? clampMastery(mastery_score) : 0
    };

    db.data.flashcards.push(newCard);
    await db.write();
    return newCard;
}

export async function updateCardMastery(
    cardId,
    { delta, mastery_score, question, answer }
) {
    const db = await getDb();
    const card = db.data.flashcards.find((c) => c.id === cardId);
    if (!card) return null;

    const currentScore =
        typeof card.mastery_score === "number" ? card.mastery_score : 0;

    if (typeof mastery_score === "number") {
        card.mastery_score = clampMastery(mastery_score);
    } else if (typeof delta === "number") {
        card.mastery_score = clampMastery(currentScore + delta);
    }
    if (typeof question === "string" && question.trim()) {
        card.question = question.trim();
    }
    if (typeof answer === "string" && answer.trim()) {
        card.answer = answer.trim();
    }

    await db.write();
    return card;
}
export async function getLowMasteryCards({
                                             userId,
                                             deckId,
                                             threshold = 0
                                         } = {}) {
    const db = await getDb();
    return db.data.flashcards
        .filter((card) => {
            if (userId && card.userId !== userId) return false;
            if (deckId && card.deckId !== deckId) return false;
            return card.mastery_score < threshold;
        })
        .sort((a, b) => a.mastery_score - b.mastery_score);
}
export async function restoreStarterDecks(userId) {
    const db = await getDb();

    // Find which starter decks were actually trashed
    const existingDeckTitles = new Set(
        db.data.decks.filter((d) => d.userId === userId).map((d) => d.title)
    );

    const restoredTitles = [];
    const restoredDeckIds = new Map();
    for (const starterDeck of STARTER_DECKS) {
        if (!existingDeckTitles.has(starterDeck.title)) {
            const newDeckId = crypto.randomUUID();
            db.data.decks.push({
                ...starterDeck,
                userId,
                id: newDeckId
            });
            restoredDeckIds.set(starterDeck.title, newDeckId);

            restoredTitles.push(starterDeck.title);
        }
    }

    // Only insert cards for restored starter decks at mastery_score: 0
    const existingCardIds = new Set(
        db.data.flashcards.filter((c) => c.userId === userId).map((c) => c.id)
    );
    for (const starterCard of STARTER_FLASHCARDS) {
        const starterDeck = STARTER_DECKS.find(
            (deck) => deck.id === starterCard.deckId
        );

        const deckId = restoredDeckIds.get(starterDeck?.title);

        if (deckId && !existingCardIds.has(starterCard.id)) {
            db.data.flashcards.push({
                ...starterCard,
                mastery_score: 0,
                userId,
                deckId,
                id: crypto.randomUUID()
            });
        }
    }
    if (restoredTitles.length > 0) {
        await db.write();
    }

    return {
        decks: attachCards(
            db.data.decks.filter((deck) => deck.userId === userId),
            db.data.flashcards.filter((card) => card.userId === userId)
        ),
        restoredTitles
    };
}
