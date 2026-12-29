const { Router } = require('express');
const multer = require('multer');
const { z } = require('zod');
const ApiError = require('../../lib/apiError');
const { authenticate, requireAdmin } = require('../../middleware/auth');
const { validate, idParams, pagination } = require('../../lib/validate');
const orderService = require('../orders/order.service');
const { STATUSES } = require('../orders/order.model');
const paymentService = require('../payments/payment.service');
const { saveImage } = require('../uploads/storage');
const adminService = require('./admin.service');

const router = Router();
// Vercel accepts requests of up to 4.5 MB.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 } });

const search = z.string().trim().max(100).optional().catch(undefined);
const text = (label, max) => z.string(`${label} is required`).trim().min(1, `${label} is required`).max(max);
const rupees = (label) => z.number(`${label} is required`).int(`${label} must be in whole rupees`).min(1).max(1_000_000);
const image = z.string().max(500).regex(/^(https:\/\/|\/media\/|\/catalog\/)/, 'Use an uploaded image or an https address');

const productBody = z
  .object({
    title: text('Title', 200),
    description: text('Description', 3000),
    brand: text('Brand', 80),
    color: text('Colour', 40),
    price: rupees('MRP'),
    discountedPrice: rupees('Selling price'),
    imageUrl: image,
    images: z.array(image).max(8).default([]),
    sizes: z
      .array(z.object({ name: text('Size', 20), quantity: z.number().int().min(0).max(100_000) }))
      .min(1, 'Add at least one size')
      .max(20)
      .refine((sizes) => new Set(sizes.map((size) => size.name)).size === sizes.length, 'Each size can only be listed once'),
    category: z.object({
      department: text('Department', 40),
      group: text('Group', 40),
      name: text('Category', 60).regex(/^[a-z0-9_]+$/, 'Use small letters, numbers and _ for the category'),
      label: z.string().trim().max(60).optional(),
    }),
  })
  .refine((product) => product.discountedPrice <= product.price, {
    path: ['discountedPrice'],
    message: 'The selling price cannot be higher than the MRP',
  });

router.use(authenticate, requireAdmin);

router.get('/stats', validate({ query: z.object({ days: z.coerce.number().int().min(7).max(90).catch(30) }) }), async (req, res) => {
  res.json(await adminService.getStats(req.valid.query.days));
});

router.get(
  '/products',
  validate({ query: pagination.extend({ search, archived: z.literal('true').optional().catch(undefined), stock: z.literal('low').optional().catch(undefined) }) }),
  async (req, res) => res.json(await adminService.listProducts(req.valid.query)),
);

router.post('/products', validate({ body: productBody }), async (req, res) => {
  res.status(201).json(await adminService.saveProduct(req.user, null, req.valid.body));
});

router.get('/products/:id', validate({ params: idParams }), async (req, res) => {
  res.json(await adminService.getProduct(req.valid.params.id));
});

router.put('/products/:id', validate({ params: idParams, body: productBody }), async (req, res) => {
  res.json(await adminService.saveProduct(req.user, req.valid.params.id, req.valid.body));
});

router.put(
  '/products/:id/archived',
  validate({ params: idParams, body: z.object({ archived: z.boolean() }) }),
  async (req, res) => res.json(await adminService.setArchived(req.user, req.valid.params.id, req.valid.body.archived)),
);

router.post('/images', upload.single('image'), async (req, res) => {
  res.status(201).json({ url: await saveImage(req.file?.buffer) });
});

router.get(
  '/orders',
  validate({ query: pagination.extend({ search, status: z.enum(STATUSES).optional().catch(undefined) }) }),
  async (req, res) => res.json(await adminService.listOrders(req.valid.query)),
);

router.get('/orders/:id', validate({ params: idParams }), async (req, res) => {
  const order = await orderService.getOrder({ _id: req.valid.params.id });
  res.json(await order.populate('user', 'firstName lastName email'));
});

router.put(
  '/orders/:id/status',
  validate({
    params: idParams,
    body: z.object({
      status: z.enum(['CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
      tracking: z.object({ carrier: z.string().trim().max(60), number: z.string().trim().max(60) }).optional(),
    }),
  }),
  async (req, res) => {
    const { id } = req.valid.params;
    const { status, tracking } = req.valid.body;
    let order;
    if (status === 'CANCELLED') {
      order = await orderService.cancelOrder({ _id: id }, 'Cancelled by the shop');
      if (!order) {
        await orderService.getOrder({ _id: id });
        throw ApiError.conflict('This order can no longer be cancelled');
      }
      order = await paymentService.settleCancelled(order);
    } else {
      order = await orderService.advanceOrder(id, status, status === 'SHIPPED' ? tracking : undefined);
    }
    await adminService.log(req.user, 'order.status', id, { orderNumber: order.orderNumber, status });
    res.json(await order.populate('user', 'firstName lastName email'));
  },
);

router.get(
  '/users',
  validate({ query: pagination.extend({ search, role: z.enum(['Customer', 'Admin']).optional().catch(undefined) }) }),
  async (req, res) => res.json(await adminService.listUsers(req.valid.query)),
);

router.patch(
  '/users/:id',
  validate({ params: idParams, body: z.object({ Role: z.enum(['Customer', 'Admin']).optional(), disabled: z.boolean().optional() }) }),
  async (req, res) => {
    const user = await adminService.updateUser(req.user, req.valid.params.id, req.valid.body);
    res.json({ ...user.toProfile(), disabled: user.disabled });
  },
);

router.get('/audit', validate({ query: pagination }), async (req, res) => res.json(await adminService.listAudit(req.valid.query)));

module.exports = router;
