const ApiError = require('../../lib/apiError');
const env = require('../../config/env');
const logger = require('../../config/logger');
const { hmacSha256, safeEqual } = require('../../lib/crypto');
const { Order } = require('../orders/order.model');
const orderService = require('../orders/order.service');
const razorpay = require('./razorpay');


const startPayment = async (user, orderId) => {
  const order = await orderService.getOrder({ _id: orderId, user: user._id });
  if (order.status !== 'PENDING_PAYMENT') throw ApiError.conflict('This order is not waiting for a payment');
  if (order.expiresAt <= new Date()) throw ApiError.conflict('The time to pay for this order is over');
  // One link per order, so an order cannot be paid twice.
  if (order.payment.linkUrl) return { url: order.payment.linkUrl };

  const link = await razorpay.createPaymentLink({
    amount: order.total * 100, // paise
    currency: 'INR',
    description: `E-dukaan order ${order.orderNumber}`,
    // Razorpay accepts a reference only once, which also guards against a second link.
    reference_id: order.orderNumber,
    customer: {
      name: `${order.shippingAddress.firstname} ${order.shippingAddress.lastname}`,
      contact: `+91${order.shippingAddress.phone_no}`,
      ...(user.email && { email: user.email }),
    },
    notify: { sms: false, email: false },
    // Razorpay wants at least 15 minutes. A payment after the order expired is refunded.
    expire_by: Math.floor(Math.max(order.expiresAt.getTime(), Date.now() + 16 * 60 * 1000) / 1000),
    notes: { orderId: String(order._id) },
    callback_url: `${env.PUBLIC_URL}/orders/${order._id}/payment`,
    callback_method: 'get',
  });
  order.payment.linkId = link.id;
  order.payment.linkUrl = link.short_url;
  await order.save();
  return { url: link.short_url };
};

const refund = async (order) => {
  const { paymentId } = order.payment;
  // An earlier try may have worked although its answer got lost.
  const payment = await razorpay.getPayment(paymentId);
  const refundId = payment.status === 'refunded' ? order.payment.refundId : (await razorpay.refundPayment(paymentId)).id;
  return Order.findOneAndUpdate(
    { _id: order._id, 'payment.status': 'REFUND_PENDING' },
    { $set: { 'payment.status': 'REFUNDED', 'payment.refundId': refundId } },
    { returnDocument: 'after' },
  );
};

/** Refunds a cancelled order that was paid, or closes its payment page if it was not. */
const settleCancelled = async (order) => {
  try {
    if (order.payment.status === 'REFUND_PENDING') return (await refund(order)) ?? order;
    if (order.payment.linkId && order.payment.status === 'PENDING') {
      try {
        await razorpay.cancelPaymentLink(order.payment.linkId);
      } catch {
        // Most likely it was paid at the very last moment.
        return await checkPayment(order);
      }
    }
  } catch (error) {
    // Refunds stay REFUND_PENDING and are tried again by runPaymentJobs.
    logger.error({ err: error, orderId: order._id }, 'Could not settle a cancelled order');
  }
  return order;
};

/** Safe to call many times for the same payment: only the first call changes the order. */
const applyPaidLink = async (orderId, link) => {
  const payment = link.payments?.find((item) => item.status === 'captured') ?? link.payments?.[0];
  const paid = { 'payment.paymentId': payment?.payment_id };

  const placed = await Order.findOneAndUpdate(
    { _id: orderId, status: 'PENDING_PAYMENT' },
    { $set: { ...paid, status: 'PLACED', 'payment.status': 'PAID' }, $unset: { expiresAt: 1 }, $push: { history: { status: 'PLACED' } } },
    { returnDocument: 'after' },
  );
  if (placed) {
    await orderService.notifyStatus(placed);
    return placed;
  }

  // The money arrived after the order was cancelled, so it goes back.
  const late = await Order.findOneAndUpdate(
    { _id: orderId, status: 'CANCELLED', 'payment.status': 'PENDING' },
    { $set: { ...paid, 'payment.status': 'REFUND_PENDING' } },
    { returnDocument: 'after' },
  );
  return late ? settleCancelled(late) : Order.findById(orderId);
};

/** Asks Razorpay for the real status. What the browser says is never trusted. */
const checkPayment = async (order) => {
  if (order.payment.method !== 'online' || order.payment.status !== 'PENDING' || !order.payment.linkId) return order;
  const link = await razorpay.getPaymentLink(order.payment.linkId);
  return link.status === 'paid' ? applyPaidLink(order._id, link) : order;
};

const handleWebhook = async (rawBody, signature) => {
  if (!env.RAZORPAY_WEBHOOK_SECRET) throw ApiError.notFound();
  if (!Buffer.isBuffer(rawBody) || !safeEqual(hmacSha256(env.RAZORPAY_WEBHOOK_SECRET, rawBody), signature || '')) {
    throw ApiError.badRequest('The signature is not valid');
  }
  const { event, payload } = JSON.parse(rawBody);
  if (event !== 'payment_link.paid') return;
  const order = await Order.findOne({ 'payment.linkId': payload.payment_link.entity.id });
  if (order) await checkPayment(order);
  else logger.warn({ linkId: payload.payment_link.entity.id }, 'Payment for an unknown order');
};

/** Cancels unpaid orders whose time is over and tries failed refunds again. */
const runPaymentJobs = async () => {
  const result = { expired: 0, refunded: 0, failed: 0 };

  const unpaid = await Order.find({ status: 'PENDING_PAYMENT', expiresAt: { $lte: new Date() } }).limit(200);
  for (const order of unpaid) {
    try {
      const { status } = await checkPayment(order);
      if (status !== 'PENDING_PAYMENT') continue;
      const cancelled = await orderService.cancelOrder({ _id: order._id, status: 'PENDING_PAYMENT' }, 'Not paid in time');
      if (!cancelled) continue;
      await settleCancelled(cancelled);
      result.expired += 1;
    } catch (error) {
      result.failed += 1;
      logger.error({ err: error, orderId: order._id }, 'Could not expire an order');
    }
  }

  const refunds = await Order.find({ 'payment.status': 'REFUND_PENDING' }).limit(200);
  for (const order of refunds) {
    const { payment } = await settleCancelled(order);
    if (payment.status === 'REFUNDED') result.refunded += 1;
    else result.failed += 1;
  }
  return result;
};

module.exports = { startPayment, checkPayment, settleCancelled, handleWebhook, runPaymentJobs };
