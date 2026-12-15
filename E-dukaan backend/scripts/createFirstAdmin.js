// Creates the admin from ADMIN_EMAIL and ADMIN_PASSWORD, for hosts without a
// terminal. Does nothing when that admin exists, so a changed password stays.
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const { connectDb } = require('../src/config/db');
const schemas = require('../src/modules/auth/auth.schemas');
const { endAllSessions } = require('../src/modules/auth/session.service');
const User = require('../src/modules/users/user.model');

const createFirstAdmin = async () => {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) return console.log('ADMIN_EMAIL or ADMIN_PASSWORD is not set, no admin created');
  const { email, password } = schemas.register
    .pick({ email: true, password: true })
    .parse({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

  await connectDb();
  const user = (await User.findOne({ email }).select('+password')) ?? new User({ email, firstName: 'Admin' });
  if (user.Role === 'Admin' && user.password) return console.log('The admin already exists');
  // Somebody else may have signed up with this address, so their login must end.
  user.set({ Role: 'Admin', password: await bcrypt.hash(password, 10), emailVerified: true, disabled: false });
  await user.save();
  await endAllSessions(user._id);
  return console.log('Created the first admin');
};

createFirstAdmin()
  .catch((error) => {
    console.error('Could not create the first admin:', error.issues?.map((issue) => issue.message).join(', ') ?? error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
