import path from "node:path";
import crypto from "node:crypto";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { JSONFilePreset } from "lowdb/node";

const dataDir = fileURLToPath(new URL("./data", import.meta.url));
const dbPath = path.join(dataDir, "db.json");

await mkdir(dataDir, { recursive: true });
let db = await JSONFilePreset(dbPath, {
    users: []
});
export async function findOrCreateGoogleUser(userData) {
    let user = db.data.users.find((u) => u.googleId === userData.googleId);

    if (!user) {
        user = {
            id: crypto.randomUUID(),
            googleId: userData.googleId,
            email: userData.email,
            username: userData.username
        };

        db.data.users.push(user);

        await db.write();
    }

    return user;
}

export function findUserById(id) {
    return db.data.users.find((u) => u.id === id);
}
export function findUserByEmail(email) {
    return db.data.users.find((u) => u.email === email);
}
export async function createUser(userData) {
    const user = { ...userData, id: crypto.randomUUID() };
    db.data.users.push(user);

    await db.write();
    return user;
}
