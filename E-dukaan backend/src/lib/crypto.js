const { randomBytes, createHash, createHmac, timingSafeEqual } = require('crypto');

const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const sha256Base64Url = (value) => createHash('sha256').update(value).digest('base64url');
const hmacSha256 = (secret, value) => createHmac('sha256', secret).update(value).digest('hex');

const safeEqual = (a, b) => {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
};

module.exports = { randomToken, sha256, sha256Base64Url, hmacSha256, safeEqual };
