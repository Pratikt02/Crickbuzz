# Architecture

## System overview

```mermaid
flowchart LR
  Browser[React client] <-->|HTTP /api and WebSocket /ws| Server[Express + ws server]
  Server <--> Mongo[(MongoDB: krikbuzz)]
  Server -. optional pub/sub .-> Redis[(Redis)]
  Server -. optional AI requests .-> Groq[Groq API]
  Server -. Web Push .-> Push[Browser push services]
```

The client and API are served from the same origin in production. During development, Vite runs separately and proxies `/api` and `/ws` to the Node server. The backend currently serves one simulated match, `demo`.

## Runtime components

| Component | Responsibility |
| --- | --- |
| `client/src/App.jsx` | Match Centre interface, scorecard, predictions, chat, Ask the match, alerts, summaries, estimated win chance, shot/pitch maps, bowling analysis, and match timeline. |
| `client/src/Extras.jsx` | Wicket alerts, summaries, voice/text Ask the match, match winner poll, and over quiz. |
| `client/src/useMatch.js` | Initial HTTP load, WebSocket connection, sequence-based reconnect, and client state for match/chat/leaderboard events. |
| `src/server.js` | MongoDB indexes and data access, auth, REST routes, simulator, scoring, WebSocket replay/fan-out, MongoDB ball relay, predictions, chat, and Ask the match. |
| `src/domain/cricket.js` | Cricket scorecard calculations, innings transitions, run buckets, prediction points, and win-chance heuristic. |
| `src/utils/commentaryGenerator.js` | Short local commentary templates for runs, wickets, wides, and no-balls; accepts an admin-provided override. |
| `src/domain/summary.js` | Derives innings facts and checks numbers in optional generated summary text against those facts. |
| `src/domain/insights.js` | Builds timeline events from stored balls and selects deterministic per-over quiz questions. |
| `src/bus.js` | In-process event delivery without Redis; Redis pub/sub when `REDIS_URL` is configured. |
| `src/push.js` | Validates web-push subscriptions, tracks active browser sessions, and sends wicket notifications only to active sessions when VAPID keys are configured. |

## Ball lifecycle and score correctness

1. Every enabled server instance checks a MongoDB lease. One instance owns the lease and simulates; other instances follow the primary instance’s ball messages. The lease expires after ten seconds, allowing another enabled instance to take over if the owner stops renewing it.
2. Before creating a ball, the simulator refreshes its current innings state from the newest stored delivery. This lets a new leader catch up with the persisted score.
3. The leader atomically increments the `runtime` sequence counter, constructs the delivery, generated pitch/shot location metadata, and scorecard, then inserts the ball into MongoDB. `balls.seq` has a unique index.
4. The scorecard uses legal deliveries for overs and run rate. Wides and no-balls add runs but do not increment the legal-ball count. After an innings ends, the next innings or demo game begins while the match id remains `demo`.
5. After persistence, the ball is broadcast. A wicket also triggers optional web push. Completed-over predictions are scored and a leaderboard update is broadcast. An innings end can create a summary asynchronously.

The automatic simulator uses a three-second interval. Actual delivery timing depends on process availability and database response time; the interval is not a real-world ball clock.

On a wicket, the server sends a Web Push payload only to subscriptions with an unexpired active browser session. Each open page renews its session every 20 seconds; page close removes that tab session when the browser reports it, and a two-minute MongoDB TTL expiry cleans up sessions after force-closing or process suspension. Tabs using the same browser subscription have separate session IDs, so closing one tab does not silence another. Reopening the site restores the subscription and starts a new session. The service worker shows a persistent system notification and focuses or opens the app when clicked. The browser/OS chooses the actual sound and can suppress it through its notification settings.

## WebSocket replay and fan-out

The client tracks the largest ball sequence it has processed and connects to `/ws?matchId=demo&since=<seq>`. The server reads all persisted balls with `seq > since`, ordered ascending. It queues messages that arrive while replay is being read, removes queued ball messages already covered by replay, sends the replay first, then switches that socket to live delivery. The client filters any duplicate sequence as an additional guard.

With one server, events are delivered to its connected sockets in process. With `REDIS_URL`, a Redis publisher and subscriber relay messages across server instances. Without Redis, each server polls MongoDB every 500 ms for newly stored balls and fans them out to its local sockets; chat, poll, prediction, and leaderboard events remain process-local. MongoDB remains the durable source for missed-ball replay; Redis is the lower-latency relay for all event types. Configure one shared Redis URL and one shared JWT secret for every instance when cross-instance chat and prediction updates are required.

## MongoDB collections

The database name is fixed in `src/server.js` as `krikbuzz`.

| Collection | Stored data and relevant behavior |
| --- | --- |
| `users` | Email, display name, scrypt password hash, and role. Email has a unique index. |
| `balls` | Each delivery, global `seq`, match/game/innings/over data, commentary, and the resulting scoreboard. A unique sequence index and a game/innings/sequence index support writes and reads. |
| `preds` | One user’s pick for a game, innings, and over plus points after settlement. A compound unique index prevents duplicate picks. |
| `chat` | Public chat message fields with an `expiresAt` TTL index. Messages are also deleted at startup if they are older than 30 days. |
| `summaries` | Summary text and three fact-derived highlights per completed innings. Old game summaries are pruned with old ball data. |
| `fan-polls` | One current match-winner vote per user and game; updates replace that user's choice. |
| `quiz-answers` | One answer per user, game, innings, and over, including correctness and points. Startup replaces the earlier one-per-game unique index when upgrading. |
| `subscriptions` | Browser push subscription endpoints and keys, used for wicket notifications. |
| `push-sessions` | One active session per open tab and push endpoint. A TTL index expires sessions two minutes after their last heartbeat. |
| `runtime` | Atomic ball sequence and simulator lease documents shared across app instances. |

When the simulated game advances, the server prunes balls, predictions, poll votes, quiz answers, and summaries older than the retained recent-game window. Chat retention is separate and lasts 30 days. MongoDB TTL deletion is asynchronous, so expiry is not guaranteed to happen at the exact expiration millisecond.

## API behavior

### Authentication and roles

Signup and login return a signed bearer token and public user fields. Passwords are hashed with Node’s `scryptSync`; the server does not store the plain password. Tokens are HMAC-signed and expire after seven days. `JWT_SECRET` must remain stable across restarts and identical across instances, or existing tokens fail validation.

New signups receive the `fan` role. If both `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set, startup upserts that account as `admin` and sets its configured password. The admin-only manual simulator route checks the role on the server.

### Predictions and leaderboard

The open prediction over is calculated from the current innings. A fan can submit one of `0-5`, `6-10`, or `11+` before that over starts. The server checks the requested innings and over against its current state and also relies on the unique MongoDB index to reject duplicates. Once an over ends, each prediction receives 10 points for the exact bucket, 3 for an adjacent bucket, and 0 otherwise. The Your Call leaderboard groups only settled prediction points by user and returns the top 20.

The match winner poll accepts one vote per user and game; voters can change their choice. The over quiz is deterministic for a game, innings, and over, and the API validates that the submitted quiz still matches the currently open over. A unique index prevents repeat answers. Correct answers add five points to the fan's separate quiz total in the quiz card; quiz points do not affect the Your Call leaderboard.

### Match insights

Every simulated ball may include a generated pitch line/length and, when there is a shot, a generated shot zone/angle/distance. The client uses those fields for the wagon wheel and pitch map; they are illustrative simulator data. Bowling analysis is computed from stored deliveries, including legal balls, runs, wickets, dots, and boundaries. The timeline is derived from the stored ball sequence and records wickets, simulated reviews, batter and team milestones, and innings transitions.

### Chat and moderation

Chat writes require authentication and are limited to five messages per user in ten seconds in each process. The server applies a local blocked-term check and, when configured, asks Groq to moderate the text. A blocked message returns HTTP 422. Accepted messages are stored, broadcast to connected fans, and expire after 30 days. Without Groq, moderation is limited to the local blocked-term list.

### Ask the match and summaries

Ask the match uses the stored current-innings balls to compute score, run rate, top scorer, top wicket-taker, player figures, boundaries, extras, current over, last delivery, and other supported facts. Groq can classify free-form questions into supported intents, but the answer values are computed from stored data. The fallback intent matcher supports common question forms when Groq is unavailable. Questions outside the available scorebook data are refused.

Ball commentary comes from a short local template selected from the recorded outcome. It is produced as part of recording the ball and does not call the LLM. At innings end, the server derives a headline and three highlights from stored balls; Groq may rephrase the summary, with a numeric guard rejecting text that introduces numbers absent from those facts.

## Deployment shape

The repository Dockerfile builds the Vite client and runs the Node server in a Node 22 container. The server serves the client bundle, REST API, and WebSocket endpoint on the same port. `PORT` is read from the hosting environment, and `/api/health` is available for health checks.

For more than one server instance:

- Point every instance at the same MongoDB database and Redis deployment.
- Set one identical `JWT_SECRET` on all instances.
- Leave `SIMULATOR` enabled on at least one instance. The MongoDB lease prevents multiple enabled instances from owning the simulator at once; instances with `SIMULATOR=off` do not try to lead.
- Keep the health check at `/api/health`.

If Redis is not configured, ball broadcasts are relayed by MongoDB polling, while chat, prediction, and leaderboard broadcasts reach only clients on the same process. Replay remains available from MongoDB when a client reconnects. The current rate limiter is process-local and is not shared by Redis.

## Current boundaries

- The match is a continuous simulation, not an external live cricket data integration.
- The delivery generator and probability model are demo heuristics. They should not be treated as official match data or a calibrated prediction service.
- The chat moderation fallback is a small blocked-term check; stronger moderation depends on the optional Groq service.
- Always-on behavior depends on the host keeping the service awake. A sleeping free instance pauses the simulator and WebSocket connections until it wakes.
