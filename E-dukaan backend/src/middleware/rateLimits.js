const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');

const limiter = (windowMinutes, limit) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test' && !process.env.TEST_RATE_LIMITS,
    message: { error: { code: 'rate_limited', message: 'Too many requests, please try again later' } },
  });

// Counted per IP address and per API instance.
module.exports = {
  apiLimiter: limiter(1, 300),
  authLimiter: limiter(15, 20),
};
