const { jwtVerify } = require('jose');
const env = require('../../config/env');
const ApiError = require('../../lib/apiError');
const User = require('../users/user.model');

const AUDIENCE = 'assistant';
const MAX_AGE = '5m';

/**
 * Baatein signs a short pass for each question, with the secret it shares with
 * this shop. Shoppers can see the pass of the chat bubble (support.service.js),
 * which has the same secret, so only one made for the assistant counts here.
 */
const readPass = async (header = '') => {
  const [scheme, token] = header.split(' ');
  if (scheme.toLowerCase() !== 'bearer' || !token) throw ApiError.unauthorized('A pass is needed');
  let claims;
  try {
    const secret = new TextEncoder().encode(env.BAATEIN_SECRET);
    ({ payload: claims } = await jwtVerify(token, secret, {
      algorithms: ['HS256'],
      audience: AUDIENCE,
      maxTokenAge: MAX_AGE,
      requiredClaims: ['exp'],
    }));
  } catch {
    throw ApiError.unauthorized('This pass is not valid or has expired');
  }
  if (!claims.sub) return { user: null, confirmed: null };

  const user = await User.findById(claims.sub).catch(() => null);
  if (!user || user.disabled) throw ApiError.unauthorized('This pass is not valid or has expired');
  // What the shopper pressed "Yes" for, like { tool: 'cancel_order', order: 'EDK-7K2M9QXA' }.
  return { user, confirmed: claims.confirmed ?? null };
};

module.exports = { readPass, AUDIENCE };
