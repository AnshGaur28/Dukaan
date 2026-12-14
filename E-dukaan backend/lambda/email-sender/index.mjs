import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2'; // Part of the Lambda runtime

const ses = new SESv2Client({});

const send = ({ to, subject, html, text }) =>
  ses.send(
    new SendEmailCommand({
      FromEmailAddress: process.env.FROM_EMAIL,
      Destination: { ToAddresses: [to] },
      Content: {
        Simple: {
          Subject: { Data: subject, Charset: 'UTF-8' },
          Body: { Html: { Data: html, Charset: 'UTF-8' }, Text: { Data: text, Charset: 'UTF-8' } },
        },
      },
    }),
  );

/**
 * Sends the emails in the queue. Only failed messages are reported back, so
 * SQS repeats those and nobody receives an email twice because of another one.
 */
export const handler = async ({ Records }) => {
  const results = await Promise.allSettled(Records.map(async (record) => send(JSON.parse(record.body))));
  const batchItemFailures = [];
  results.forEach((result, index) => {
    const { messageId } = Records[index];
    if (result.status === 'fulfilled') {
      console.log(JSON.stringify({ level: 'info', messageId, sesId: result.value.MessageId }));
    } else {
      console.error(JSON.stringify({ level: 'error', messageId, error: result.reason?.message }));
      batchItemFailures.push({ itemIdentifier: messageId });
    }
  });
  return { batchItemFailures };
};
