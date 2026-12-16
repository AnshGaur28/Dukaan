const mongoose = require('mongoose');
const env = require('./config/env');
const logger = require('./config/logger');
const { connectDb } = require('./config/db');
const alerts = require('./lib/alerts');
const app = require('./app');
const notificationStream = require('./modules/notifications/notification.stream');
const paymentService = require('./modules/payments/payment.service');

const JOB_INTERVAL_MS = 5 * 60 * 1000;

const start = async () => {
  await connectDb();
  notificationStream.startWatching();

  // In AWS a scheduled task runs this instead (npm run expire-orders).
  const jobs =
    env.RUN_JOBS &&
    setInterval(() => {
      paymentService.runPaymentJobs().catch((error) => logger.error({ err: error }, 'Payment jobs failed'));
    }, JOB_INTERVAL_MS);

  const server = app.listen(env.PORT, () => logger.info(`API is listening on port ${env.PORT}`));
  // Longer than the idle time of the load balancer (60 s), or it would reuse closed connections.
  server.keepAliveTimeout = 65_000;

  const stop = async (signal) => {
    logger.info({ signal }, 'Stopping');
    setTimeout(() => process.exit(1), 25_000).unref();
    clearInterval(jobs);
    const closed = new Promise((resolve) => server.close(resolve));
    await notificationStream.stopWatching();
    await closed;
    await mongoose.disconnect();
    process.exit(0);
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
};

// Told to Slack before the process ends, which the host then starts again.
const crash = async (error, message) => {
  logger.fatal({ err: error }, message);
  await alerts.settled();
  process.exit(1);
};
process.on('uncaughtException', (error) => crash(error, 'Crashed'));

start().catch((error) => crash(error, 'Could not start the API'));
