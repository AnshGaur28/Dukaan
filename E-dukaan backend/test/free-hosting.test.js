// Without AWS: emails through Brevo and product images in a bucket that speaks S3.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const setup = require('./support/setup');
const { startS3, startBrevo } = require('./support/fakes');

let t;
let s3;
let brevo;
before(async () => {
  [s3, brevo] = await Promise.all([startS3(), startBrevo()]);
  t = await setup({
    UPLOADS_BUCKET: 'shop-media',
    AWS_ENDPOINT_URL: s3.url,
    AWS_REGION: 'us-west-004',
    AWS_ACCESS_KEY_ID: 'key-id',
    AWS_SECRET_ACCESS_KEY: 'key',
    BREVO_API_KEY: 'brevo-key',
    BREVO_API_URL: brevo.url,
    EMAIL_FROM: 'shop@example.com',
  });
});
after(() => t.teardown());

test('emails go to Brevo, and a failed attempt is tried again', async () => {
  brevo.failNext = 1;
  const { email } = await t.signUp();
  const message = brevo.sent.find((item) => item.to[0].email === email);
  assert.equal(message.sender.email, 'shop@example.com');
  assert.match(message.subject, /confirm/i);
  assert.match(message.htmlContent, /http:\/\/shop\.test\/verify-email\?token=/);
  assert.ok(message.textContent);
});

test('a failing mail service does not stop a sign-up', async () => {
  brevo.failNext = 2;
  await t.signUp();
});

test('images are stored in the bucket and served under /media', async () => {
  const admin = await t.signUp({ admin: true });
  const photo = await require('sharp')({ create: { width: 800, height: 1000, channels: 3, background: '#e67e22' } }).jpeg().toBuffer();
  const { body } = await t.api('post', '/admin/images', admin.token).attach('image', photo, 'photo.jpg').expect(201);
  assert.ok(s3.objects.has(`/shop-media${body.url}`));
  assert.ok(s3.objects.has(`/shop-media${body.url.replace('-1200.webp', '-400.webp')}`));

  const image = await request(t.app).get(body.url).buffer(true).expect(200).expect('content-type', 'image/webp').expect('cache-control', /immutable/);
  assert.equal(image.body.toString('latin1', 8, 12), 'WEBP');
  await request(t.app).get('/media/products/00000000-0000-0000-0000-000000000000.png').expect(404);
  await request(t.app).get('/media/../package.json').expect(404);
});

test('without Baatein there is no chat', async () => {
  const { body } = await t.api('get', '/config').expect(200);
  assert.equal(body.chat, null);
  const { token } = await t.signUp();
  await t.api('get', '/support/identity', token).expect(404);
});
