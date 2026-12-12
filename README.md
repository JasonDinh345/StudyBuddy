# StudyBuddy: Active Recall & AI Study Tool

<p align="center">
  <img src="frontend/src/assets/logo.png" alt="StudyBuddy Logo" width="180" />
</p>

## 1. Overview

* **Project Title:** StudyBuddy
* **Group Name & Number:** Active Recall (Team 2)
* **Course:** TCSS 460:  Client/Server Programming for Internet Applications (Autumn 2026)
* **Team Members:** Salima Hafurova, Jason Dinh, David Mwaura
* **Demo Video & Slides:** `docs/team2_demo.mp4` and `docs/team2_slides.pdf`
* **Repository Link:** https://github.com/JasonDinh345/StudyBuddy

### Problem & Target Users
College students taking heavy, detail-packed classes (CS, Micro, and Biochem) waste lots of time manually turning 
lecture notes into flashcards & often lose focus w/o a structured timer. **StudyBuddy** puts everything in one place: a 
25 minute/5 minute Pomodoro timer, interactive flashcards that track how well you know each card (`-5` to `5`), and an 
AI study tutor that looks up the exact cards you keep missing & builds targeted practice questions for them.

### Final Feature Status

| Feature | Priority | Status | Notes                                                                                                                                                                                        |
| :--- | :--- | :--- |:---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Flashcard Viewer & 4-Page Layout (`/`, `/flashcards`, `/timer`, `/login`) | Core (MVP) | **Implemented** | Split into modular React components (`Sidebar`, `GenerateForm`, `PomodoroTimer`, `FlashcardViewer`, `DeckList`, `Login`) with keyboard shortcuts (`Space`, `1` (correct), `2` (incorrect), `←`, `→`). |
| Per-Card Mastery (`-5` to `5`) & Full Deck CRUD | Core (MVP) | **Implemented** | Moved from Phase II `localStorage` into `decks-service` (`lowdb`). Includes create, view, rename, drag to trash delete, and starter-deck restore.                                            |
| Pomodoro Study (`25m`) & Rest (`5m`) Timer | Core (MVP) | **Implemented** | Saves timer state across refreshes and flashes red warnings at 15, 10, and 5 minutes left.                                                                                                   |
| AI Flashcard Generator from Notes | Core (MVP) | **Implemented** | Sends pasted notes through the gateway to `groq-service`, checks for empty/oversized input (`400`), validates the JSON cards, and supports `AI_MODE=mock`.                                   |
| Agentic Remedial Study (`getDeckDetails` + `getLowMasteryCards`) | Core (Phase III) | **Implemented** | Two-tool Groq AI agent in `groq-service` that calls `decks-service` over HTTP (`x-api-key`), grounds every drill card to a real `sourceCardId`, and displays a `toolsUsed` trace.            |
| Google OAuth 2.0 & Email/Password Auth (`user-service`) | Core (External Non-AI API) | **Implemented** | Full Google OAuth 2.0 login (`/api/user/google/login`, `/api/user/callback`), email/password registration & login (`bcrypt`), Express sessions (`connect.sid`), seeded demo account, and per-user deck isolation. |
| PDF File Upload for Notes | Optional | **Deferred** | Dropped so the team could focus on microservices stability, full CRUD, OpenAPI docs, and the AI agent.                                                                                       |

### Phase II Feedback Response

| Phase I / Phase II Feedback | How We Addressed It                                                                                                                                                                    |
| :--- |:---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Name the exact tools the AI agent calls to read weak cards. | Built two real tools (`getDeckDetails` and `getLowMasteryCards`) in `groq-service` that call `decks-service` over HTTP with `x-api-key` and return a `toolsUsed` trace in the UI.      |
| Break up the large single-file `App.jsx`. | Split `App.jsx` into `Sidebar`, `GenerateForm`, `PomodoroTimer`, `FlashcardViewer`, `DeckList`, and `services/api.js`, and added React Router (`/`, `/flashcards`, `/timer`, `/login`). |
| Put all public routes under `/api/*` behind one gateway. | Routed every React API call through `backend/api-gateway` (`port 3000`) under `/api/*`. React never talks to internal services directly.                                               |
| Store mastery scores per card in a real database instead of per deck in `localStorage`. | Built `decks-service` with `lowdb`, tracking `mastery_score` (`-5` to `5`) per card and seeding 4 starter decks (20 cards).                                                            |
| Remove template instructions from docs. | Cleaned out all prompt/template text from our sprint reports and this README.                                                                                                          |

---

## 2. Architecture

### Service Catalog

| Service | Port | Single Responsibility | Data Owned | Services / APIs Called                                                       | Primary Owner |
| :--- | :--- |:------------------------------------------------------------------------------------------------------------------------| :--- |:-----------------------------------------------------------------------------|:-------------------------------|
| **React Frontend** (`frontend/`) | `5173` | 4 page React app (`Dashboard`, `Flashcards`, `Timer`, `Login`), keyboard shortcuts, drag to trash, AI trace panel       | UI preferences in `localStorage` (sidebar toggle, timer state, active card index) | API Gateway (`http://localhost:3000/api/*`) only                             | David Mwaura, Salima Hafurova, & Jason Dinh |
| **API Gateway** (`backend/api-gateway`) | `3000` | Single entry point for React; adds `x-api-key`, forwards `/api/*` requests, runs `/api/health`, serves public `/docs`   | None | `groq-service` (`3001`), `decks-service` (`3002`), `user-service` (`3003`)   | Jason Dinh & Salima Hafurova   |
| **AI Agent Service** (`backend/groq-service`) | `3001` | Turns study notes into flashcards and runs the 2-tool remedial agent with guardrails and `AI_MODE=mock`                 | None | Groq Cloud API (`HTTPS`), `decks-service` (`HTTP + x-api-key`)               | Salima Hafurova & Jason Dinh   |
| **Decks Service** (`backend/decks-service`) | `3002` | Full CRUD for decks and flashcards, per-card mastery updates (`-5` to `5`), low-mastery filtering, starter-deck restore | `backend/decks-service/data/db.json` (`decks`, `flashcards`) | `user-service` (`HTTP + x-api-key + cookie`, `GET /me` session verification) | Salima Hafurova & Jason Dinh               |
| **User Service** (`backend/user-service`) | `3003` | Google OAuth 2.0 sign-in, email/password auth (bcrypt), and Express session cookies (connect.sid)| `backend/user-service/data/db.json` (`users`) | Google OAuth 2.0 & UserInfo API (`HTTPS`, external non-AI API)               | Jason Dinh                     |

### Microservices Architecture Diagram
![StudyBuddy Microservices Architecture](docs/diagrams/architecture.png)

### AI Agent Sequence Diagram
![StudyBuddy AI Agent Sequence](docs/diagrams/agent-sequence.png)

---

## 3. Data

Each data service owns its own separate `lowdb` JSON database file. No service ever reads another service's database 
directly all cross-service data sharing goes through HTTP API's.

#### `decks-service` Entities (`backend/decks-service/data/db.json`)

| Entity | Fields |
| :--- | :--- |
| **decks** | `id` (UUID or starter ID), `userId` (default `user_demo_1`), `title` (string), `isStarter` (boolean) |
| **flashcards** | `id` (UUID or starter ID), `deckId` (matches `decks.id`), `userId` (string), `question` (string), `answer` (string), `mastery_score` (number from `-5` to `5`) |

**Sample Records (`backend/decks-service/seed.js` — seeds 4 starter decks & 20 flashcards):**
```json
{
  "decks": [
    { "id": "deck-os", "userId": "user_demo_1", "title": "OS Basics", "isStarter": true },
    { "id": "deck-java", "userId": "user_demo_1", "title": "Java Collections", "isStarter": true }
  ],
  "flashcards": [
    {
      "id": "os-2",
      "deckId": "deck-os",
      "userId": "user_demo_1",
      "question": "What is a deadlock?",
      "answer": "Situation where 2+ competing actions are waiting for the other to finish, causing infinite wait.",
      "mastery_score": -2
    },
    {
      "id": "java-5",
      "deckId": "deck-java",
      "userId": "user_demo_1",
      "question": "When should you choose TreeMap over HashMap?",
      "answer": "When keys must stay sorted in natural or custom Comparator order with O(log n) lookup.",
      "mastery_score": -3
    }
  ]
}
```

### `user-service` Entity (`backend/user-service/data/db.json`)

| Entity | Fields |
| :--- | :--- |
| **users** | `id` (UUID or `user_demo_1`), `username` (string), `email` (string), `password` (bcrypt hash, email/password users), `googleId` (Google `sub` ID, OAuth users) |

**Sample Record (`backend/user-service/seed.js` — password hashed with `bcrypt`):**
```json
{
  "users": [
    {
      "id": "user_demo_1",
      "username": "DemoStudent",
      "email": "demo@studybuddy.edu",
      "password": "$2b$10$<bcrypt-hash>"
      "googleId": null
    }
  ]
}
```

### Why We Chose `lowdb` & How We Would Scale to Production
We switched from local MySQL (Sprint 1) to **`lowdb`** (Sprint 2) so anyone cloning repo can run `npm run seed` & 
start the app right away without installing a MySQL server or configuring local database passwords. All database logic 
lives inside `db.js` (never mixed into route handlers), saves every change with `db.write()`, generates IDs with 
`crypto.randomUUID()`, keeps mastery scores between `-5` and `5`, and returns `null`/`false` when an ID does not exist 
so the API returns `404`. For a real production launch with many simultaneous users, we would swap the helper functions 
inside `db.js` to talk to a hosted relational database (like Aiven MySQL or PostgreSQL) using parameterized SQL queries 
and foreign keys (`ON DELETE CASCADE`); none of the Express routes or frontend code would need to change.

---

## 4. API

### Public API Routes (via API Gateway `http://localhost:3000`)

| Method | Public Path | Target Service | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Gateway → All Services | Reports each service as `up`/`down` (`200` if all up, `503` if any is down) |
| `GET` | `/api/decks` | `decks-service` | Get all decks (optional `?userId=`) with their cards |
| `GET` | `/api/decks/:deckId` | `decks-service` | Get one deck and its cards (`404` if not found) |
| `POST` | `/api/decks` | `decks-service` | Create a new deck with optional cards (`201`, `400` if blank title) |
| `PUT` | `/api/decks/:deckId` | `decks-service` | Rename a deck (`200`, `400`, `404`) |
| `DELETE` | `/api/decks/:deckId` | `decks-service` | Delete a deck and its cards (`204`, `404`) |
| `POST` | `/api/decks/restore-starter` | `decks-service` | Restore deleted starter decks with mastery reset to `0` (`200`) |
| `POST` | `/api/decks/:deckId/cards` | `decks-service` | Add a flashcard to a deck (`201`, `400`, `404`) |
| `GET` | `/api/cards/low-mastery` | `decks-service` | Get cards strictly below `?threshold=`, weakest first (`200`, `400`) |
| `PATCH` | `/api/cards/:cardId` | `decks-service` | Update a card's `mastery_score` using `delta` or an exact number (`200`, `400`, `404`) |
| `POST` | `/api/groq/generate-flashcards` | `groq-service` | Generate flashcards from pasted notes (`200`, `400`, `429`, `503`) |
| `POST` | `/api/groq/low-mastery/:deckID` | `groq-service` | Run the 2-tool AI agent to create remedial practice cards (`200`, `400`, `404`, `429`, `503`) |
| `GET` | `/api/user/google/login` | `user-service` | Start Google OAuth 2.0 login (`302` redirect, `503` if Google OAuth not configured) |
| `POST` | `/api/user/login` | `user-service` | Sign in with email and password and set `connect.sid` session cookie (`200`, `400`, `401`, `409`) |
| `POST` | `/api/user/register` | `user-service` | Register a new email/password account and start a session (`201`, `400`, `409`) |
| `GET` | `/api/user/callback` | `user-service` | Finish Google OAuth login and start a session (`302` redirect) |
| `GET` | `/api/user/me` | `user-service` | Check who is currently signed in (`200`, `401`) |
| `POST` | `/api/user/logout` | `user-service` | Log out and clear the session cookie (`200`, `500`) |

For the external (non-AI) Web API requirement, user-service consumes Google's OAuth 2.0 Token API ([https://oauth2.googleapis.com/token](https://oauth2.googleapis.com/token)) and UserInfo API ([https://www.googleapis.com/oauth2/v3/userinfo](https://www.googleapis.com/oauth2/v3/userinfo)) server-side.

### Interactive Swagger UI Documentation
* **API Gateway (Public):** `http://localhost:3000/docs` (`backend/api-gateway/openapi.yaml`)
* **Groq AI Service:** `http://localhost:3001/docs` (`backend/groq-service/openapi.yaml` — click **Authorize** and enter `x-api-key`)
* **Decks Service:** `http://localhost:3002/docs` (`backend/decks-service/openapi.yaml` — click **Authorize** and enter `x-api-key`)
* **User Service:** `http://localhost:3003/docs` (`backend/user-service/openapi.yaml` — click **Authorize** and enter `x-api-key`)

### How Service-to-Service Composition Works
When a student clicks **Practice Weak Cards (AI)**, the API Gateway forwards `POST /api/groq/low-mastery/:deckID` to 
`groq-service` (`3001`) with the internal `x-api-key` header. `groq-service` never touches `decks-service`'s `db.json` 
file; instead, its two tool handlers make authenticated HTTP requests to `decks-service` (`3002`) calling 
`GET /decks/:deckId` for deck context and `GET /cards/low-mastery?deckId=:deckId&threshold=-1` for cards with 
`mastery_score <= -2`—and combine those results into new remedial drill cards.
In addition, every authenticated request to decks-service (3002) performs an internal service-to-service call to 
user-service (GET /me with x-api-key and the forwarded connect.sid cookie) to verify the active user session and scope 
decks strictly to that user.
### OpenAPI Lint Result (`npm run lint:api`)
```text
> studybuddy@1.0.0 lint:api
> redocly lint backend/api-gateway/openapi.yaml backend/decks-service/openapi.yaml backend/groq-service/openapi.yaml backend/user-service/openapi.yaml

validating backend/api-gateway/openapi.yaml...
backend/api-gateway/openapi.yaml: validated in 57ms

validating backend/decks-service/openapi.yaml...
backend/decks-service/openapi.yaml: validated in 17ms

validating backend/groq-service/openapi.yaml...
backend/groq-service/openapi.yaml: validated in 11ms

validating backend/user-service/openapi.yaml...
backend/user-service/openapi.yaml: validated in 8ms

Woohoo! Your API descriptions are valid. 🎉
```

---

## 5. AI Agent

### User Task
Look through a student's active deck to find the flashcards they consistently get wrong (`mastery_score <= -2`) and 
build 3–4 brand-new practice questions targeting those exact weak spots. The student reviews the suggestions first and 
chooses whether to **Add to Current Deck**, **Save as New Remedial Deck**, or **Discard** (human in the loop approval).

### Tools (`backend/groq-service/server.js`)

| Tool Name | Purpose | Arguments | Service Called |
| :--- | :--- | :--- | :--- |
| `getDeckDetails` | Reads the deck title and all existing cards so the AI stays on topic and avoids repeating existing questions | `{ deckId: string }` | `decks-service` (`GET /decks/:deckId` with `x-api-key`) |
| `getLowMasteryCards` | Pulls flashcards with `mastery_score < -1` (i.e., `-2` or lower, so a single `-1` miss doesn't trigger extra drills) | `{ deckId: string, threshold: number }` | `decks-service` (`GET /cards/low-mastery` with `x-api-key`) |

### Structured Output & Sample `toolsUsed` Trace
`groq-service` checks the JSON structure before sending it back and verifies that every `sourceCardId` matches a real 
weak card from `decks-service`:
```json
{
  "deckId": "deck-os",
  "deckTitle": "OS Basics",
  "cards": [
    {
      "question": "What condition must hold for a deadlock to occur?",
      "answer": "Processes hold resources while waiting for each other, so none can continue.",
      "sourceCardId": "os-2"
    }
  ],
  "toolsUsed": [
    { "tool": "getDeckDetails", "args": { "deckId": "deck-os" } },
    { "tool": "getLowMasteryCards", "args": { "deckId": "deck-os", "threshold": -1 } }
  ],
  "aiGenerated": true
}
```

### Guardrails & Safety
* Caps tool loop at `MAX_STEPS = 5`, enforces a `15s` timeout on Groq calls a `8s` timeout on internal service calls, 
and `8,000` character limit on pasted notes.
* Locks every tool call to requested `deckId`, validates returned JSON (`extractAndValidateCards`), checks every 
`sourceCardId` against real card IDs from `decks-service`.
* Returns `429` (rate limit) & `503` (timeout/missing key) errors. With `AI_MODE=mock`, agent still makes real HTTP 
calls to `decks-service` & returns realistic drill cards w/o needing a Groq key.
* If `groq-service` is stopped, AI panel shows `502` message while flashcard viewer, deck CRUD, and Pomodoro timer keep 
working normally.

### Known Limitations & Ethical Considerations
* AI models can occasionally oversimplify or get technical details wrong. Every suggested card is clearly badged 
**AI-Generated**, and nothing is saved until student reviews and clicks save.
* AI drill cards are meant to reinforce studying, not replace reading textbooks or lecture slides.
* Pasted study notes are sent from `groq-service` to Groq's external API, so students should avoid pasting private or 
personal information into the notes box.

---

## 6. Setup and Run

### Prerequisites
* **Node.js 24+** and **npm**
* No separate database install needed (`lowdb` stores JSON files locally).
* *(Optional)* A Groq API key if you want live AI generation; app runs out of the box with `AI_MODE=mock` and no API key.

### 1. Install Dependencies
```bash
npm run install-all
```

### 2. Set Up Environment Variables
Copy each `.env.example` to `.env` in its folder (or put shared variables in `backend/.env` w/o `PORT`):

| File | Variables & Defaults                                                                                                                                                                                           |
| :--- |:---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `frontend/.env.example` | `VITE_API_URL=http://localhost:3000`                                                                                                                                                                           |
| `backend/api-gateway/.env.example` | `PORT=3000`, `SERVICE_API_KEY=tcss460-secret`, `GROQ_URL=http://localhost:3001`, `DECKS_URL=http://localhost:3002`, `USER_URL=http://localhost:3003`, `FRONTEND_URL=http://localhost:5173`                     |
| `backend/groq-service/.env.example` | `PORT=3001`, `SERVICE_API_KEY=tcss460-secret`, `GROQ_API_KEY=your_groq_api_key_here`, `GROQ_MODEL=openai/gpt-oss-20b`, `AI_MODE=mock`, `DECKS_URL=http://localhost:3002`                                       |
| `backend/decks-service/.env.example` | `PORT=3002`, `SERVICE_API_KEY=tcss460-secret`, `USER_URL=http://localhost:3003`|
| `backend/user-service/.env.example` | `PORT=3003`, `SERVICE_API_KEY=tcss460-secret`, `SESSION_SECRET=studybuddy-dev-secret`, `GATEWAY_URL=http://localhost:3000`, `FRONTEND_URL=http://localhost:5173`, `GOOGLE_CLIENT_ID=` *(optional)*, `GOOGLE_CLIENT_SECRET=` *(optional)* |

*(Graders do not need Google OAuth credentials to test the app: run npm run seed and sign in on /login with the seeded 
demo account demo@studybuddy.edu / studybuddy123, or register a new email/password account. If user-service is stopped, 
the Pomodoro timer at /timer still remains accessible.)*
*All services include working localhost defaults, and groq-service automatically runs in AI_MODE=mock if no 
GROQ_API_KEY is configured, so copying .env.example files is optional for local mock testing.*

### 3. Seed the Database & Start All Services
```bash
npm run seed
npm start
```

### URLs & Ports
* **React App:** `http://localhost:5173`
* **API Gateway:** `http://localhost:3000` (`/api/health`, `/docs`)
* **Groq AI Service:** `http://localhost:3001` (`/health`, `/docs`)
* **Decks Service:** `http://localhost:3002` (`/health`, `/docs`)
* **User Service:** `http://localhost:3003` (`/health`, `/docs`)

### How to Test the Main Features
1. Go to http://localhost:5173, sign in with demo@studybuddy.edu / studybuddy123 (or click Sign in w/ Google if 
configured), and 4 starter decks (Java Collections, Client/Server Programming, OS Basics,  Python Syntax) load from decks-service.
2. Click a card or press `Space` to flip it, press `1` (`+1`) or `2` (`-1`) to grade mastery, & refresh page 
(`Cmd+R` / `Ctrl+R`) to confirm score saved to `lowdb`.
3. Drag any deck onto the trash can icon to delete it (`DELETE /api/decks/:id`), then click **Restore Starter Decks** 
to bring deleted starter decks back (does not bring back AI generated Decks).
4. Pick **OS Basics** and click **Practice Weak Cards (AI)** -> open **How this was produced (2 tool calls)** to see 
the tool trace, then save or discard the drill cards.
5. Type study notes into **Generate Flashcards** and click **Generate** (or try submitting empty spaces to see validation).
6. Use the sidebar to switch between **Dashboard** (`/`), **Flashcards** (`/flashcards`), and **Timer** (`/timer`).

---

## 7. Testing

All 12 tests were run against the live microservices (`AI_MODE=mock`) through the API Gateway (`http://localhost:3000`).
Because deck and remedial AI routes require an authenticated session, Test 1 signs in with the seeded demo account and
saves the `connect.sid` cookie (`curl -c cookies.txt`), which subsequent tests send via `-b cookies.txt`.
(In Swagger UI at `http://localhost:3000/docs`, run `POST /api/user/login` once first so the browser stores
`connect.sid` for all "Try it out" requests.)

| # | Test Case | Request | Expected | Actual | Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Demo login & session cookie | `POST http://localhost:3000/api/user/login` `{"email":"demo@studybuddy.edu","password":"studybuddy123"}` (with `-c cookies.txt`) | `200 OK` with `Set-Cookie: connect.sid` | `HTTP 200` `{"message":"Successful Login"}` + `connect.sid` cookie saved | **PASS** |
| 2 | Unauthenticated deck request (`401`) | `GET http://localhost:3000/api/decks` (no session cookie) | `401 Unauthorized` | `HTTP 401` `{"error":"User not Authenticated"}` | **PASS** |
| 3 | List seeded decks (Read) | `GET http://localhost:3000/api/decks` (`-b cookies.txt`) | `200 OK` with seeded decks & cards | `HTTP 200` with all seeded decks | **PASS** |
| 4 | Create deck (Create) | `POST http://localhost:3000/api/decks` (`-b cookies.txt`) `{"title":"Test Deck","cards":[{"question":"Q1","answer":"A1"}]}` | `201 Created` with new UUID `id` | `HTTP 201` (`id: cd65fe3d-c003-432d-b27e-dcd43f3fa916`) | **PASS** |
| 5 | Rename deck (Update) | `PUT http://localhost:3000/api/decks/<id>` (`-b cookies.txt`) `{"title":"Renamed Test Deck"}` | `200 OK` with updated title | `HTTP 200` | **PASS** |
| 6 | Update card mastery (Patch) | `PATCH http://localhost:3000/api/cards/os-2` (`-b cookies.txt`) `{"delta":0}` | `200 OK` with clamped `mastery_score` | `HTTP 200` | **PASS** |
| 7 | Delete deck (Delete) | `DELETE http://localhost:3000/api/decks/<id>` (`-b cookies.txt`) | `204 No Content` (empty body) | `HTTP 204` | **PASS** |
| 8 | Blank title validation (`400`) | `POST http://localhost:3000/api/decks` (`-b cookies.txt`) `{"title":"   "}` | `400 Bad Request` error JSON | `HTTP 400` `{"error":"Deck title is required and must be a non-empty string."}` | **PASS** |
| 9 | Missing internal `x-api-key` (`401`) | `GET http://localhost:3002/decks` (direct to `decks-service`, no key header) | `401 Unauthorized` | `HTTP 401` `{"error":"Missing or invalid x-api-key header."}` | **PASS** |
| 10 | Missing deck ID (`404`) | `GET http://localhost:3000/api/decks/nonexistent-id-999` (`-b cookies.txt`) | `404 Not Found` | `HTTP 404` `{"error":"Deck 'nonexistent-id-999' was not found."}` | **PASS** |
| 11 | AI Agent remedial run (`AI_MODE=mock`) | `POST http://localhost:3000/api/groq/low-mastery/deck-os` (`-b cookies.txt`) | `200 OK` with grounded cards + 2 `toolsUsed` | `HTTP 200`, 3 drill cards (`sourceCardId: "os-2"`), `toolsUsed: [getDeckDetails, getLowMasteryCards]`, `mock: true` | **PASS** |
| 12 | Stopped service (`502`) | `GET http://localhost:3000/api/user/me` (with `user-service` stopped) | `502 Bad Gateway` while other routes keep working | `HTTP 502` `{"error":"API Gateway could not reach the user service.","details":"fetch failed"}` | **PASS** |
---

## 8. Team

### Contributions & Service Ownership
* **Salima Hafurova:** Owned `decks-service` (`lowdb` database, 20-card `seed.js`, full CRUD, low-mastery queries, 
starter-deck restore), 2 tool remedial AI agent in `groq-service` (`getDeckDetails`, `getLowMasteryCards`, 
JSON validation, `sourceCardId` grounding, `AI_MODE=mock`), modular React frontend (`Sidebar`, `GenerateForm`, 
`FlashcardViewer`, `DeckList`, React Router, drag to trash), API Gateway CRUD & health wiring, root `redocly.yaml` 
and `npm run lint:api`, merge conflict fixes, testing, architecture diagrams, and documentation.
* **Jason Dinh (Scrum Master / Sprint 1 Lead):** Set up the GitHub repo, created the initial microservices split 
(`api-gateway`, `decks-service`, `groq-service`), initial Groq connection, and owns `user-service` (Google OAuth 2.0 + 
Express sessions).
* **David Mwaura:** Designed the original UI wireframe, built the Pomodoro timer flashing red warnings (`15m`, `10m`, 
`5m`), and wrote the `openapi.yaml` specs and Swagger UI `/docs` routes across all four services.

### AI Assistance
Utilized AI assistants (Gemini) mainly for **debugging** errors (like figuring out origin of  Git merge conflicts,
and `redocly.yaml` lint warnings), **checking our work against the Phase III rubric** to make sure no required endpoints 
or docs were missed, and **reviewing our code** to catch typos, misspellings, broken schema fields (such as `example:` 
vs. `examples:` and missing required fields). Every suggestion was manually reviewed, tested locally in Swagger UI, 
checked with `npm run lint:api`, and verified with `curl` tests. All application features, React components, `lowdb` 
helpers, seed data, and testing were built and verified by the team.

### Final Sprint Review (Sprint 3: Dec 5 – Dec 11)
* **Team Status:** 🟢 On track: All four backend services (api-gateway, groq-service, decks-service, user-service with 
Google OAuth + email/password auth), React frontend, OpenAPI lint, diagrams, and tests are complete; finalized slides
and demo video.
* **Check-in Requested?** No.
* **Sprint Goal:** Get all four `openapi.yaml` files passing `npm run lint:api` with zero errors, finish `user-service` 
(Google OAuth), run and document 8+ API tests, complete the 8 section README + diagrams, and record the 8–10 minute 
demo video.
* **Service Status:**
    * `api-gateway` (`3000`): Working & Documented
    * `groq-service` (`3001`): Working & Documented
    * `decks-service` (`3002`): Working & Documented
    * `user-service` (`3003`): Working & Documented
* **Summary of Progress:** Fixed broken frontend merge conflicts on `main` (`86cbd5a`), added root `redocly.yaml` and
  `npm run lint:api` passing all 4 specs with 0 errors (`82cde77`), completed `user-service` (Google OAuth 2.0,
  email/password `bcrypt` auth, Express sessions, and `decks-service` session verification), synced gateway OpenAPI auth
  docs, ran all 12 passing `curl` tests, updated both diagrams, and finalized `README.md`.
* **Backlog Status:**
  * *Completed:* All 4 microservices (`api-gateway`, `groq-service`, `decks-service`, `user-service`), OpenAPI specs +
    Swagger UI `/docs`, `npm run lint:api`, 12 documented tests, both diagrams, and final 8-section README.
    Fresh-clone install verification, slide deck (`docs/team2_slides.pdf`), and demo video
    (`docs/team2_demo.mp4`).
  * *In Progress:* N/A. Completed all tasks
* **Who Did What:** Salima resolved frontend merge conflicts, configured root Redocly linting, fixed
  `groq-service/openapi.yaml` examples, synced gateway OpenAPI session auth, ran all 12 API tests, updated both diagrams,
  and wrote the final README; Jason completed `user-service` (Google OAuth 2.0, email/password auth, sessions) and
  `decks-service` session verification; David authored the `openapi.yaml` files and Swagger UI setup and finshed
  working on and his half of the demo video.
* **Risks & Challenges:** Late integration of `user-service` and overlapping finals/exams across the team left less 
buffer time for end to end testing and recording the demo video; we are mitigating this with a strict Dec 9 feature
freeze and splitting slide/video tasks.
* **Retrospective:**
    * *What went well:* Using `lowdb` and `AI_MODE=mock` let us build and test CRUD, the AI tool loop, and the React 
UI quickly without database setup headaches or burning through Groq rate limits.
    * *What did not go well:* Pushing unresolved merge conflicts temporarily broke `main`, & waiting until finals week 
to finish remaining backend features made integration stressful and cut into time for testing and recording.
    * *What we would change:* Set firmer internal deadlines earlier in the quarter with more proactive check ins well 
before finals week so features are merged and tested early instead of scrambling at the last minute to fix broken merges 
or cover missing rubric items.

### Challenges & Future Work
* **Challenges:** Coordinating branches across different schedules, keeping AI drill cards strictly grounded to real 
weak cards in the active deck, and passing `302` OAuth redirects cleanly through the API Gateway.
* **Future Work:** Move from `lowdb` to hosted PostgreSQL/MySQL, add spaced-repetition review intervals based on card 
mastery history, support PDF note uploads, and package services with Docker Compose.
