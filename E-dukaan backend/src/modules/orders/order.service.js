const { randomInt } = require('crypto');
const mongoose = require('mongoose');
const ApiError = require('../../lib/apiError');
const env = require('../../config/env');
const { paginate } = require('../../lib/validate');
const { Product, isVisible } = require('../catalog/product.model');
const Address = require('../users/address.model');
const cartService = require('../cart/cart.service');
const { notify, notifyAdmins } = require('../notifications/notification.service');
const { Order } = require('./order.model');

const PAYMENT_MINUTES = 30;
const LOW_STOCK = 5;
const CANCELLABLE = ['PENDING_PAYMENT', 'PLACED', 'CONFIRMED'];
// What an admin may do next. Cancelling goes through cancelOrder.
const NEXT_STATUS = { PLACED: 'CONFIRMED', CONFIRMED: 'SHIPPED', SHIPPED: 'DELIVERED' };

const MESSAGES = {
  PLACED: ['Order placed', 'We have received your order and will confirm it soon.'],
  CONFIRMED: ['Order confirmed', 'Your order is confirmed and is being packed.'],
  SHIPPED: ['Order shipped', 'Your order is on its way.'],
  DELIVERED: ['Order delivered', 'Your order was delivered. We would love to read your review.'],
  CANCELLED: ['Order cancelled', 'Your order was cancelled.'],
};

// No 0, O, 1 or I, because people read these out on the phone.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const createOrderNumber = () => `EDK-${Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

const notifyStatus = async (order) => {
  const [title, text] = MESSAGES[order.status];
  const refund = order.status === 'CANCELLED' && order.payment.status.startsWith('REFUND') ? ' Your payment will be refunded.' : '';
  await notify(order.user, {
    title: `${title}: ${order.orderNumber}`,
    body: text + refund,
    link: `/orders/${order._id}`,
    email: true,
  });
  if (order.status === 'PLACED') {
    await notifyAdmins({
      title: `New order ${order.orderNumber}`,
      body: `${order.items.length} item(s), ₹${order.total.toLocaleString('en-IN')}`,
      link: `/admin/orders/${order._id}`,
    });
  }
};

const takeStock = async (items, session) => {
  for (const { product, size, quantity } of items) {
    // The stock check and the change are one step, so two customers can never
    // buy the same last item.
    const updated = await Product.findOneAndUpdate(
      { _id: product._id, ...isVisible, sizes: { $elemMatch: { name: size, quantity: { $gte: quantity } } } },
      { $inc: { 'sizes.$.quantity': -quantity, sold: quantity } },
      { session },
    );
    if (!updated) throw ApiError.conflict(`"${product.title}" in size ${size} is no longer available in this quantity`);
  }
};

const returnStock = async (items, session) => {
  for (const { product, size, quantity } of items) {
    await Product.updateOne(
      { _id: product, 'sizes.name': size },
      { $inc: { 'sizes.$.quantity': quantity, sold: -quantity } },
      { session },
    );
  }
};

/** Takes the stock, creates the order and empties the cart, or does none of it. */
const createOrder = async (user, { addressId, paymentMethod, checkoutId, expectedTotal }) => {
  if (paymentMethod === 'online' && !env.paymentsEnabled) {
    throw ApiError.badRequest('Online payment is not available right now');
  }
  const repeated = await Order.findOne({ user: user._id, checkoutId });
  if (repeated) return repeated;

  const address = await Address.findOne({ _id: addressId, user: user._id }).lean();
  if (!address) throw ApiError.notFound('Address');

  const isOnline = paymentMethod === 'online';
  const status = isOnline ? 'PENDING_PAYMENT' : 'PLACED';
  let order;
  try {
    order = await mongoose.connection.transaction(async (session) => {
      const cart = await cartService.getCart(user._id, session);
      if (cart.items.length === 0) throw ApiError.badRequest('Your cart is empty');
      if (cart.total !== expectedTotal) {
        throw ApiError.conflict('Prices in your cart have changed. Please check the new total.');
      }
      await takeStock(cart.items, session);
      const [created] = await Order.create(
        [
          {
            orderNumber: createOrderNumber(),
            user: user._id,
            checkoutId,
            items: cart.items.map(({ product, size, quantity }) => ({ ...product, product: product._id, size, quantity })),
            shippingAddress: address,
            subtotal: cart.subtotal,
            discount: cart.discount,
            total: cart.total,
            status,
            history: [{ status }],
            payment: { method: paymentMethod },
            ...(isOnline && { expiresAt: new Date(Date.now() + PAYMENT_MINUTES * 60 * 1000) }),
          },
        ],
        { session },
      );
      await cartService.clearCart(user._id, session);
      return created;
    });
  } catch (error) {
    // The same checkout may have been sent twice at the same moment. The other
    // request then has the order and has already emptied the cart.
    const winner = await Order.findOne({ user: user._id, checkoutId });
    if (winner) return winner;
    throw error;
  }

  if (!isOnline) await notifyStatus(order);
  await warnAboutLowStock(order);
  return order;
};

const warnAboutLowStock = async (order) => {
  const products = await Product.find({ _id: { $in: order.items.map((item) => item.product) } }).lean();
  for (const item of order.items) {
    const product = products.find(({ _id }) => _id.equals(item.product));
    const left = product?.sizes.find((size) => size.name === item.size)?.quantity;
    // Only when this order crossed the line, not on every order after it.
    if (left <= LOW_STOCK && left + item.quantity > LOW_STOCK) {
      await notifyAdmins({
        title: 'Low stock',
        body: `${product.title} (${item.size}): ${left} left`,
        link: `/admin/products/${product._id}`,
      });
    }
  }
};

const listOrders = (userId, { page, limit }) =>
  paginate(Order, { user: userId }, { page, limit, sort: { createdAt: -1 } });

const getOrder = async (filter) => {
  const order = await Order.findOne(filter);
  if (!order) throw ApiError.notFound('Order');
  return order;
};

/** Cancels an order and puts its items back in stock. Returns null when it was not cancellable. */
const cancelOrder = async (filter, note) => {
  const order = await mongoose.connection.transaction(async (session) => {
    const cancelled = await Order.findOneAndUpdate(
      { ...filter, status: filter.status ?? { $in: CANCELLABLE } },
      [
        {
          $set: {
            status: 'CANCELLED',
            history: { $concatArrays: ['$history', [{ status: 'CANCELLED', at: '$$NOW', note: { $literal: note } }]] },
            'payment.status': { $cond: [{ $eq: ['$payment.status', 'PAID'] }, 'REFUND_PENDING', '$payment.status'] },
          },
        },
      ],
      { session, returnDocument: 'after', updatePipeline: true },
    );
    if (cancelled) await returnStock(cancelled.items, session);
    return cancelled;
  });
  if (order) await notifyStatus(order);
  return order;
};

const advanceOrder = async (orderId, status, tracking) => {
  const previous = Object.keys(NEXT_STATUS).find((key) => NEXT_STATUS[key] === status);
  const isPaidOnDelivery = status === 'DELIVERED';
  const order = await Order.findOneAndUpdate(
    { _id: orderId, status: previous },
    {
      $set: {
        status,
        ...(tracking && { tracking }),
        ...(isPaidOnDelivery && { 'payment.status': 'PAID' }),
      },
      $push: { history: { status } },
    },
    { returnDocument: 'after' },
  );
  if (!order) {
    await getOrder({ _id: orderId });
    throw ApiError.conflict('This order can no longer move to that status');
  }
  await notifyStatus(order);
  return order;
};

module.exports = { createOrder, listOrders, getOrder, cancelOrder, advanceOrder, notifyStatus, NEXT_STATUS, LOW_STOCK };
