# Krikbuzz Live

## Getting Started

Install dependencies, configure the environment, build the client, and start the server:

```bash
npm install
cp .env.example .env
npm run build
npm start
```

Open http://localhost:3000 in your browser. Node.js 22 or newer and MongoDB are required.

## Testing

Run the unit tests:

```bash
npm test
```

With the server running, run the API contract tests:

```bash
npm run contract
```

## Environment
`JWT_SECRET` (set in production), `GROQ_API_KEY` (commentary, intent, moderation; fallbacks without it),
`LLM_MODEL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `MONGO_URI`, `PORT`.

## Design
- One Node process: REST, WebSocket hub, simulator (a ball every 3 s), MongoDB.
- Live messages are queued during replay, so reconnects get no gaps.
- Only the next unbowled over accepts predictions.
- Ask: the model picks an intent; code computes every number.

## Deploy
Use a long-running host (Render, Railway, Fly) with MongoDB Atlas as `MONGO_URI`. Run one instance.


Stack: MongoDB, Express, React (Vite), Node. UI development: `cd client && npm run dev`.

## Extras
- Two instances: `docker compose up --build` (set `SIMULATOR=off` on all but one).
- Push: `npx web-push generate-vapid-keys`, then set both `VAPID_*` variables.
- Offline scorecard and voice need HTTPS or localhost; the service worker runs only in the production build.
- Load check: `node scripts/load.js`.
- Rate limits are counted per instance.
