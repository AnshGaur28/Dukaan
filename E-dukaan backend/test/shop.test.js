const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { createHmac, randomUUID } = require('crypto');
const request = require('supertest');
const setup = require('./support/setup');

let t;
before(async () => (t = await setup()));
after(() => t.teardown());

const runJobs = () => require('../src/modules/payments/payment.service').runPaymentJobs();
const expire = (order) => require('../src/modules/orders/order.model').Order.updateOne({ _id: order._id }, { expiresAt: new Date(0) });

describe('catalogue', () => {
  test('filters, sorts and searches', async () => {
    const red = await t.createProduct({ title: 'Silk sherwani', color: 'Red', price: 9000, discountedPrice: 8000 });
    await t.createProduct({ title: 'Linen kurta', color: 'Blue', price: 1000, discountedPrice: 900 });
    const get = async (query) => (await t.api('get', `/products?${query}`).expect(200)).body;

    assert.deepEqual((await get('colors=red')).items.map((item) => item._id), [red.id]);
    assert.deepEqual((await get('minPrice=7000')).items.map((item) => item._id), [red.id]);
    assert.equal((await get('search=sherwani')).total, 1);
    assert.equal((await get('sizes=L')).total, 0); // Sold out
    assert.equal((await get('category=mens_kurta&sort=price_high')).items[0]._id, red.id);
    assert.equal((await get('category=unknown')).total, 0);
    assert.ok((await get('colors[$ne]=x&minPrice[$gt]=1&page=-4&limit=9999')).total >= 2);
    await t.api('get', '/products/not-an-id').expect(400);

    const { body: categories } = await t.api('get', '/categories').expect(200);
    assert.deepEqual([categories[0].department, categories[0].label], ['Men', 'Mens kurta']);
  });
});

describe('cart', () => {
  test('keeps quantities within the stock', async () => {
    const product = await t.createProduct({ sizes: [{ name: 'M', quantity: 3 }, { name: 'L', quantity: 0 }] });
    const { token } = await t.signUp();
    const add = (size, quantity) => t.api('post', '/cart/items', token).send({ product: product.id, size, quantity });
    await add('M', 2).expect(200);
    const tooMany = await add('M', 2).expect(409);
    assert.equal(tooMany.body.error.message, 'Only 3 left in size M');
    await add('L', 1).expect(409);
    await add('XXL', 1).expect(400);
    const { body } = await t.api('get', '/cart', token).expect(200);
    assert.deepEqual([body.count, body.subtotal, body.discount, body.total], [2, 3000, 2000, 1000]);
    const removed = await t.api('delete', `/cart/items?product=${product.id}&size=M`, token).expect(200);
    assert.equal(removed.body.count, 0);
  });

  test('merges a visitor cart and skips what is sold out', async () => {
    const product = await t.createProduct();
    const { token } = await t.signUp();
    const items = [{ product: product.id, size: 'M', quantity: 2 }, { product: product.id, size: 'L', quantity: 1 }];
    const { body } = await t.api('post', '/cart/merge', token).send({ items }).expect(200);
    assert.deepEqual(body.items.map((item) => [item.size, item.quantity]), [['M', 2]]);
  });
});

describe('orders', () => {
  test('a cash order takes stock, empties the cart and tells everybody', async () => {
    const product = await t.createProduct();
    const customer = await t.signUp();
    const admin = await t.signUp({ admin: true });
    const { body: order } = (await t.placeOrder(customer, product, { quantity: 2 }));
    assert.equal(order.status, 'PLACED');
    assert.equal(order.total, 1000);
    assert.equal(await t.getStock(product), 8);
    assert.equal((await t.api('get', '/cart', customer.token)).body.count, 0);
    assert.equal((await t.api('get', '/notifications', customer.token)).body.unread, 1);
    assert.match((await t.api('get', '/notifications', admin.token)).body.items[0].title, /New order/);
    assert.ok(t.outbox.some((message) => message.to === customer.email && message.subject.includes(order.orderNumber)));
  });

  test('two customers cannot buy the same last item', async () => {
    const product = await t.createProduct({ sizes: [{ name: 'M', quantity: 1 }] });
    const customers = await Promise.all([1, 2, 3, 4].map(() => t.signUp()));
    const responses = await Promise.all(customers.map((customer) => t.placeOrder(customer, product)));
    assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409, 409, 409]);
    assert.equal(await t.getStock(product), 0);
  });

  test('a double click makes one order', async () => {
    const product = await t.createProduct();
    const customer = await t.signUp();
    const cart = await t.api('post', '/cart/items', customer.token).send({ product: product.id, size: 'M', quantity: 1 });
    const address = await t.api('post', '/me/addresses', customer.token).send(t.ADDRESS);
    const body = { addressId: address.body._id, paymentMethod: 'cod', checkoutId: randomUUID(), expectedTotal: cart.body.total };
    const responses = await Promise.all([1, 2, 3].map(() => t.api('post', '/orders', customer.token).send(body)));
    assert.deepEqual(responses.map((response) => response.status), [201, 201, 201]);
    assert.equal(new Set(responses.map((response) => response.body._id)).size, 1);
    assert.equal(await t.getStock(product), 9);
  });

  test('a changed price must be confirmed first', async () => {
    const product = await t.createProduct();
    const customer = await t.signUp();
    await t.api('post', '/cart/items', customer.token).send({ product: product.id, size: 'M', quantity: 1 });
    const address = await t.api('post', '/me/addresses', customer.token).send(t.ADDRESS);
    await t.Product.updateOne({ _id: product.id }, { discountedPrice: 700 });
    await t.api('post', '/orders', customer.token).send({ addressId: address.body._id, paymentMethod: 'cod', checkoutId: randomUUID(), expectedTotal: 500 }).expect(409);
    assert.equal(await t.getStock(product), 10);
  });

  test('other people cannot see, pay or cancel an order', async () => {
    const product = await t.createProduct();
    const { body: order } = await t.placeOrder(await t.signUp(), product);
    const stranger = await t.signUp();
    await t.api('get', `/orders/${order._id}`, stranger.token).expect(404);
    await t.api('post', `/orders/${order._id}/cancel`, stranger.token).expect(404);
    await t.api('post', `/orders/${order._id}/pay`, stranger.token).expect(404);
    await t.api('get', `/orders/${order._id}`).expect(401);
  });
});

describe('online payment', () => {
  const orderOnline = async () => {
    const product = await t.createProduct();
    const customer = await t.signUp();
    const { body: order } = await t.placeOrder(customer, product, { paymentMethod: 'online' });
    const pay = () => t.api('post', `/orders/${order._id}/pay`, customer.token);
    await pay().expect(200);
    const [linkId] = [...t.razorpay.links.keys()].slice(-1);
    const get = async () => (await t.api('get', `/orders/${order._id}`, customer.token)).body;
    return { product, customer, order, pay, linkId, get, link: t.razorpay.links.get(linkId) };
  };

  test('charges the discounted price and only believes Razorpay', async () => {
    const { customer, order, pay, link, linkId } = await orderOnline();
    assert.equal(order.status, 'PENDING_PAYMENT');
    assert.equal(link.amount, 50_000);
    const before = t.razorpay.links.size;
    await pay().expect(200);
    assert.equal(t.razorpay.links.size, before); // The same link again

    const check = () => t.api('post', `/orders/${order._id}/pay/check`, customer.token).expect(200);
    assert.equal((await check()).body.status, 'PENDING_PAYMENT');
    t.razorpay.pay(linkId);
    assert.equal((await check()).body.status, 'PLACED');
    assert.equal((await check()).body.history.length, 2);
    await pay().expect(409);
  });

  test('the webhook needs a valid signature', async () => {
    const { linkId, get } = await orderOnline();
    t.razorpay.pay(linkId);
    const body = JSON.stringify({ event: 'payment_link.paid', payload: { payment_link: { entity: { id: linkId } } } });
    const send = (signature) =>
      request(t.app).post('/api/v1/payments/webhook').set('content-type', 'application/json').set('x-razorpay-signature', signature).send(body);
    await send('wrong').expect(400);
    assert.equal((await get()).status, 'PENDING_PAYMENT');
    const signature = createHmac('sha256', 'webhook-secret').update(body).digest('hex');
    await Promise.all([send(signature).expect(200), send(signature).expect(200)]);
    const order = await get();
    assert.deepEqual([order.status, order.payment.status, order.history.length], ['PLACED', 'PAID', 2]);
  });

  test('an unpaid order expires and its stock comes back', async () => {
    const { order, product, link, get } = await orderOnline();
    assert.equal(await t.getStock(product), 9);
    await expire(order);
    await runJobs();
    assert.equal((await get()).status, 'CANCELLED');
    assert.equal(link.status, 'cancelled');
    assert.equal(await t.getStock(product), 10);
  });

  test('an order that was paid in time does not expire', async () => {
    const { order, linkId, get } = await orderOnline();
    t.razorpay.pay(linkId);
    await expire(order);
    await runJobs();
    assert.equal((await get()).status, 'PLACED');
  });

  test('cancelling a paid order refunds it, also when Razorpay is down at first', async () => {
    const { order, customer, product, linkId, get } = await orderOnline();
    t.razorpay.pay(linkId);
    await t.api('post', `/orders/${order._id}/pay/check`, customer.token).expect(200);
    t.razorpay.setDown(true);
    const cancelled = await t.api('post', `/orders/${order._id}/cancel`, customer.token).expect(200);
    assert.equal(cancelled.body.payment.status, 'REFUND_PENDING');
    t.razorpay.setDown(false);
    await runJobs();
    const { status, payment } = await get();
    assert.deepEqual([status, payment.status], ['CANCELLED', 'REFUNDED']);
    assert.equal(t.razorpay.payments.get(payment.paymentId).status, 'refunded');
    assert.equal(await t.getStock(product), 10);
    await t.api('post', `/orders/${order._id}/cancel`, customer.token).expect(409);
  });

  test('money that arrives after cancelling goes back', async () => {
    const { order, customer, linkId, get } = await orderOnline();
    t.razorpay.pay(linkId);
    await t.api('post', `/orders/${order._id}/cancel`, customer.token).expect(200);
    const { status, payment } = await get();
    assert.deepEqual([status, payment.status], ['CANCELLED', 'REFUNDED']);
  });
});

describe('delivery and reviews', () => {
  test('only moves forward and only buyers can review', async () => {
    const product = await t.createProduct();
    const customer = await t.signUp();
    const admin = await t.signUp({ admin: true });
    const { body: order } = await t.placeOrder(customer, product);
    const setStatus = (status, token = admin.token) => t.api('put', `/admin/orders/${order._id}/status`, token).send({ status });
    const review = (token) => t.api('put', `/products/${product.id}/reviews/mine`, token).send({ rating: 4, review: 'Lovely' });

    await setStatus('SHIPPED', customer.token).expect(403);
    await setStatus('DELIVERED').expect(409);
    await setStatus('CONFIRMED').expect(200);
    await review(customer.token).expect(403);
    await t.api('put', `/admin/orders/${order._id}/status`, admin.token).send({ status: 'SHIPPED', tracking: { carrier: 'Delhivery', number: '123' } }).expect(200);
    await t.api('post', `/orders/${order._id}/cancel`, customer.token).expect(409);
    const delivered = await setStatus('DELIVERED').expect(200);
    assert.equal(delivered.body.payment.status, 'PAID');

    await review(customer.token).expect(200);
    await review(customer.token).expect(200);
    await review(admin.token).expect(403);
    const { body } = await t.api('get', `/products/${product.id}/reviews`).expect(200);
    assert.deepEqual([body.total, body.ratings], [1, { 4: 1 }]);
    assert.ok(!JSON.stringify(body).includes(customer.email));
    assert.equal((await t.api('get', `/products/${product.id}`)).body.ratingAverage, 4);
  });
});
