const { SQSClient, SendMessageCommand } = require('@aws-sdk/client-sqs');
const env = require('../config/env');
const logger = require('../config/logger');
const templates = require('./emailTemplates');

const sqs = env.EMAIL_QUEUE_URL && new SQSClient({ region: env.AWS_REGION });

// Without AWS: one call to Brevo, retried once. Hosts like Render block the
// usual mail ports, so this goes over HTTPS.
const sendWithBrevo = async (message) => {
  const body = JSON.stringify({
    sender: { email: env.EMAIL_FROM, name: env.EMAIL_FROM_NAME },
    to: [{ email: message.to }],
    subject: message.subject,
    htmlContent: message.html,
    textContent: message.text,
  });
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(`${env.BREVO_API_URL}/v3/smtp/email`, {
      method: 'POST',
      headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return;
    const retry = attempt === 1 && (response.status === 429 || response.status >= 500);
    if (!retry) throw new Error(`Brevo answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }
};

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
  if (!sqs && env.BREVO_API_KEY) {
    try {
      await sendWithBrevo(message);
    } catch (error) {
      logger.error({ err: error, template }, 'Could not send an email');
    }
    return;
  }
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
