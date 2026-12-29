// The API as a function on Vercel. Elsewhere server.js starts it.
const mongoose = require('mongoose');
const { attachDatabasePool, waitUntil } = require('@vercel/functions');
const app = require('./app');
const env = require('./config/env');
const logger = require('./config/logger');
const { connectDb } = require('./config/db');
const paymentService = require('./modules/payments/payment.service');

const JOB_INTERVAL_MS = 5 * 60 * 1000;

// Vercel keeps an instance for several requests, which then share one connection.
let connecting = null;
const connect = () => {
  connecting ??= connectDb({ maxPoolSize: 5, maxIdleTimeMS: 10_000 }).then(
    // Closes idle connections before Vercel pauses the instance.
    () => attachDatabasePool(mongoose.connection.getClient()),
    (error) => {
      connecting = null;
      throw error;
    },
  );
  return connecting;
};

// Nothing runs between requests here, so visits also set off the payment jobs.
// An unpaid order only blocks stock when somebody is there who wants it.
let lastJobs = 0;
const runJobsNowAndThen = () => {
  if (!env.paymentsEnabled || !env.RUN_JOBS || Date.now() - lastJobs < JOB_INTERVAL_MS) return;
  lastJobs = Date.now();
  waitUntil(paymentService.runPaymentJobs().catch((error) => logger.error({ err: error }, 'Payment jobs failed')));
};

module.exports = async (req, res) => {
  try {
    await connect();
  } catch (error) {
    logger.error({ err: error }, 'Could not reach the database');
    res.writeHead(503, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ error: { code: 'unavailable', message: 'The shop is not available right now. Please try again in a minute.' } }));
    return;
  }
  runJobsNowAndThen();
  app(req, res);
};
