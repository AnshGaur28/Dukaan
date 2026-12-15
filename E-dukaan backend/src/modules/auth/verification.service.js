const ApiError = require('../../lib/apiError');
const env = require('../../config/env');
const { randomToken, sha256 } = require('../../lib/crypto');
const { sendEmail } = require('../../queue/email');
const EmailToken = require('./emailToken.model');
const User = require('../users/user.model');

const MINUTES = { verify: 24 * 60, reset: 30 };

const createToken = async (user, purpose) => {
  const token = randomToken();
  await EmailToken.deleteMany({ user: user._id, purpose });
  await EmailToken.create({
    user: user._id,
    purpose,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + MINUTES[purpose] * 60 * 1000),
  });
  return token;
};

const useToken = async (token, purpose) => {
  const found = await EmailToken.findOneAndDelete({ tokenHash: sha256(token), purpose, expiresAt: { $gt: new Date() } });
  const user = found && (await User.findById(found.user));
  if (!user || user.disabled) {
    throw ApiError.badRequest('This link is no longer valid. Please request a new one.');
  }
  return user;
};

const sendVerificationEmail = async (user) => {
  if (!user.email || user.emailVerified) return;
  const token = await createToken(user, 'verify');
  await sendEmail(user.email, 'verifyEmail', { name: user.firstName, url: `${env.PUBLIC_URL}/verify-email?token=${token}` });
};

const sendResetEmail = async (user) => {
  const token = await createToken(user, 'reset');
  await sendEmail(user.email, 'resetPassword', { name: user.firstName, url: `${env.PUBLIC_URL}/reset-password?token=${token}` });
};

const verifyEmail = async (token) => {
  const user = await useToken(token, 'verify');
  user.emailVerified = true;
  return user.save();
};

module.exports = { sendVerificationEmail, sendResetEmail, verifyEmail, useToken };
