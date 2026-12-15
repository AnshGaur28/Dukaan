// Prepares the database for this version: npm run migrate
// Run it before starting a new version. It is safe to run again.
const mongoose = require('mongoose');
const { connectDb } = require('../src/config/db');
const User = require('../src/modules/users/user.model');
const { Product } = require('../src/modules/catalog/product.model');
const { Order } = require('../src/modules/orders/order.model');
const photoMoves = require('./data/photo-moves.json');
require('../src/app'); // Loads every model

const lowercaseEmails = async () => {
  const users = await User.find({ email: /[A-Z]/ }).select('email');
  for (const user of users) {
    const email = user.email.toLowerCase();
    if (await User.exists({ _id: { $ne: user._id }, email })) {
      console.warn(`Skipped user ${user._id}: another account has the same email in small letters`);
    } else {
      await User.updateOne({ _id: user._id }, { $set: { email } });
    }
  }
};

// The sample products used to show photos from another shop's servers. They
// now come with the website, and past orders show the same photos.
const moveSamplePhotos = async () => {
  let moved = 0;
  for (const { from, to } of photoMoves) {
    const main = await Product.updateMany({ imageUrl: from }, { $set: { imageUrl: to } });
    await Product.updateMany({ images: from }, { $set: { 'images.$[photo]': to } }, { arrayFilters: [{ photo: from }] });
    await Order.updateMany({ 'items.imageUrl': from }, { $set: { 'items.$[item].imageUrl': to } }, { arrayFilters: [{ 'item.imageUrl': from }] });
    moved += main.modifiedCount;
  }
  if (moved) console.log(`Sample products with new photos: ${moved}`);
};

const createIndexes = async () => {
  let failed = 0;
  for (const model of Object.values(mongoose.models)) {
    try {
      await model.createIndexes();
    } catch (error) {
      failed += 1;
      console.error(`Could not create the indexes of ${model.collection.name}: ${error.message}`);
    }
  }
  if (failed) throw new Error(`${failed} collection(s) need attention`);
};

connectDb()
  .then(lowercaseEmails)
  .then(moveSamplePhotos)
  .then(createIndexes)
  .then(() => console.log('The database is up to date'))
  .catch((error) => {
    console.error('Migration failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
