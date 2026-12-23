import webpush from 'web-push';

export function createPush(env, Subscriptions) {
  const publicKey = env.VAPID_PUBLIC_KEY;
  if (publicKey && env.VAPID_PRIVATE_KEY) {
    webpush.setVapidDetails(`mailto:${env.ADMIN_EMAIL || 'admin@example.com'}`, publicKey, env.VAPID_PRIVATE_KEY);
  }
  const enabled = Boolean(publicKey && env.VAPID_PRIVATE_KEY);
  // Only real browser push services, so the server cannot be pointed at other hosts.
  const allowed = /(^|\.)(googleapis\.com|mozilla\.com|windows\.com|apple\.com)$/;
  return {
    publicKey: enabled ? publicKey : null,
    async save(subscription) {
      const url = new URL(subscription.endpoint);
      if (url.protocol !== 'https:' || !allowed.test(url.hostname)) throw new Error('Unsupported push service');
      await Subscriptions.updateOne({ endpoint: subscription.endpoint }, { $set: subscription }, { upsert: true });
    },
    async wicket(ball) {
      if (!enabled) return;
      const payload = JSON.stringify({ title: 'Wicket!', body: `${ball.batter} out, bowled by ${ball.bowler}. ${ball.board.runs}/${ball.board.wkts}` });
      const all = await Subscriptions.find({}, { projection: { _id: 0 } }).toArray();
      await Promise.all(all.map((s) => webpush.sendNotification(s, payload, { TTL: 60 }).catch((e) =>
        [404, 410].includes(e.statusCode) && Subscriptions.deleteOne({ endpoint: s.endpoint }))));
    },
  };
}
