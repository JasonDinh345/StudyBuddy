import path from "node:path";

import { fileURLToPath } from "node:url";
import { JSONFilePreset } from "lowdb/node";

const dataDir = fileURLToPath(new URL("./data", import.meta.url));
const dbPath = path.join(dataDir, "db.json");

let db = await JSONFilePreset(dbPath, {
    users: []
});
export async function findOrCreateGoogleUser(userData) {
    let user = db.data.users.find((u) => u.googleId === userData.googleId);

    if (!user) {
        user = {
            id: randomUUID(),
            googleId: userData.googleId,
            email: userData.email,
            username: userData.username
        };

        db.data.users.push(user);

        await db.write();
    }

    return user;
}

export async function findUserById(id) {
    return db.data.users.find((u) => u.id === id);
}
