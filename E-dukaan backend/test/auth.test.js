const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const setup = require('./support/setup');

let t;
before(async () => (t = await setup()));
after(() => t.teardown());

const getCookie = (response, name = 'edk_refresh') =>
  response.headers['set-cookie']?.find((cookie) => cookie.startsWith(`${name}=`))?.split(';')[0];

describe('password login', () => {
  test('accepts the right password only', async () => {
    const { email } = await t.signUp();
    const ok = await t.api('post', '/auth/login').send({ email: email.toUpperCase(), password: 'correct-horse' }).expect(200);
    assert.ok(ok.body.accessToken);
    assert.match(ok.headers['set-cookie'][0], /HttpOnly/);
    assert.match(ok.headers['set-cookie'][0], /SameSite=Lax/);

    const wrong = await t.api('post', '/auth/login').send({ email, password: 'wrong' }).expect(401);
    const unknown = await t.api('post', '/auth/login').send({ email: 'nobody@example.com', password: 'wrong' }).expect(401);
    assert.equal(wrong.body.error.message, unknown.body.error.message);
  });

  test('refuses bad input', async () => {
    const { email } = await t.signUp();
    await t.api('post', '/auth/login').send({ email }).expect(400);
    await t.api('post', '/auth/login').send({ email: { $ne: null }, password: 'x' }).expect(400);
    await t.api('post', '/auth/register').send({ firstName: 'A', email: 'a@example.com', password: 'short' }).expect(400);
    await t.api('post', '/auth/register').send({ firstName: 'A', email, password: 'long-enough' }).expect(409);
  });

  test('never returns the password hash or lets people choose their role', async () => {
    const response = await t.api('post', '/auth/register').send({ firstName: 'Eve', email: 'eve@example.com', password: 'long-enough', Role: 'Admin' }).expect(201);
    assert.equal(response.body.user.role, 'customer');
    assert.ok(!JSON.stringify(response.body).includes('$2b$'));
    await t.api('get', '/admin/stats', response.body.accessToken).expect(403);
  });
});

describe('sessions', () => {
  const login = async () => {
    const { email } = await t.signUp();
    return t.api('post', '/auth/login').send({ email, password: 'correct-horse' });
  };

  test('a refresh token works once and reuse ends the session', async () => {
    const first = getCookie(await login());
    const second = getCookie(await t.api('post', '/auth/refresh').set('Cookie', first).expect(200));
    assert.notEqual(first, second);

    // Directly afterwards it could be a second tab
    const sameMoment = await t.api('post', '/auth/refresh').set('Cookie', first).expect(200);
    assert.equal(getCookie(sameMoment), undefined);

    const Session = require('../src/modules/auth/session.model');
    await Session.updateMany({}, { rotatedAt: new Date(Date.now() - 60_000) });
    await t.api('post', '/auth/refresh').set('Cookie', first).expect(401);
    await t.api('post', '/auth/refresh').set('Cookie', second).expect(401);
  });

  test('logout ends the session', async () => {
    const response = await login();
    const cookie = getCookie(response);
    await t.api('get', '/me', response.body.accessToken).expect(200);
    await t.api('post', '/auth/logout').set('Cookie', cookie).expect(204);
    await t.api('get', '/me', response.body.accessToken).expect(401);
    await t.api('post', '/auth/refresh').set('Cookie', cookie).expect(401);
  });

  test('visitors without a cookie are logged out without an error', async () => {
    const { body } = await t.api('post', '/auth/refresh').expect(200);
    assert.equal(body.user, null);
  });

  test('disabled users are locked out at once', async () => {
    const user = await t.signUp();
    await t.api('get', '/me', user.token).expect(200);
    await t.User.updateOne({ _id: user.id }, { disabled: true });
    await t.api('get', '/me', user.token).expect(401);
    await t.api('post', '/auth/login').send({ email: user.email, password: 'correct-horse' }).expect(403);
  });
});

describe('email links', () => {
  const getToken = (email, template) => {
    const message = t.outbox.findLast((item) => item.to === email && item.template === template);
    return message && new URL(message.data.url).searchParams.get('token');
  };

  test('confirms an email once', async () => {
    const user = await t.signUp();
    const token = getToken(user.email, 'verifyEmail');
    await t.api('post', '/auth/verify-email').send({ token }).expect(204);
    await t.api('post', '/auth/verify-email').send({ token }).expect(400);
    assert.equal((await t.api('get', '/me', user.token)).body.user.emailVerified, true);
  });

  test('resets a password and ends old sessions', async () => {
    const user = await t.signUp();
    const login = await t.api('post', '/auth/login').send({ email: user.email, password: 'correct-horse' });
    await t.api('post', '/auth/forgot-password').send({ email: user.email }).expect(202);
    await t.api('post', '/auth/forgot-password').send({ email: 'nobody@example.com' }).expect(202);
    const token = getToken(user.email, 'resetPassword');
    await t.api('post', '/auth/verify-email').send({ token }).expect(400); // Wrong kind of link
    await t.api('post', '/auth/reset-password').send({ token, password: 'new-password' }).expect(204);
    await t.api('post', '/auth/refresh').set('Cookie', getCookie(login)).expect(401);
    await t.api('post', '/auth/login').send({ email: user.email, password: 'correct-horse' }).expect(401);
    await t.api('post', '/auth/login').send({ email: user.email, password: 'new-password' }).expect(200);
  });
});

describe('social login', () => {
  const socialLogin = async (provider, { redirect = '/', state, changeNonce = false } = {}) => {
    const start = await t.api('get', `/auth/oauth/${provider}?redirect=${encodeURIComponent(redirect)}`).expect(302);
    const url = new URL(start.headers.location);
    assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
    t.google.nonce = changeNonce ? 'another-nonce' : url.searchParams.get('nonce');
    return t
      .api('get', `/auth/oauth/${provider}/callback?code=abc&state=${state || url.searchParams.get('state')}`)
      .set('Cookie', getCookie(start, 'edk_oauth'))
      .expect(302);
  };

  test('creates an account with Google and finds it again', async () => {
    t.google.profile = { sub: 'g-1', email: 'Gita@Example.com', email_verified: true, given_name: 'Gita', family_name: 'Shah' };
    const response = await socialLogin('google', { redirect: '/cart' });
    assert.equal(response.headers.location, 'http://shop.test/cart');
    const { body } = await t.api('post', '/auth/refresh').set('Cookie', getCookie(response)).expect(200);
    assert.equal(body.user.email, 'gita@example.com');
    await socialLogin('google');
    assert.equal(await t.User.countDocuments({ email: 'gita@example.com' }), 1);
  });

  test('creates an account with X when there is no email', async () => {
    t.x.profile = { id: 'x-1', name: 'Ravi Kumar', username: 'ravi' };
    const response = await socialLogin('x');
    const { body } = await t.api('post', '/auth/refresh').set('Cookie', getCookie(response)).expect(200);
    assert.deepEqual([body.user.firstName, body.user.lastName, body.user.email], ['Ravi', 'Kumar', undefined]);
  });

  test('taking over an unconfirmed account removes its old password', async () => {
    const attacker = await t.signUp();
    t.google.profile = { sub: 'g-2', email: attacker.email, email_verified: true, given_name: 'Owner' };
    await socialLogin('google');
    await t.api('post', '/auth/login').send({ email: attacker.email, password: 'correct-horse' }).expect(401);
  });

  test('does not link an email that Google has not confirmed', async () => {
    const victim = await t.signUp();
    t.google.profile = { sub: 'g-3', email: victim.email, email_verified: false, given_name: 'Mallory' };
    const response = await socialLogin('google');
    assert.match(response.headers.location, /\/login\?error=/);
    assert.equal(getCookie(response), undefined);
  });

  test('refuses a wrong state, a wrong nonce and other websites', async () => {
    t.google.profile = { sub: 'g-4', email: 'g4@example.com', email_verified: true, given_name: 'G' };
    assert.match((await socialLogin('google', { state: 'made-up' })).headers.location, /error=/);
    assert.match((await socialLogin('google', { changeNonce: true })).headers.location, /error=/);
    for (const redirect of ['https://evil.example', '//evil.example', '/\\evil.example']) {
      assert.equal((await socialLogin('google', { redirect })).headers.location, 'http://shop.test/');
    }
    await t.api('get', '/auth/oauth/constructor').expect(404);
  });
});
