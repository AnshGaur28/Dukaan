// The tools that Baatein AI uses in the shop, called with a real MCP client.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { SignJWT } = require('jose');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');
const setup = require('./support/setup');

const SECRET = 'the-secret-of-this-website-in-baatein';
let t;
let http;
let customer;
let product;

before(async () => {
  t = await setup({ BAATEIN_KEY: 'shop-key', BAATEIN_SECRET: SECRET });
  http = await new Promise((resolve) => {
    const server = t.app.listen(0, '127.0.0.1', () => resolve(server));
  });
  customer = await t.signUp();
  product = await t.createProduct();
});
after(async () => {
  http.close();
  http.closeAllConnections();
  await t.teardown();
});

const signPass = (claims, { audience = 'assistant', expires = '2m', secret = SECRET, issued } = {}) => {
  const token = new SignJWT(claims).setProtectedHeader({ alg: 'HS256' }).setIssuedAt(issued).setExpirationTime(expires);
  if (audience) token.setAudience(audience);
  return token.sign(new TextEncoder().encode(secret));
};

const connect = async (token) => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  const url = new URL(`http://127.0.0.1:${http.address().port}/api/v1/mcp`);
  await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
  return client;
};

const call = async (claims, name, input = {}) => {
  const client = await connect(await signPass(claims));
  const { isError, content } = await client.callTool({ name, arguments: input });
  await client.close();
  return isError ? { error: content[0].text } : JSON.parse(content[0].text);
};
const confirmed = (order) => ({ sub: customer.id, confirmed: { tool: 'cancel_order', order } });
const newOrder = async (options) => (await t.placeOrder(customer, product, options)).body;

test('lists its tools, and marks the one that changes something', async () => {
  const client = await connect(await signPass({}));
  const { tools } = await client.listTools();
  await client.close();
  const changing = tools.filter((tool) => !tool.annotations.readOnlyHint).map((tool) => tool.name);
  assert.equal(tools.length, 5);
  assert.deepEqual(changing, ['cancel_order']);
});

test('only a fresh pass made for the assistant opens the tools', async () => {
  const old = Math.floor(Date.now() / 1000) - 600;
  const passes = [
    await signPass({ sub: customer.id }, { audience: null }),
    await signPass({ sub: customer.id }, { audience: 'other' }),
    await signPass({ sub: customer.id }, { secret: 'another-secret-that-is-not-shared' }),
    await signPass({ sub: customer.id }, { issued: old, expires: '1h' }),
    await signPass({ sub: '000000000000000000000000' }),
    (await t.api('get', '/support/identity', customer.token).expect(200)).body.identity,
    customer.token,
  ];
  for (const pass of passes) await t.api('post', '/mcp', pass).send({}).expect(401);
  await t.api('post', '/mcp').send({}).expect(401);
});

test('visitors can search products, but have no orders', async () => {
  const { products } = await call({}, 'search_products', { search: 'kurta', maxPrice: 600 });
  assert.equal(products[0].title, 'Cotton kurta');
  assert.equal(products[0].price, 500);
  assert.deepEqual(products[0].sizesInStock, ['M']);
  assert.equal((await call({}, 'get_product', { id: product.id })).description, 'A soft cotton kurta');
  assert.match((await call({}, 'list_my_orders')).error, /log in/);
});

test('shoppers see their own orders only, without address or phone number', async () => {
  const order = await newOrder();
  const mine = await call({ sub: customer.id }, 'get_my_order', { orderNumber: order.orderNumber.toLowerCase() });
  assert.equal(mine.status, 'PLACED');
  assert.ok(!JSON.stringify(mine).includes(t.ADDRESS.phone_no));
  assert.ok(!JSON.stringify(mine).includes(t.ADDRESS.address));

  const stranger = await t.signUp();
  assert.equal((await call({ sub: stranger.id }, 'get_my_order', { orderNumber: order.orderNumber })).error, 'Order not found');
  assert.equal((await call({ sub: stranger.id }, 'list_my_orders')).total, 0);
});

test('an order is cancelled only after the shopper confirmed that order', async () => {
  const [order, other] = [await newOrder(), await newOrder()];
  const input = { orderNumber: order.orderNumber };
  const stock = await t.getStock(product);

  assert.match((await call({ sub: customer.id }, 'cancel_order', input)).error, /not confirmed/);
  assert.match((await call(confirmed(other.orderNumber), 'cancel_order', input)).error, /not confirmed/);
  assert.equal(await t.getStock(product), stock);

  assert.equal((await call(confirmed(order.orderNumber), 'cancel_order', input)).status, 'CANCELLED');
  assert.equal(await t.getStock(product), stock + 1);
  assert.match((await call(confirmed(order.orderNumber), 'cancel_order', input)).error, /no longer/);
  assert.equal(await t.getStock(product), stock + 1);
});

test('orders paid online are left to a person', async () => {
  const order = await newOrder({ paymentMethod: 'online' });
  assert.match((await call(confirmed(order.orderNumber), 'cancel_order', { orderNumber: order.orderNumber })).error, /A person/);
  assert.equal((await call({ sub: customer.id }, 'get_my_order', { orderNumber: order.orderNumber })).status, 'PENDING_PAYMENT');
});
