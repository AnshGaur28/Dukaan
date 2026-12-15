const ApiError = require('../lib/apiError');
const jwt = require('../lib/jwt');
const Session = require('../modules/auth/session.model');
const User = require('../modules/users/user.model');

const authenticate = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    throw ApiError.unauthorized();
  }

  let claims;
  try {
    claims = await jwt.verify(token, { audience: 'access' });
  } catch {
    throw ApiError.unauthorized('Your session has expired, please log in again');
  }

  // Looked up on every request, so a logout, a password reset, a blocked user or
  // a changed role works at once and not only after the token has expired.
  const [user, session] = await Promise.all([User.findById(claims.sub), Session.exists({ _id: claims.sid })]);
  if (!user || user.disabled || !session) {
    throw ApiError.unauthorized('Your session has expired, please log in again');
  }
  req.user = user;
  req.sessionId = claims.sid;
  next();
};

const requireAdmin = (req, res, next) => {
  if (req.user.Role !== 'Admin') {
    throw ApiError.forbidden('Admins only');
  }
  next();
};

module.exports = { authenticate, requireAdmin };
