import webpush from 'web-push';

export function createPush(env, Subscriptions) {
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
    async remove(endpoint) {
      const url = new URL(endpoint);
      if (url.protocol !== 'https:' || !allowed.test(url.hostname)) throw new Error('Unsupported push service');
      await Subscriptions.deleteOne({ endpoint });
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
      const all = await Subscriptions.find({}, { projection: { _id: 0, endpoint: 1, keys: 1 } }).toArray();
      if (all.length === 0) {
        console.warn('Wicket push skipped: no browser subscriptions are saved.');
        return;
      }

      const results = await Promise.all(all.map((subscription) => deliver(subscription, payload)));
      const accepted = results.filter(Boolean).length;

      console.info(`Wicket push accepted by ${accepted}/${all.length} push service(s).`);
    },
    async test(userId) {
      if (!enabled) throw new Error('Wicket push is not configured on this server.');
      const subscriptions = await Subscriptions.find(
        { userId },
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
