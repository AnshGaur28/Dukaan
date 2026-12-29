const { randomUUID } = require('crypto');
const express = require('express');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const helmet = require('helmet');
const { pinoHttp } = require('pino-http');
const env = require('./config/env');
const logger = require('./config/logger');
const { isDbReady } = require('./config/db');
const { apiLimiter } = require('./middleware/rateLimits');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const paymentService = require('./modules/payments/payment.service');
const supportService = require('./modules/support/support.service');
const { serveImages } = require('./modules/uploads/storage');

const app = express();
app.set('trust proxy', env.TRUST_PROXY);
app.disable('x-powered-by');

// Health checks come first, so they are never logged or rate limited.
// healthz: the process runs. readyz: it can serve requests.
app.get('/healthz', (req, res) => res.json({ status: 'ok' }));
app.get('/readyz', (req, res) => res.status(isDbReady() ? 200 : 503).json({ database: isDbReady() ? 'ok' : 'down' }));

app.use(
  pinoHttp({
    logger,
    genReqId: (req, res) => {
      const id = randomUUID();
      res.setHeader('X-Request-Id', id);
      return id;
    },
    serializers: {
      req: ({ id, method, url }) => ({ id, method, url: url.split('?')[0] }), // Queries can contain login codes
      res: ({ statusCode }) => ({ statusCode }),
    },
  }),
);
app.use(helmet());
app.use(cors({ origin: env.PUBLIC_URL, credentials: true }));
app.use('/media', helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }), serveImages());

const api = express.Router();

// The signature covers the exact bytes, so this route needs the raw body.
api.post('/payments/webhook', express.raw({ type: 'application/json', limit: '200kb' }), async (req, res) => {
  await paymentService.handleWebhook(req.body, req.get('x-razorpay-signature'));
  res.status(200).json({ received: true });
});

api.use(apiLimiter);
// Answers can be personal, so nobody may store them. Public routes set their own value.
api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
// Compression would hold back the live notifications.
api.use(compression({ filter: (req, res) => !req.path.endsWith('/stream') && compression.filter(req, res) }));
api.use(express.json({ limit: '100kb' }));
api.use(cookieParser());

api.get('/config', (req, res) => res.json({ onlinePayment: env.paymentsEnabled, chat: supportService.publicSettings() }));
api.use('/auth', require('./modules/auth/auth.routes'));
api.use('/me', require('./modules/users/user.routes'));
api.use('/cart', require('./modules/cart/cart.routes'));
api.use('/orders', require('./modules/orders/order.routes'));
api.use('/notifications', require('./modules/notifications/notification.routes'));
api.use('/support', require('./modules/support/support.routes'));
api.use('/mcp', require('./modules/assistant/assistant.routes'));
api.use('/admin', require('./modules/admin/admin.routes'));
api.use('/products', require('./modules/reviews/review.routes'));
api.use('/', require('./modules/catalog/catalog.routes'));

app.use('/api/v1', api);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
