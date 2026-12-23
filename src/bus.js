/* Fan-out across instances. Without REDIS_URL, messages stay in this process. */
export async function createBus(url, onMessage) {
  if (!url) return (message) => onMessage(message);
  const { createClient } = await import('redis');
  const publisher = createClient({ url });
  const subscriber = publisher.duplicate();
  for (const client of [publisher, subscriber]) client.on('error', (e) => console.error('Redis:', e.message));
  await Promise.all([publisher.connect(), subscriber.connect()]);
  await subscriber.subscribe('krikbuzz', (text) => onMessage(JSON.parse(text)));
  return (message) => publisher.publish('krikbuzz', JSON.stringify(message)).catch(console.error);
}
