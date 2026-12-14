const { SQSClient, SendMessageCommand } = require('@aws-sdk/client-sqs');
const env = require('../config/env');
const logger = require('../config/logger');
const templates = require('./emailTemplates');

const sqs = env.EMAIL_QUEUE_URL && new SQSClient({ region: env.AWS_REGION });

// Read by the tests and empty in production.
const outbox = [];

/**
 * Hands an email to the queue. A Lambda (lambda/email-sender) sends it with
 * SES and retries failures, so a slow mail service never slows down a request.
 * An email must never break the action that caused it, so errors are only logged.
 */
const sendEmail = async (to, template, data) => {
  const { subject, html, text } = templates[template](data);
  const message = { to, subject, html, text };
  if (!sqs) {
    if (env.NODE_ENV === 'test') outbox.push({ ...message, template, data });
    logger.info({ to, subject, ...(env.NODE_ENV === 'development' && { url: data.url }) }, 'Email not sent, no queue is set up');
    return;
  }
  try {
    await sqs.send(new SendMessageCommand({ QueueUrl: env.EMAIL_QUEUE_URL, MessageBody: JSON.stringify(message) }));
  } catch (error) {
    logger.error({ err: error, template }, 'Could not queue an email');
  }
};

module.exports = { sendEmail, outbox };
