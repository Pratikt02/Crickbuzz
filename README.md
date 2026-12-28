# Krikbuzz LIVE

Krikbuzz LIVE is a mobile-first cricket match centre with a continuously running **simulated** T20 match. The demo match has the stable id `demo` and is labelled India vs Australia in the UI. It does not connect to a provider for real fixtures or scores.

## What it includes

- Live scorecard with runs, wickets, legal-ball overs, run rate, batter and bowler details, and a win-chance estimate.
- A ball simulator that attempts a delivery every three seconds, stores each delivery with a globally increasing sequence number, and sends updates over WebSockets.
- Sequence-based replay when a browser reconnects, so it can request balls after its last received sequence.
- Over-run predictions, one pick per fan per over, automatic scoring, and a leaderboard in Your Call based only on prediction points.
- A separate personal quiz-points total in the quiz card; quiz points do not affect the Your Call leaderboard.
- Fan chat with a five-message-per-ten-second per-user limit, basic abuse checks, optional Groq moderation, and real-time delivery.
- Free-text “Ask the match” answers grounded in the current innings scorebook.
- Wagon wheel and pitch map driven by shot and delivery-location metadata saved with each simulated ball.
- Bowling spell analysis with legal overs, economy, dot-ball rate, wickets, and boundary count.
- A match timeline for wickets, simulated reviews, batter/team milestones, innings breaks, and match completion.
- A match winner fan poll and one five-point cricket quiz per fan per over; quiz points are tracked separately from Your Call standings.
- Wicket push notifications that stay active while the site is open, including a background tab, plus optional innings summaries. Closed sessions stop receiving pushes and resume automatically when the site is reopened.
- Fan and admin accounts. Admins can manually simulate a delivery and provide a commentary override.

## Stack

- Node.js 22 or newer, Express 5, and native WebSockets through `ws`.
- MongoDB for users, balls, predictions, chat, summaries, push subscriptions and active browser sessions, and simulator coordination.
- React 18 and Vite for the web client.
- Optional Redis pub/sub for low-latency cross-instance chat, prediction, and leaderboard fan-out; stored balls are relayed from MongoDB when Redis is absent.
- Optional Groq API integration for question classification, chat moderation, and innings summaries. Ball commentary itself uses local templates and does not wait on an LLM.

## Run locally

### Requirements

- Node.js 22+
- npm
- A reachable MongoDB server (local MongoDB or MongoDB Atlas)

The app always selects the MongoDB database named `krikbuzz` in code. The database name at the end of `MONGO_URI` does not override that selection.

### Install and configure

```powershell
npm install
npm --prefix client install
Copy-Item .env.example .env
```

Edit `.env` and set at least `MONGO_URI`. Set a stable, private `JWT_SECRET` as well, especially if you restart or run more than one server. Without it, a new secret is generated at process startup and existing login tokens stop working after a restart.

### Start development servers

```powershell
npm run dev
```

The API and WebSocket server use port `3000`; Vite serves the client on `http://localhost:5173` and proxies `/api` and `/ws` to the API. Open the Vite URL in a browser. MongoDB must be reachable before the backend starts.

### Build and run as one server

```powershell
npm run build    

npm start
```

The build creates `client/dist`. Express serves those files and the API from the same origin. Set `PORT` if the hosting platform provides a port. The repository `Dockerfile` uses Node 22, builds the client, and starts the server.

## Environment variables

Copy `.env.example` to `.env` for local development. Keep `.env` out of Git and never put credentials in client-side variables.

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | HTTP and WebSocket port. Defaults to `3000`; use the value supplied by the host. |
| `MONGO_URI` | Yes | MongoDB connection string. The app uses the `krikbuzz` database. |
| `JWT_SECRET` | Strongly recommended | Stable HMAC signing secret for seven-day bearer tokens. Keep it identical on all server instances. |
| `ADMIN_EMAIL` | Optional | Email to create or promote to the admin role at startup. Used with `ADMIN_PASSWORD`. |
| `ADMIN_PASSWORD` | Optional | Password set for the configured admin email at startup. |
| `SIMULATOR` | No | `off` disables the automatic simulator on that instance. Any other value, including the default `on`, enables lease attempts. |
| `REDIS_URL` | No | Redis connection string for cross-instance chat, prediction, and leaderboard pub/sub. Without it, persisted balls are relayed from MongoDB to each server's local sockets; other live events remain process-local. |
| `GROQ_API_KEY` | No | Enables optional Groq-backed question classification, chat moderation, and innings summary text. Local fallbacks remain available when omitted or unavailable. |
| `LLM_MODEL` | No | Groq model name. The server has a default if this is blank. |
| `VAPID_PUBLIC_KEY` | No | Public VAPID key for browser push notifications. Configure together with the private key. |
| `VAPID_PRIVATE_KEY` | No | Private VAPID key for browser push notifications. Keep this secret. |

An admin account is provisioned only when both `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set. Normal signups always receive the `fan` role.

To receive wicket alerts, sign in and enable alerts on each device. The server needs both VAPID keys, and the browser or installed PWA needs notification permission. The page renews its active session every 20 seconds; closing the tab ends that session when the browser reports the close, and a two-minute expiry handles force-closed browser processes. A background tab remains eligible for alerts while its session is active. Wicket alerts use the platform notification sound; the operating system can still silence them through notification or focus settings.

## API and live events

All routes below are served by the same Node server. Routes that change user data require `Authorization: Bearer <token>` unless noted otherwise.

| Route | Access | Description |
| --- | --- | --- |
| `GET /api/health` | Public | Returns `{ "status": "ok" }`. |
| `POST /api/auth/signup` | Public | Accepts `{ "email", "password", "name" }`; returns a token and user. |
| `POST /api/auth/login` | Public | Accepts `{ "email", "password" }`; returns a token and user. |
| `GET /api/matches` | Public | Lists the `demo` match and the open prediction over. |
| `GET /api/matches/demo/balls?since=<seq>` | Public | Returns stored balls with `seq` greater than the supplied value, in order. |
| `GET /api/matches/demo/leaderboard` | Public | Returns the top 20 users by scored prediction points. |
| `GET /api/matches/demo/predictions/poll` | Public | Returns the open innings/over and vote counts. |
| `GET /api/matches/demo/predictions/current` | Fan | Returns the caller’s current pick, recent picks, and vote counts. |
| `POST /api/matches/demo/predictions` | Fan | Accepts `{ "innings", "over", "bucket" }`, where bucket is `0-5`, `6-10`, or `11+`. |
| `GET /api/matches/demo/chat` | Public | Returns up to 50 recent chat messages. |
| `POST /api/matches/demo/chat` | Fan | Accepts `{ "text" }`; rejects blocked messages with HTTP 422 and rate-limited messages with HTTP 429. |
| `POST /api/matches/demo/ask` | Fan | Accepts `{ "question" }`; returns `{ "answer" }` based on the current innings data. |
| `GET /api/matches/demo/summary` | Public | Returns the latest stored innings summary, when available. |
| `GET /api/matches/demo/timeline` | Public | Returns recent wickets, simulated reviews, milestones, and innings events derived from stored balls. |
| `GET /api/matches/demo/fan-poll` | Fan | Returns match winner vote counts and the caller’s current vote. |
| `POST /api/matches/demo/fan-poll` | Fan | Accepts `{ "choice": "India" }` or `{ "choice": "Australia" }`; a fan can change their vote. |
| `GET /api/matches/demo/quiz` | Fan | Returns the current over’s quiz and any answer already submitted by the caller. |
| `POST /api/matches/demo/quiz` | Fan | Accepts `{ "game", "innings", "over", "choice" }`; one answer per fan per over, worth five points when correct. |
| `GET /api/push/key` | Public | Returns the VAPID public key or `null` when push is not configured. |
| `POST /api/push/subscribe` | Fan | Saves a browser push subscription. |
| `POST /api/push/session` | Fan | Renews or ends the caller’s active tab session for a saved push subscription. |
| `POST /api/push/test` | Fan | Sends a test push to the caller's active devices. |
| `POST /api/push/unsubscribe` | Fan | Removes a browser push subscription by endpoint. |
| `POST /api/matches/demo/simulate` | Admin | Records one simulated delivery; optional `{ "commentary" }` overrides the template. |

Connect to `ws(s)://<host>/ws?matchId=demo&since=<seq>` to receive live messages. Ball events use `{"type":"ball","seq":...}` and include scorecard state and the next open prediction over. Reconnect with the last processed sequence to replay missed deliveries before continuing with live events. Chat, poll count, and leaderboard updates are also sent through the WebSocket.

## Deploy on Render

1. Push the repository to GitHub and create a Render **Web Service** from that repository.
2. Choose **Docker** as the runtime, select the branch to deploy, and leave Root Directory blank for this repository.
3. Add the environment variables from the table above. In particular, use a hosted MongoDB URI, a stable `JWT_SECRET`, and admin credentials if you want an admin account.
4. For MongoDB Atlas, allow connections from the Render service’s outbound IP addresses or use the network access policy appropriate to your deployment.
5. Set the health check path to `/api/health` if Render offers that setting. The Dockerfile builds the client and starts the API server.
6. Open the deployed URL and check that `/api/health` returns `{"status":"ok"}` and the match page receives new balls.

On a multi-instance deployment, configure the same `REDIS_URL` and `JWT_SECRET` on every instance. MongoDB coordinates which instance simulates the match; Redis relays chat, prediction, and leaderboard events between instances. If Redis is absent, each server polls MongoDB every 500 ms for new balls and relays them to its connected fans. A free instance may sleep while idle, so it cannot guarantee uninterrupted always-on simulation or low-latency delivery after sleep.

## Project checks

The repository defines these commands:

```powershell
npm test
npm run contract
```

They run the unit/summary and API contract suites, respectively.

## Scope and notes

- The current match is generated demo data. It is not an official score feed, and the project currently exposes one match id: `demo`.
- Wagon wheel and pitch map locations are generated by the simulator; they are illustrative demo placements, not tracking data from a real match.
- The displayed win chance is a score-based estimate from the project’s own heuristic, not an official prediction or betting metric.
- Chat messages expire after 30 days through a MongoDB TTL index. Old ball data, predictions, and summaries are pruned as later simulated games complete; the most recent game history is retained for replay.
- Chat rate limiting is held in server memory, so it is per process and resets when that process restarts. Redis currently handles event fan-out, not distributed rate limiting.
- The WebSocket match stream is public. Chat, predictions, Ask the match, and push subscription changes require a logged-in account.
