const { Router } = require('express');
const { z } = require('zod');
const { validate, idParams, pagination } = require('../../lib/validate');
const catalogService = require('./catalog.service');

const router = Router();

const list = z
  .string()
  .max(300)
  .transform((value) => value.split(',').map((item) => item.trim()).filter(Boolean))
  .optional()
  .catch(undefined);
const amount = z.coerce.number().min(0).optional().catch(undefined);
const scope = z.object({
  category: z.string().max(60).optional().catch(undefined),
  search: z.string().trim().max(100).optional().catch(undefined),
});

const productQuery = pagination.extend({
  ...scope.shape,
  limit: z.coerce.number().int().min(1).max(60).catch(24),
  colors: list,
  sizes: list,
  minPrice: amount,
  maxPrice: amount,
  minDiscount: amount,
  inStock: z.literal('true').transform(() => true).optional().catch(undefined),
  sort: z.string().max(20).optional().catch(undefined),
});

// Public and the same for everybody, so browsers and CloudFront may keep it briefly.
const cacheFor = (seconds) => (req, res, next) => {
  res.set('Cache-Control', `public, max-age=${seconds}`);
  next();
};

router.get('/categories', cacheFor(60), async (req, res) => res.json(await catalogService.listCategories()));

router.get('/products', validate({ query: productQuery }), cacheFor(15), async (req, res) => {
  res.json(await catalogService.listProducts(req.valid.query));
});

router.get('/products/facets', validate({ query: scope }), cacheFor(60), async (req, res) => {
  res.json(await catalogService.listFacets(req.valid.query));
});

router.get('/products/:id', validate({ params: idParams }), async (req, res) => {
  res.json(await catalogService.getProduct(req.valid.params.id));
});

router.get('/products/:id/similar', validate({ params: idParams }), cacheFor(60), async (req, res) => {
  res.json(await catalogService.listSimilar(req.valid.params.id));
});

module.exports = router;
