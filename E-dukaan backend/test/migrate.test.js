const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const { MongoClient } = require('mongoose').mongo;
const [first] = require('../scripts/data/photo-moves.json');

test('the sample products get their new photos, twice without harm', async () => {
  const database = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = database.getUri('dukaan-migrate');
  const client = await MongoClient.connect(uri);
  const db = client.db();
  await db.collection('products').insertMany([
    { title: 'Sample kurta', imageUrl: first.from, images: [first.from, 'https://example.com/other.jpg'] },
    { title: 'Own product', imageUrl: '/media/products/own.webp' },
  ]);
  await db.collection('shop_orders').insertOne({ items: [{ title: 'Sample kurta', imageUrl: first.from }, { title: 'Own', imageUrl: '/media/products/own.webp' }] });

  const env = { PATH: process.env.PATH, MONGO_URI: uri, JWT_SECRET: 'a-secret-that-is-only-used-by-the-tests', PUBLIC_URL: 'http://shop.test' };
  // Not spawnSync: the database runs in this process and would be blocked.
  const run = () =>
    new Promise((resolve) => {
      const child = spawn('node', [path.join(__dirname, '../scripts/migrate.js')], { env });
      let output = '';
      child.stdout.on('data', (chunk) => (output += chunk));
      child.stderr.on('data', (chunk) => (output += chunk));
      child.on('close', (status) => resolve({ status, output }));
    });
  for (let round = 0; round < 2; round += 1) {
    const { status, output } = await run();
    assert.equal(status, 0, output);
  }

  const [sample, own] = await db.collection('products').find().sort({ _id: 1 }).toArray();
  assert.equal(sample.imageUrl, first.to);
  assert.deepEqual(sample.images, [first.to, 'https://example.com/other.jpg']);
  assert.equal(own.imageUrl, '/media/products/own.webp');
  const order = await db.collection('shop_orders').findOne();
  assert.deepEqual(order.items.map((item) => item.imageUrl), [first.to, '/media/products/own.webp']);

  await client.close();
  await database.stop();
});
