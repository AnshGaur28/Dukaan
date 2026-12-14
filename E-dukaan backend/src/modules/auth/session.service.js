const { isValidObjectId } = require('mongoose');
const ApiError = require('../../lib/apiError');
const jwt = require('../../lib/jwt');
const { randomToken, sha256 } = require('../../lib/crypto');
const logger = require('../../config/logger');
const Session = require('./session.model');
const User = require('../users/user.model');

const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;
// Two tabs can refresh at the same moment. The slower one sends the token
// that was just replaced, which is not theft.
const REUSE_GRACE_MS = 15_000;

const createAccessToken = (user, sessionId) =>
  jwt.sign({ sub: user._id.toString(), sid: sessionId.toString() }, { audience: 'access', expiresIn: '15m' });

const toResult = async (user, session, secret) => ({
  user: user.toProfile(),
  accessToken: await createAccessToken(user, session._id),
  refreshToken: secret && `${session._id}.${secret}`,
});

const startSession = async (user, userAgent) => {
  const secret = randomToken();
  const session = await Session.create({
    user: user._id,
    tokenHash: sha256(secret),
    userAgent: userAgent?.slice(0, 300),
    expiresAt: new Date(Date.now() + SESSION_MS),
  });
  return toResult(user, session, secret);
};

/**
 * Swaps a refresh token for a new one. Every token works once: when an old
 * token comes back, somebody copied it, so the whole session is ended.
 */
const refreshSession = async (refreshToken) => {
  const [sessionId, secret] = (refreshToken || '').split('.');
  if (!secret || !isValidObjectId(sessionId)) throw ApiError.unauthorized();

  const tokenHash = sha256(secret);
  const newSecret = randomToken();
  let session = await Session.findOneAndUpdate(
    { _id: sessionId, tokenHash, expiresAt: { $gt: new Date() } },
    {
      $set: {
        tokenHash: sha256(newSecret),
        previousTokenHash: tokenHash,
        rotatedAt: new Date(),
        expiresAt: new Date(Date.now() + SESSION_MS),
      },
    },
    { returnDocument: 'after' },
  );
  const rotated = Boolean(session);

  if (!session) {
    session = await Session.findById(sessionId);
    const isRecent =
      session?.previousTokenHash === tokenHash && Date.now() - session.rotatedAt.getTime() < REUSE_GRACE_MS;
    if (!isRecent) {
      if (session) {
        logger.warn({ sessionId, userId: session.user }, 'Refresh token reuse, session ended');
        await session.deleteOne();
      }
      throw ApiError.unauthorized();
    }
  }

  const user = await User.findById(session.user);
  if (!user || user.disabled) {
    await session.deleteOne();
    throw ApiError.unauthorized();
  }
  return toResult(user, session, rotated && newSecret);
};

const endSession = async (refreshToken) => {
  const [sessionId, secret] = (refreshToken || '').split('.');
  if (secret && isValidObjectId(sessionId)) {
    await Session.deleteOne({ _id: sessionId, tokenHash: sha256(secret) });
  }
};

const endAllSessions = (userId) => Session.deleteMany({ user: userId });
const endOtherSessions = (userId, sessionId) => Session.deleteMany({ user: userId, _id: { $ne: sessionId } });

module.exports = { SESSION_MS, startSession, refreshSession, endSession, endAllSessions, endOtherSessions };
