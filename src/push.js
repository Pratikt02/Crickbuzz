import webpush from 'web-push';

const ACTIVE_SESSION_TTL_MS = 2 * 60 * 1000;

export function createPush(env, Subscriptions, PushSessions) {
  const publicKey = env.VAPID_PUBLIC_KEY;
  if (publicKey && env.VAPID_PRIVATE_KEY) {
    webpush.setVapidDetails(`mailto:${env.ADMIN_EMAIL || 'admin@example.com'}`, publicKey, env.VAPID_PRIVATE_KEY);
  }
  const enabled = Boolean(publicKey && env.VAPID_PRIVATE_KEY);
  // Only real browser push services, so the server cannot be pointed at other hosts.
  const allowed = /(^|\.)(googleapis\.com|mozilla\.com|windows\.com|apple\.com)$/;
  async function deliver(subscription, payload) {
    try {
      await webpush.sendNotification(subscription, payload, { TTL: 60, urgency: 'high' });
      return true;
    } catch (error) {
      const status = Number(error?.statusCode) || null;
      const hint = status === 401 || status === 403 ? ' Check that the VAPID public/private keys match.' : '';
      console.error(`Push notification failed (${status ? `HTTP ${status}` : 'network error'}).${hint}`);
      if (status === 404 || status === 410) {
        await Subscriptions.deleteOne({ endpoint: subscription.endpoint }).catch(() => {});
      }
      return false;
    }
  }
  return {
    publicKey: enabled ? publicKey : null,
    async save(subscription, userId) {
      if (!subscription?.keys?.p256dh || !subscription?.keys?.auth) throw new Error('Incomplete push subscription');
      const url = new URL(subscription.endpoint);
      if (url.protocol !== 'https:' || !allowed.test(url.hostname)) throw new Error('Unsupported push service');
      await Subscriptions.updateOne(
        { endpoint: subscription.endpoint },
        { $set: { ...subscription, userId } },
        { upsert: true },
      );
    },
    async heartbeat(endpoint, sessionId, userId) {
      const ownsSubscription = await Subscriptions.findOne(
        { endpoint, userId },
        { projection: { _id: 1 } },
      );
      if (!ownsSubscription) return false;

      await PushSessions.updateOne(
        { endpoint, sessionId },
        {
          $set: {
            endpoint,
            sessionId,
            userId,
            expiresAt: new Date(Date.now() + ACTIVE_SESSION_TTL_MS),
          },
        },
        { upsert: true },
      );
      return true;
    },
    async stopSession(endpoint, sessionId, userId) {
      await PushSessions.deleteOne({ endpoint, sessionId, userId });
    },
    async remove(endpoint) {
      const url = new URL(endpoint);
      if (url.protocol !== 'https:' || !allowed.test(url.hostname)) throw new Error('Unsupported push service');
      await Subscriptions.deleteOne({ endpoint });
      await PushSessions.deleteMany({ endpoint });
    },
    async wicket(ball) {
      if (!enabled) {
        console.error('Wicket push skipped: VAPID keys are not configured.');
        return;
      }
      const payload = JSON.stringify({
        kind: 'wicket',
        title: 'Wicket!',
        body: `${ball.batter} out, bowled by ${ball.bowler}. ${ball.board.runs}/${ball.board.wkts}`,
        tag: `wicket-${ball.seq}`,
        url: '/',
      });
      const now = new Date();
      const sessions = await PushSessions.find(
        { expiresAt: { $gt: now } },
        { projection: { _id: 0, endpoint: 1 } },
      ).toArray();
      const endpoints = [...new Set(sessions.map((session) => session.endpoint))];
      if (!endpoints.length) {
        console.info('Wicket push skipped: no active Krikbuzz browser sessions.');
        return;
      }

      const activeSubscriptions = await Subscriptions.find(
        { endpoint: { $in: endpoints } },
        { projection: { _id: 0, endpoint: 1, keys: 1 } },
      ).toArray();
      if (!activeSubscriptions.length) return;

      const results = await Promise.all(activeSubscriptions.map((subscription) => deliver(subscription, payload)));
      const accepted = results.filter(Boolean).length;

      console.info(`Wicket push accepted by ${accepted}/${activeSubscriptions.length} active push service(s).`);
    },
    async test(userId) {
      if (!enabled) throw new Error('Wicket push is not configured on this server.');
      const sessions = await PushSessions.find(
        { userId, expiresAt: { $gt: new Date() } },
        { projection: { _id: 0, endpoint: 1 } },
      ).toArray();
      const endpoints = [...new Set(sessions.map((session) => session.endpoint))];
      if (!endpoints.length) return { accepted: 0, total: 0 };
      const subscriptions = await Subscriptions.find(
        { userId, endpoint: { $in: endpoints } },
        { projection: { _id: 0, endpoint: 1, keys: 1 } },
      ).toArray();
      if (!subscriptions.length) return { accepted: 0, total: 0 };
      const payload = JSON.stringify({
        kind: 'test',
        title: 'Krikbuzz test alert',
        body: 'Wicket notifications are set up on this device.',
        tag: 'krikbuzz-test',
        url: '/',
      });
      const results = await Promise.all(subscriptions.map((subscription) => deliver(subscription, payload)));
      const accepted = results.filter(Boolean).length;
      console.info(`Test push accepted by ${accepted}/${subscriptions.length} push service(s).`);
      return { accepted, total: subscriptions.length };
    },
  };
}
