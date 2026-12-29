const mongoose = require('mongoose');
const env = require('./env');

mongoose.set('strictQuery', true);

const connectDb = (options) =>
  mongoose.connect(env.MONGO_URI, {
    serverSelectionTimeoutMS: 10_000,
    // In production indexes are built by "npm run migrate", not on every start.
    autoIndex: !env.isProduction,
    ...options,
  });

const isDbReady = () => mongoose.connection.readyState === 1;

module.exports = { connectDb, isDbReady };
