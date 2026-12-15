// Cancels unpaid orders and retries refunds: npm run expire-orders
// A scheduled ECS task runs this every 5 minutes.
const mongoose = require('mongoose');
const logger = require('../src/config/logger');
const { connectDb } = require('../src/config/db');
const paymentService = require('../src/modules/payments/payment.service');

connectDb()
  .then(() => paymentService.runPaymentJobs())
  .then((result) => {
    logger.info(result, 'Payment jobs finished');
    if (result.failed) process.exitCode = 1;
  })
  .catch((error) => {
    logger.fatal({ err: error }, 'Payment jobs failed');
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
