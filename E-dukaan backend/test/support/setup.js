const { randomUUID } = require('crypto');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const request = require('supertest');
const fakes = require('./fakes');

/** Starts a throwaway database and the fake services, then loads the app. */
const setup = async (overrides = {}) => {
  const [database, razorpay, google, x] = await Promise.all([
    MongoMemoryReplSet.create({ replSet: { count: 1 } }),
    fakes.startRazorpay(),
    fakes.startGoogle('google-client'),
    fakes.startX(),
  ]);
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGO_URI: database.getUri('dukaan-test'),
    JWT_SECRET: 'a-secret-that-is-only-used-by-the-tests',
    PUBLIC_URL: 'http://shop.test',
    GOOGLE_CLIENT_ID: 'google-client',
    GOOGLE_CLIENT_SECRET: 'google-secret',
    GOOGLE_ISSUER: google.url,
    X_CLIENT_ID: 'x-client',
    X_CLIENT_SECRET: 'x-secret',
    X_API_URL: x.url,
    RAZORPAY_KEY_ID: 'key',
    RAZORPAY_KEY_SECRET: 'secret',
    RAZORPAY_WEBHOOK_SECRET: 'webhook-secret',
    RAZORPAY_API_URL: razorpay.url,
    EMAIL_QUEUE_URL: '',
    UPLOADS_BUCKET: '',
    BAATEIN_KEY: '',
    BAATEIN_SECRET: '',
    ...overrides,
  });

  const { connectDb } = require('../../src/config/db');
  const app = require('../../src/app');
  const { outbox } = require('../../src/queue/email');
  const User = require('../../src/modules/users/user.model');
  const { Product } = require('../../src/modules/catalog/product.model');
  const { createCategoryPath } = require('../../src/modules/catalog/catalog.service');
  await connectDb();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

  const api = (method, path, token) => {
    const call = request(app)[method](`/api/v1${path}`);
    return token ? call.set('Authorization', `Bearer ${token}`) : call;
  };

  const signUp = async ({ admin = false } = {}) => {
    const email = `${randomUUID()}@example.com`;
    const { body } = await api('post', '/auth/register').send({ firstName: 'Asha', lastName: 'Rao', email, password: 'correct-horse' }).expect(201);
    if (admin) await User.updateOne({ email }, { Role: 'Admin' });
    return { email, token: body.accessToken, id: body.user.id };
  };

  const createProduct = async (fields) => {
    const category = await createCategoryPath({ department: 'Men', group: 'Clothing', name: 'mens_kurta' });
    return Product.create({
      title: 'Cotton kurta',
      description: 'A soft cotton kurta',
      brand: 'Majestic',
      color: 'Green',
      price: 1500,
      discountedPrice: 500,
      imageUrl: 'https://example.com/kurta.jpg',
      sizes: [{ name: 'M', quantity: 10 }, { name: 'L', quantity: 0 }],
      category,
      ...fields,
    });
  };

  const ADDRESS = { firstname: 'Asha', lastname: 'Rao', address: '1 MG Road', city: 'Pune', state: 'Maharashtra', postalcode: '411001', phone_no: '9876543210' };

  const placeOrder = async (customer, product, { quantity = 1, paymentMethod = 'cod', checkoutId = randomUUID() } = {}) => {
    const cart = await api('post', '/cart/items', customer.token).send({ product: product.id, size: 'M', quantity }).expect(200);
    const address = await api('post', '/me/addresses', customer.token).send(ADDRESS).expect(201);
    return api('post', '/orders', customer.token).send({ addressId: address.body._id, paymentMethod, checkoutId, expectedTotal: cart.body.total });
  };

  const getStock = async (product) => (await Product.findById(product.id)).sizes[0].quantity;

  const teardown = async () => {
    await mongoose.disconnect();
    await database.stop();
  };

  return { app, api, outbox, razorpay, google, x, signUp, createProduct, placeOrder, getStock, teardown, ADDRESS, User, Product };
};

module.exports = setup;
