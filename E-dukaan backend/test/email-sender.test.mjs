import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

test('the Lambda reports only the emails that failed', async (t) => {
  const sent = [];
  const ses = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const email = JSON.parse(body);
    const isBad = email.Destination.ToAddresses[0] === 'bad@example.com';
    if (!isBad) sent.push(email);
    res.writeHead(isBad ? 400 : 200, { 'content-type': 'application/json' }).end(JSON.stringify(isBad ? { message: 'Rejected' } : { MessageId: '1' }));
  });
  await new Promise((resolve) => ses.listen(0, '127.0.0.1', resolve));
  t.after(() => ses.close());
  Object.assign(process.env, {
    AWS_ENDPOINT_URL: `http://127.0.0.1:${ses.address().port}`,
    AWS_REGION: 'ap-south-1',
    AWS_ACCESS_KEY_ID: 'test',
    AWS_SECRET_ACCESS_KEY: 'test',
    FROM_EMAIL: 'shop@example.com',
  });

  const { handler } = await import('../lambda/email-sender/index.mjs');
  const record = (messageId, body) => ({ messageId, body });
  const email = (to) => JSON.stringify({ to, subject: 'Hello', html: '<p>Hi</p>', text: 'Hi' });
  const result = await handler({
    Records: [record('a', email('good@example.com')), record('b', email('bad@example.com')), record('c', 'not json')],
  });
  assert.deepEqual(result.batchItemFailures, [{ itemIdentifier: 'b' }, { itemIdentifier: 'c' }]);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].FromEmailAddress, 'shop@example.com');
});
