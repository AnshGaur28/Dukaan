const pino = require('pino');
const env = require('./env');
const { hooks } = require('../lib/alerts');

const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  hooks,
  redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
  ...(env.NODE_ENV === 'development' && {
    transport: { target: 'pino-pretty', options: { ignore: 'pid,hostname', singleLine: true } },
  }),
});

module.exports = logger;
