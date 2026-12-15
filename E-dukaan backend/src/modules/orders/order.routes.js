const { Router } = require('express');
const { z } = require('zod');
const ApiError = require('../../lib/apiError');
const { authenticate } = require('../../middleware/auth');
const { validate, idParams, objectId, pagination } = require('../../lib/validate');
const paymentService = require('../payments/payment.service');
const orderService = require('./order.service');

const router = Router();

const checkout = z.object({
  addressId: objectId,
  paymentMethod: z.enum(['online', 'cod'], 'Choose how you want to pay'),
  checkoutId: z.uuid(),
  expectedTotal: z.number().int().min(1),
});

router.use(authenticate);

router.post('/', validate({ body: checkout }), async (req, res) => {
  res.status(201).json(await orderService.createOrder(req.user, req.valid.body));
});

router.get('/', validate({ query: pagination }), async (req, res) => {
  res.json(await orderService.listOrders(req.user._id, req.valid.query));
});

router.get('/:id', validate({ params: idParams }), async (req, res) => {
  res.json(await orderService.getOrder({ _id: req.valid.params.id, user: req.user._id }));
});

router.post('/:id/cancel', validate({ params: idParams }), async (req, res) => {
  const filter = { _id: req.valid.params.id, user: req.user._id };
  const order = await orderService.cancelOrder(filter, 'Cancelled by the customer');
  if (!order) {
    await orderService.getOrder(filter);
    throw ApiError.conflict('This order can no longer be cancelled');
  }
  res.json(await paymentService.settleCancelled(order));
});

// Returns the address of the payment page.
router.post('/:id/pay', validate({ params: idParams }), async (req, res) => {
  res.json(await paymentService.startPayment(req.user, req.valid.params.id));
});

// Called when the customer comes back from the payment page.
router.post('/:id/pay/check', validate({ params: idParams }), async (req, res) => {
  const order = await orderService.getOrder({ _id: req.valid.params.id, user: req.user._id });
  res.json(await paymentService.checkPayment(order));
});

module.exports = router;
