import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
import { JSONFilePreset } from "lowdb/node";
import bcrypt from "bcrypt";

const dataDir = fileURLToPath(new URL("./data", import.meta.url));
const dbPath = path.join(dataDir, "db.json");

async function runSeed() {
    await mkdir(dataDir, { recursive: true });
    const db = await JSONFilePreset(dbPath, { users: [] });
    const passwordHash = await bcrypt.hash("studybuddy123", 10);

    const demoUser = {
        id: "user_demo_1",
        username: "DemoStudent",
        email: "demo@studybuddy.edu",
        password: passwordHash
    };

    const idx = db.data.users.findIndex(
        (u) => u.id === demoUser.id || u.email === demoUser.email
    );
    if (idx >= 0) {
        db.data.users[idx] = demoUser;
    } else {
        db.data.users.push(demoUser);
    }

    await db.write();
    console.log("Seeded demo user: demo@studybuddy.edu / studybuddy123");
}

runSeed().catch((err) => {
    console.error("User seed failed:", err);
    process.exit(1);
});