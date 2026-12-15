const { spawn } = require('node:child_process');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const setup = require('./support/setup');

let t;
let admin;
before(async () => {
  t = await setup();
  admin = await t.signUp({ admin: true });
});
after(() => t.teardown());

const PRODUCT = {
  title: 'New saree',
  description: 'Handwoven silk',
  brand: 'Kanchi',
  color: 'Gold',
  price: 4000,
  discountedPrice: 3000,
  imageUrl: 'https://example.com/saree.jpg',
  sizes: [{ name: 'Free', quantity: 4 }],
  category: { department: 'Women', group: 'Clothing', name: 'saree', label: 'Sarees' },
};

test('every admin address is closed to customers and visitors', async () => {
  const { token } = await t.signUp();
  for (const path of ['/stats', '/products', '/orders', '/users', '/audit']) {
    await t.api('get', `/admin${path}`).expect(401);
    await t.api('get', `/admin${path}`, token).expect(403);
  }
});

test('creates, changes, archives and restores a product', async () => {
  const { body: product } = await t.api('post', '/admin/products', admin.token).send(PRODUCT).expect(201);
  assert.equal(product.discountPercent, 25);
  await t.api('post', '/admin/products', admin.token).send({ ...PRODUCT, discountedPrice: 5000 }).expect(400);
  await t.api('post', '/admin/products', admin.token).send({ ...PRODUCT, imageUrl: 'javascript:alert(1)' }).expect(400);

  const { body: changed } = await t.api('put', `/admin/products/${product._id}`, admin.token).send({ ...PRODUCT, discountedPrice: 2000 }).expect(200);
  assert.equal(changed.discountPercent, 50);
  await t.api('put', `/admin/products/${product._id}/archived`, admin.token).send({ archived: true }).expect(200);
  await t.api('get', `/products/${product._id}`).expect(404);
  await t.api('put', `/admin/products/${product._id}/archived`, admin.token).send({ archived: false }).expect(200);
  await t.api('get', `/products/${product._id}`).expect(200);

  const { body: audit } = await t.api('get', '/admin/audit', admin.token).expect(200);
  assert.deepEqual(audit.items.slice(0, 4).map((entry) => entry.action), ['product.restore', 'product.archive', 'product.update', 'product.create']);
});

test('stores real images only, resized', async () => {
  const sharp = require('sharp');
  const upload = (content, name) => t.api('post', '/admin/images', admin.token).attach('image', content, name);
  const photo = await sharp({ create: { width: 1800, height: 2400, channels: 3, background: '#c0392b' } }).png().toBuffer();
  const { body } = await upload(photo, '../../evil.html').expect(201);
  assert.match(body.url, /^\/media\/products\/[0-9a-f-]{36}-1200\.webp$/);
  const large = await request(t.app).get(body.url).buffer(true).expect(200).expect('content-type', 'image/webp');
  const small = await request(t.app).get(body.url.replace('-1200.webp', '-400.webp')).buffer(true).expect(200);
  assert.equal((await sharp(large.body).metadata()).width, 1200);
  assert.equal((await sharp(small.body).metadata()).width, 400);

  const fakePng = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(50)]);
  await upload(fakePng, 'photo.png').expect(400);
  await upload(Buffer.from('<script>alert(1)</script>'), 'photo.png').expect(400);
  await upload(Buffer.alloc(6 * 1024 * 1024), 'big.png').expect(400);
  for (const suffix of ['-1200', '-400']) {
    await require('fs/promises').rm(require('path').join(__dirname, '../uploads', body.url.replace('/media/', '').replace('-1200.webp', `${suffix}.webp`)));
  }
});

test('shows sales for the chosen days', async () => {
  const product = await t.createProduct();
  await t.placeOrder(await t.signUp(), product, { quantity: 2 });
  await t.placeOrder(await t.signUp(), product, { paymentMethod: 'online' }); // Not paid, so not a sale
  const { body } = await t.api('get', '/admin/stats?days=7', admin.token).expect(200);
  assert.deepEqual([body.current.revenue, body.current.orders], [1000, 1]);
  assert.equal(body.series.length, 7);
  assert.equal(body.series.at(-1).revenue, 1000);
  assert.equal(body.topProducts[0].quantity, 2);
});

test('manages users but not the own account', async () => {
  const user = await t.signUp();
  await t.api('patch', `/admin/users/${admin.id}`, admin.token).send({ Role: 'Customer' }).expect(400);
  await t.api('patch', `/admin/users/${user.id}`, admin.token).send({ Role: 'Admin' }).expect(200);
  await t.api('get', '/admin/stats', user.token).expect(200);
  await t.api('patch', `/admin/users/${user.id}`, admin.token).send({ disabled: true }).expect(200);
  await t.api('get', '/admin/stats', user.token).expect(401);
  const { body } = await t.api('get', `/admin/users?search=${encodeURIComponent(user.email)}`, admin.token).expect(200);
  assert.equal(body.total, 1);
  assert.ok(!('password' in body.items[0]));
});

test('health checks and unknown addresses', async () => {
  await request(t.app).get('/healthz').expect(200);
  await request(t.app).get('/readyz').expect(200);
  const { body } = await t.api('get', '/nothing').expect(404);
  assert.ok(body.error.requestId);
  await t.api('post', '/auth/login').set('content-type', 'application/json').send('{bad').expect(400);
});

test('the first admin is created once and keeps a changed password', async () => {
  const run = (password) =>
    new Promise((resolve) => {
      const env = { ...process.env, ADMIN_EMAIL: 'Boss@example.com', ADMIN_PASSWORD: password };
      spawn('node', [path.join(__dirname, '../scripts/createFirstAdmin.js')], { env }).on('close', resolve);
    });
  assert.equal(await run('short'), 1);
  assert.equal(await run('first long password'), 0);
  assert.equal(await run('another long password'), 0);
  const login = (password) => t.api('post', '/auth/login').send({ email: 'boss@example.com', password });
  assert.equal((await login('first long password').expect(200)).body.user.role, 'admin');
  await login('another long password').expect(401);
});
