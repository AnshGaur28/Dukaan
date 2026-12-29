const { z } = require('zod');
const ApiError = require('../../lib/apiError');
const env = require('../../config/env');
const logger = require('../../config/logger');
const { objectId } = require('../../lib/validate');
const catalogService = require('../catalog/catalog.service');
const orderService = require('../orders/order.service');

const MAX_PRODUCTS = 6;
const MAX_ORDERS = 5;

const orderNumber = z.string().trim().toUpperCase().regex(/^EDK-[2-9A-HJ-NP-Z]{8}$/, 'An order number looks like EDK-7K2M9QXA');
const READS = { readOnlyHint: true, openWorldHint: false };

const productView = (product) => ({
  id: String(product._id),
  title: product.title,
  brand: product.brand,
  color: product.color,
  category: product.category?.label,
  price: product.discountedPrice,
  mrp: product.price,
  sizesInStock: product.sizes.filter((size) => size.quantity > 0).map((size) => size.name),
  rating: product.numRatings ? { average: product.ratingAverage, count: product.numRatings } : null,
  link: `${env.PUBLIC_URL}/products/${product._id}`,
});

// Address, phone number and payment details stay in the shop.
const orderView = (order) => ({
  orderNumber: order.orderNumber,
  status: order.status,
  placedAt: order.createdAt,
  history: order.history.map(({ status, at }) => ({ status, at })),
  items: order.items.map(({ title, size, quantity }) => ({ title, size, quantity })),
  total: order.total,
  payment: { method: order.payment.method, status: order.payment.status },
  tracking: order.tracking?.number ? { carrier: order.tracking.carrier, number: order.tracking.number } : null,
  link: `${env.PUBLIC_URL}/orders/${order._id}`,
});

const needsLogin = (user) => {
  if (!user) throw ApiError.unauthorized('The shopper has to log in to the shop first');
};

/** What the assistant may do here. Prices are whole rupees. */
const tools = {
  search_products: {
    title: 'Search products',
    description: 'Finds products in the shop, with prices in rupees and the sizes in stock.',
    annotations: READS,
    inputSchema: {
      search: z.string().trim().min(1).max(100).optional().describe('Words such as "yellow dress"'),
      colors: z.array(z.string().max(30)).max(5).optional(),
      sizes: z.array(z.string().max(10)).max(5).optional(),
      maxPrice: z.number().min(1).optional(),
      sort: z.enum(['popular', 'newest', 'price_low', 'price_high', 'discount']).optional(),
    },
    run: async (input) => {
      const { items, total } = await catalogService.listProducts({ ...input, inStock: true, page: 1, limit: MAX_PRODUCTS });
      return { total, products: items.map(productView) };
    },
  },

  get_product: {
    title: 'Look at a product',
    description: 'Details of one product from search_products.',
    annotations: READS,
    inputSchema: { id: objectId },
    run: async ({ id }) => {
      const product = await catalogService.getProduct(id);
      return { ...productView(product), description: product.description.slice(0, 1000) };
    },
  },

  list_my_orders: {
    title: 'List my orders',
    description: 'The newest orders of the shopper in this chat.',
    annotations: READS,
    inputSchema: {},
    run: async (input, { user }) => {
      needsLogin(user);
      const { items, total } = await orderService.listOrders(user._id, { page: 1, limit: MAX_ORDERS });
      return { total, orders: items.map(orderView) };
    },
  },

  get_my_order: {
    title: 'Look at one of my orders',
    description: 'Status, tracking and items of one order of the shopper in this chat.',
    annotations: READS,
    inputSchema: { orderNumber },
    run: async (input, { user }) => {
      needsLogin(user);
      return orderView(await orderService.getOrder({ orderNumber: input.orderNumber, user: user._id }));
    },
  },

  cancel_order: {
    title: 'Cancel an order',
    description:
      'Cancels an order that is paid on delivery and has not been shipped. The shopper has to confirm it in the chat first. For orders that are paid online, hand over to a person.',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: { orderNumber },
    run: async (input, { user, confirmed }) => {
      needsLogin(user);
      const filter = { orderNumber: input.orderNumber, user: user._id };
      const order = await orderService.getOrder(filter);
      // Cancelling a paid order sends money back, which a person decides.
      if (order.payment.method !== 'cod') throw ApiError.forbidden('A person has to cancel orders that are paid online');
      if (confirmed?.tool !== 'cancel_order' || confirmed.order !== input.orderNumber) {
        throw ApiError.forbidden('The shopper has not confirmed this yet');
      }
      const cancelled = await orderService.cancelOrder({ ...filter, 'payment.method': 'cod' }, 'Cancelled by the customer in the chat');
      if (!cancelled) throw ApiError.conflict('This order can no longer be cancelled');
      logger.info({ userId: user.id, orderNumber: input.orderNumber }, 'Assistant cancelled an order');
      return orderView(cancelled);
    },
  },
};

module.exports = { tools };
