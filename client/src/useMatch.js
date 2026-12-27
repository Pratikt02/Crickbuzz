import { useEffect, useState } from 'react';

export const api = '/api/matches/demo/';

export async function call(url, body, token) {
  const headers = {};
  if (body) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  const response = await fetch(url, { ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}), headers });

  const data = await response.json();
  if (!response.ok) {
    throw Object.assign(new Error(data.error), { status: response.status });
  }

  return data;
}

export function useMatch() {
  const [balls, setBalls] = useState([]);
  const [chat, setChat] = useState([]);
  const [ranks, setRanks] = useState([]);
  const [predictionUpdate, setPredictionUpdate] = useState(null);
  const [fanPollUpdate, setFanPollUpdate] = useState(null);
  const [open, setOpen] = useState(null);
  const [status, setStatus] = useState('Loading match…');

  useEffect(() => {
    let socket;
    let reconnectTimer;
    let catchUpTimer;
    let catchUpInFlight = false;
    let stopped = false;
    let sequence = 0;
    let reconnectDelay = 500;

    function appendBalls(incomingBalls) {
      const freshBalls = incomingBalls.filter((ball) => ball.seq > sequence);
      if (freshBalls.length === 0) return;

      sequence = freshBalls.at(-1).seq;
      const latest = freshBalls.at(-1);

      setBalls((currentBalls) =>
        [...currentBalls, ...freshBalls].filter(
          (ball) => ball.game === latest.game && ball.innings === latest.innings,
        ),
      );
    }

    async function catchUp() {
      if (stopped || catchUpInFlight || document.visibilityState === 'hidden') return;
      catchUpInFlight = true;
      try {
        const [ballData, matchData] = await Promise.all([
          call(`${api}balls?since=${sequence}`),
          call('/api/matches'),
        ]);
        if (stopped) return;
        // Replay at the same pace as the simulator so a short disconnect does
        // not make several deliveries appear in one scoreboard jump.
        appendBalls((ballData.balls || []).slice(0, 1));
        const nextOpen = matchData.matches?.[0]?.open;
        if (nextOpen) {
          setOpen((current) => current
            && current.game === nextOpen.game
            && current.innings === nextOpen.innings
            && current.over === nextOpen.over
            ? current
            : nextOpen);
        }
      } catch {
        // WebSocket stays the fast path; try durable replay again on the next tick.
      } finally {
        catchUpInFlight = false;
      }
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') catchUp();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);

    function connect() {
      const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
      socket = new WebSocket(
        `${protocol}://${location.host}/ws?matchId=demo&since=${sequence}`,
      );

      socket.onopen = () => {
        reconnectDelay = 500;
        setStatus('Live');
        call(`${api}leaderboard`)
          .then(({ leaderboard }) => setRanks(leaderboard))
          .catch(() => {});
      };

      socket.onmessage = (event) => {
        const message = JSON.parse(event.data);

        if (message.type === 'ball') {
          appendBalls([message]);
          setOpen(message.open);
        } else if (message.type === 'chat') {
          setChat((currentChat) => [...currentChat, message].slice(-50));
        } else if (message.type === 'leaderboard') {
          setRanks(message.leaderboard);
        } else if (message.type === 'prediction') {
          setPredictionUpdate(message);
        } else if (message.type === 'fan-poll') {
          setFanPollUpdate(message);
        } else {
          setBalls((currentBalls) =>
            currentBalls.map((ball) =>
              ball.seq === message.seq
                ? { ...ball, commentary: message.text }
                : ball,
            ),
          );
        }
      };

      socket.onclose = () => {
        if (stopped) return;

        setStatus('Offline. Reconnecting…');
        reconnectTimer = setTimeout(() => {
          connect();
          reconnectDelay = Math.min(reconnectDelay * 2, 8000);
        }, reconnectDelay);
      };
    }

    async function loadMatch() {
      try {
        const matchSummary = await call('/api/matches');
        sequence = matchSummary.matches[0].from;

        const [ballData, chatData, leaderboardData] = await Promise.all([
          call(`${api}balls?since=${sequence}`),
          call(`${api}chat`),
          call(`${api}leaderboard`),
        ]);

        if (stopped) return;

        setOpen(matchSummary.matches[0].open);
        setBalls([]); // drop any saved copy shown while offline
        appendBalls(ballData.balls);
        setChat(chatData.messages);
        setRanks(leaderboardData.leaderboard);
        connect();
        catchUpTimer = window.setInterval(catchUp, 3000);
      } catch {
        if (!stopped) {
          const saved = JSON.parse(localStorage.getItem('scorecard') || '[]');
          if (saved.length) setBalls(saved);
          setStatus('Could not load the match. Retrying…');
          reconnectTimer = setTimeout(loadMatch, 3000);
        }
      }
    }

    loadMatch();

    return () => {
      stopped = true;
      clearTimeout(reconnectTimer);
      clearInterval(catchUpTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      socket?.close();
    };
  }, []);

  useEffect(() => {
    if (balls.length) localStorage.setItem('scorecard', JSON.stringify(balls));
  }, [balls]);

  return { balls, chat, ranks, open, status, predictionUpdate, fanPollUpdate };
}
