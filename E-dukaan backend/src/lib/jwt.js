const { SignJWT, jwtVerify } = require('jose');
const env = require('../config/env');

const secret = new TextEncoder().encode(env.JWT_SECRET);

// The audience keeps one kind of token from being used as another.
const sign = (claims, { audience, expiresIn }) =>
  new SignJWT(claims)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setAudience(audience)
    .setExpirationTime(expiresIn)
    .sign(secret);

const verify = async (token, { audience }) => {
  const { payload } = await jwtVerify(token, secret, { algorithms: ['HS256'], audience });
  return payload;
};

module.exports = { sign, verify };
