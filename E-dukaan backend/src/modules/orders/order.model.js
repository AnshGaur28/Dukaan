const mongoose = require('mongoose');

const STATUSES = ['PENDING_PAYMENT', 'PLACED', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
const PAYMENT_STATUSES = ['PENDING', 'PAID', 'REFUND_PENDING', 'REFUNDED'];

// Items and address are copies, so later changes to a product or address do not
// change what was ordered.
const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    // Made by the browser for each checkout, so a double click makes one order.
    checkoutId: { type: String, required: true },
    items: [
      {
        _id: false,
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'products', required: true },
        title: String,
        brand: String,
        color: String,
        imageUrl: String,
        size: String,
        quantity: Number,
        price: Number,
        discountedPrice: Number,
      },
    ],
    shippingAddress: {
      firstname: String,
      lastname: String,
      address: String,
      city: String,
      state: String,
      postalcode: String,
      phone_no: String,
    },
    subtotal: { type: Number, required: true },
    discount: { type: Number, required: true },
    total: { type: Number, required: true },
    status: { type: String, enum: STATUSES, required: true },
    history: [{ _id: false, status: String, at: { type: Date, default: Date.now }, note: String }],
    payment: {
      method: { type: String, enum: ['online', 'cod'], required: true },
      status: { type: String, enum: PAYMENT_STATUSES, default: 'PENDING' },
      linkId: String,
      linkUrl: String,
      paymentId: String,
      refundId: String,
    },
    tracking: { carrier: String, number: String },
    // Unpaid online orders are cancelled after this moment.
    expiresAt: Date,
  },
  { timestamps: true, collection: 'shop_orders' },
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ user: 1, checkoutId: 1 }, { unique: true });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ expiresAt: 1 }, { partialFilterExpression: { status: 'PENDING_PAYMENT' } });
orderSchema.index({ 'payment.linkId': 1 }, { sparse: true });

module.exports = { Order: mongoose.model('shopOrder', orderSchema), STATUSES };
