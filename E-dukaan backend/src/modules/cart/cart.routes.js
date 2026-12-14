const { Router } = require('express');
const { z } = require('zod');
const { authenticate } = require('../../middleware/auth');
const { validate, objectId } = require('../../lib/validate');
const cartService = require('./cart.service');

const router = Router();

const itemKey = z.object({ product: objectId, size: z.string('Please choose a size').min(1, 'Please choose a size').max(20) });
const item = itemKey.extend({ quantity: z.number().int().min(1).max(100) });

router.use(authenticate);

router.get('/', async (req, res) => res.json(await cartService.getCart(req.user._id)));

router.post('/items', validate({ body: item }), async (req, res) => {
  res.json(await cartService.addItem(req.user._id, req.valid.body));
});

router.put('/items', validate({ body: item }), async (req, res) => {
  res.json(await cartService.setItem(req.user._id, req.valid.body));
});

router.delete('/items', validate({ query: itemKey }), async (req, res) => {
  res.json(await cartService.removeItem(req.user._id, req.valid.query));
});

router.post('/merge', validate({ body: z.object({ items: z.array(item).max(50) }) }), async (req, res) => {
  res.json(await cartService.mergeItems(req.user._id, req.valid.body.items));
});

module.exports = router;
