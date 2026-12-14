const { Router } = require('express');
const { z } = require('zod');
const { authenticate } = require('../../middleware/auth');
const { validate, idParams, pagination } = require('../../lib/validate');
const reviewService = require('./review.service');

const router = Router();

const body = z.object({
  rating: z.number('Choose a rating').int().min(1).max(5),
  review: z.string().trim().max(2000, 'Please keep your review under 2000 characters').default(''),
});

// Mounted at /products
router.get('/:id/reviews', validate({ params: idParams, query: pagination }), async (req, res) => {
  res.json(await reviewService.listReviews(req.valid.params.id, req.valid.query));
});

router.get('/:id/reviews/mine', authenticate, validate({ params: idParams }), async (req, res) => {
  res.json(await reviewService.getOwnReview(req.user._id, req.valid.params.id));
});

router.put('/:id/reviews/mine', authenticate, validate({ params: idParams, body }), async (req, res) => {
  res.json(await reviewService.saveReview(req.user._id, req.valid.params.id, req.valid.body));
});

module.exports = router;
