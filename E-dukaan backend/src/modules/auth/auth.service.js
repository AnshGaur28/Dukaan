const bcrypt = require('bcrypt');
const ApiError = require('../../lib/apiError');
const User = require('../users/user.model');
const sessionService = require('./session.service');
const verificationService = require('./verification.service');

// Compared against when the email is unknown, so both cases take equally long
// and the response time does not reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', 10);

const register = async ({ firstName, lastName, email, password }, userAgent) => {
  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists');
  }
  const user = await User.create({ firstName, lastName, email, password: await bcrypt.hash(password, 10) });
  await verificationService.sendVerificationEmail(user);
  return sessionService.startSession(user, userAgent);
};

const login = async ({ email, password }, userAgent) => {
  const user = await User.findOne({ email }).select('+password');
  const matches = await bcrypt.compare(password, user?.password || DUMMY_HASH);
  if (!user?.password || !matches) {
    throw ApiError.unauthorized('Wrong email or password');
  }
  if (user.disabled) {
    throw ApiError.forbidden('This account has been disabled');
  }
  return sessionService.startSession(user, userAgent);
};

// Says nothing about whether the email is registered.
const requestPasswordReset = async (email) => {
  const user = await User.findOne({ email, disabled: { $ne: true } });
  if (user) await verificationService.sendResetEmail(user);
};

const resetPassword = async ({ token, password }) => {
  const user = await verificationService.useToken(token, 'reset');
  user.password = await bcrypt.hash(password, 10);
  user.emailVerified = true; // The link was opened from their inbox
  await user.save();
  await sessionService.endAllSessions(user._id);
};

module.exports = { register, login, requestPasswordReset, resetPassword };
