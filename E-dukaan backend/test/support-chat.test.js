// The chat bubble comes from Baatein, which has to know who is logged in here.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { jwtVerify } = require('jose');
const setup = require('./support/setup');

const SECRET = 'the-secret-of-this-website-in-baatein';
let t;
before(async () => {
  t = await setup({ BAATEIN_URL: 'https://chat.test/', BAATEIN_KEY: 'shop-key', BAATEIN_SECRET: SECRET });
});
after(() => t.teardown());

const identityOf = async (token) => {
  const { body } = await t.api('get', '/support/identity', token).expect(200);
  const { payload } = await jwtVerify(body.identity, new TextEncoder().encode(SECRET), { algorithms: ['HS256'] });
  return payload;
};

test('the website learns where the chat is, but not the secret', async () => {
  const { body, text } = await t.api('get', '/config').expect(200);
  assert.deepEqual(body.chat, { url: 'https://chat.test', key: 'shop-key' });
  assert.ok(!text.includes(SECRET));
});

test('only a confirmed email address is passed on', async () => {
  const { id, email, token } = await t.signUp();
  const before = await identityOf(token);
  assert.equal(before.sub, id);
  assert.equal(before.name, 'Asha Rao');
  assert.equal(before.email, undefined);
  assert.ok(before.exp > before.iat);

  await t.User.updateOne({ _id: id }, { emailVerified: true });
  assert.equal((await identityOf(token)).email, email);
});

test('visitors get no identity', async () => {
  await t.api('get', '/support/identity').expect(401);
});
