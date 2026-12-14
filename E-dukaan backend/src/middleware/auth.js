const ApiError = require('../lib/apiError');
const jwt = require('../lib/jwt');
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

  // Loaded on every request, so disabling a user or changing a role works at once.
  const user = await User.findById(claims.sub);
  if (!user || user.disabled) {
    throw ApiError.unauthorized();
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
