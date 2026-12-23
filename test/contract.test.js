import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';

const base = process.env.BASE_URL || 'http://localhost:3000';
const get = async (path) => (await fetch(base + path)).json();
const post = (path, body, token) => fetch(base + path, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
  body: JSON.stringify(body),
});
const signup = async () => (await (await post('/api/auth/signup',
  { email: `t${Date.now()}${Math.random()}@x.io`, password: 'secret1', name: 'Tester' })).json()).token;

test('health, roles and ask', async () => {
  assert.deepEqual(await get('/api/health'), { status: 'ok' });
  const token = await signup();
  assert.equal((await post('/api/matches/demo/simulate', {}, token)).status, 403);
  assert.ok((await (await post('/api/matches/demo/ask', { question: 'who is the top scorer?' }, token)).json()).answer);
});

test('predictions lock and cannot be doubled', async () => {
  const token = await signup();
  const { innings, over } = (await get('/api/matches')).matches[0].open;
  const send = (o) => post('/api/matches/demo/predictions', { innings, over: o, bucket: '6-10' }, token);
  assert.equal((await send(over)).status, 201);
  assert.equal((await send(over)).status, 409);
  assert.equal((await send(over - 1)).status, 409);
  assert.ok(Array.isArray((await get('/api/matches/demo/leaderboard')).leaderboard));
});

test('chat blocks abuse and rate limits', async () => {
  const token = await signup();
  const say = (text) => post('/api/matches/demo/chat', { text }, token);
  assert.equal((await say('you bastard')).status, 422);
  for (let i = 0; i < 4; i++) await say('good shot');
  assert.equal((await say('one too many')).status, 429);
});

test('websocket replays in order without gaps', { timeout: 15000 }, async () => {
  const { balls } = await get('/api/matches/demo/balls?since=0');
  const since = balls.at(-5)?.seq ?? 0;
  const socket = new WebSocket(`${base.replace('http', 'ws')}/ws?matchId=demo&since=${since}`);
  const seen = [];
  await new Promise((resolve, reject) => {
    socket.on('error', reject);
    socket.on('message', (data) => {
      const message = JSON.parse(data);
      if (message.type === 'ball' && seen.push(message.seq) === 6) resolve();
    });
  });
  socket.close();
  seen.forEach((seq, i) => assert.equal(seq, since + i + 1));
});
