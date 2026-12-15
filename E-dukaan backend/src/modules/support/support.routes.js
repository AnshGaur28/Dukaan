const { Router } = require('express');
const env = require('../../config/env');
const ApiError = require('../../lib/apiError');
const { authenticate } = require('../../middleware/auth');
const supportService = require('./support.service');

const router = Router();

router.get('/identity', authenticate, async (req, res) => {
  if (!env.chatEnabled) throw ApiError.notFound('Chat');
  res.json({ identity: await supportService.signIdentity(req.user) });
});

module.exports = router;
