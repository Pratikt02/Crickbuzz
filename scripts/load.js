// 50 clients: how far apart does each ball arrive, first client to last?
import { WebSocket } from 'ws';
const url = (process.env.BASE_URL || 'http://localhost:3000').replace('http', 'ws');
const seen = new Map();
const sockets = Array.from({ length: 50 }, () => new WebSocket(`${url}/ws?matchId=demo`));
for (const socket of sockets) socket.on('message', (data) => {
  const m = JSON.parse(data);
  if (m.type === 'ball') seen.set(m.seq, [...(seen.get(m.seq) || []), Date.now()]);
});
setTimeout(() => {
  const rows = [...seen.values()].slice(1, -1);
  const spread = Math.max(...rows.map((t) => Math.max(...t) - Math.min(...t)));
  const complete = rows.filter((t) => t.length === 50).length;
  console.log(`${complete}/${rows.length} balls reached all 50 clients; worst spread ${spread} ms`);
  process.exit(rows.length && complete === rows.length && spread < 1000 ? 0 : 1);
}, 20000);
