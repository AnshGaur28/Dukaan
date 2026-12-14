// Prepares the database for this version: npm run migrate
// Run it before starting a new version. It is safe to run again.
const mongoose = require('mongoose');
const { connectDb } = require('../src/config/db');
const User = require('../src/modules/users/user.model');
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
  .then(createIndexes)
  .then(() => console.log('The database is up to date'))
  .catch((error) => {
    console.error('Migration failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
