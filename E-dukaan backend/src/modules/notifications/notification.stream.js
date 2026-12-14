const logger = require('../../config/logger');
const Notification = require('./notification.model');

// Open browser connections of this API instance, by user id.
const listeners = new Map();
let changeStream;
let closing = false;

const send = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

/**
 * Every API instance watches the collection and passes new notifications on to
 * its own connections. So it does not matter which instance created them, and
 * no separate message broker is needed.
 */
const startWatching = () => {
  changeStream = Notification.watch([{ $match: { operationType: 'insert' } }]);
  changeStream.on('change', ({ fullDocument }) => {
    for (const res of listeners.get(String(fullDocument.user)) ?? []) {
      send(res, 'notification', fullDocument);
    }
  });
  changeStream.on('error', (error) => {
    logger.error({ err: error }, 'Notification stream stopped');
    changeStream.close().catch(() => {});
    if (!closing) setTimeout(startWatching, 5000).unref();
  });
};

const stopWatching = async () => {
  closing = true;
  for (const responses of listeners.values()) {
    for (const res of responses) res.end();
  }
  await changeStream?.close();
};

const subscribe = (userId, req, res) => {
  const key = String(userId);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no',
  });
  send(res, 'ready', {});
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(res);

  // Proxies close connections that stay silent.
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 20_000);
  req.on('close', () => {
    clearInterval(heartbeat);
    listeners.get(key)?.delete(res);
    if (listeners.get(key)?.size === 0) listeners.delete(key);
  });
};

module.exports = { startWatching, stopWatching, subscribe };
