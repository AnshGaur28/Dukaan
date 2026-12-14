// Makes an existing user an admin: npm run make-admin -- someone@example.com
const mongoose = require('mongoose');
const { connectDb } = require('../src/config/db');
const User = require('../src/modules/users/user.model');

const makeAdmin = async (email) => {
  if (!email) throw new Error('Usage: npm run make-admin -- someone@example.com');
  await connectDb();
  const user = await User.findOneAndUpdate({ email: email.toLowerCase() }, { $set: { Role: 'Admin' } });
  if (!user) throw new Error(`No user has the email ${email}. Sign up in the shop first.`);
  console.log(`${email} is now an admin`);
};

makeAdmin(process.argv[2])
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
