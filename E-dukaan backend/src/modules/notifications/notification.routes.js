const { Router } = require('express');
const env = require('../../config/env');
const { authenticate } = require('../../middleware/auth');
const notificationService = require('./notification.service');
const { subscribe } = require('./notification.stream');

const router = Router();

router.use(authenticate);
router.get('/', async (req, res) => res.json(await notificationService.list(req.user._id)));
// Vercel bills a connection for as long as it is open, so the shop asks once a minute there.
router.get('/stream', (req, res) => (env.isServerless ? res.status(204).end() : subscribe(req.user._id, req, res)));
router.post('/read', async (req, res) => {
  await notificationService.markAllRead(req.user._id);
  res.status(204).end();
});

module.exports = router;
