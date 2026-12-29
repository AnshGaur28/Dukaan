// The API as Vercel runs it: a function that gets single requests, without server.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const setup = require('./support/setup');

let t;
let handler;
let customer;
let product;
const get = (path, token) => {
  const call = request(handler).get(path);
  return token ? call.set('Authorization', `Bearer ${token}`) : call;
};

before(async () => {
  t = await setup({ VERCEL: '1', TRUST_PROXY: '4' });
  // The function connects by itself.
  await require('mongoose').disconnect();
  handler = require('../src/serverless');
});
after(() => t.teardown());

test('the first requests connect once, and get their answers', async () => {
  const answers = await Promise.all(Array.from({ length: 5 }, () => get('/api/v1/products').expect(200)));
  assert.equal(answers[0].body.total, 0);
  customer = await t.signUp();
  product = await t.createProduct();
  assert.equal((await get('/api/v1/products')).body.total, 1);
});

test('no connection stays open for news', async () => {
  await get('/api/v1/notifications/stream').expect(401);
  await get('/api/v1/notifications/stream', customer.token).expect(204);
});

test('the address of the visitor comes from Vercel', () => {
  assert.equal(require('../src/app').get('trust proxy'), 1);
});

test('visits cancel unpaid orders, at most every five minutes', async () => {
  const { Order } = require('../src/modules/orders/order.model');
  const expired = async () => {
    const { body } = await t.placeOrder(customer, product, { paymentMethod: 'online' });
    await Order.updateOne({ _id: body._id }, { expiresAt: new Date(0) });
    return async () => (await Order.findById(body._id)).status;
  };
  const statusOf = await expired();
  // The first requests above have already run the jobs.
  await get('/api/v1/products').expect(200);
  assert.equal(await statusOf(), 'PENDING_PAYMENT');

  const realNow = Date.now;
  Date.now = () => realNow() + 6 * 60 * 1000;
  try {
    await get('/api/v1/products').expect(200);
    for (let tries = 0; tries < 50 && (await statusOf()) !== 'CANCELLED'; tries += 1) await new Promise((resolve) => setTimeout(resolve, 100));
  } finally {
    Date.now = realNow;
  }
  assert.equal(await statusOf(), 'CANCELLED');
});

test('the signature of a payment covers the body as it was sent', async () => {
  const body = '{"event":  "something.else", "payload": {}}';
  const { hmacSha256 } = require('../src/lib/crypto');
  const send = (signature) => request(handler).post('/api/v1/payments/webhook').set({ 'content-type': 'application/json', 'x-razorpay-signature': signature }).send(body);
  await send(hmacSha256('webhook-secret', Buffer.from(body))).expect(200);
  await send('wrong').expect(400);
});
