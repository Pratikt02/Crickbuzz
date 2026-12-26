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
      if (!subscription?.keys?.p256dh || !subscription?.keys?.auth) throw new Error('Incomplete push subscription');
      const url = new URL(subscription.endpoint);
      if (url.protocol !== 'https:' || !allowed.test(url.hostname)) throw new Error('Unsupported push service');
      await Subscriptions.updateOne({ endpoint: subscription.endpoint }, { $set: subscription }, { upsert: true });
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
        title: 'Wicket!',
        body: `${ball.batter} out, bowled by ${ball.bowler}. ${ball.board.runs}/${ball.board.wkts}`,
        tag: `wicket-${ball.seq}`,
      });
      const all = await Subscriptions.find({}, { projection: { _id: 0 } }).toArray();
      if (all.length === 0) {
        console.warn('Wicket push skipped: no browser subscriptions are saved.');
        return;
      }

      let accepted = 0;
      await Promise.all(all.map(async (subscription) => {
        try {
          await webpush.sendNotification(subscription, payload, { TTL: 60, urgency: 'high' });
          accepted += 1;
        } catch (error) {
          const status = Number(error?.statusCode) || null;
          const hint = status === 401 || status === 403 ? ' Check that the VAPID public/private keys match.' : '';
          console.error(`Wicket push failed (${status ? `HTTP ${status}` : 'network error'}).${hint}`);
          if (status === 404 || status === 410) {
            await Subscriptions.deleteOne({ endpoint: subscription.endpoint });
          }
        }
      }));

      console.info(`Wicket push accepted by ${accepted}/${all.length} push service(s).`);
    },
  };
}
