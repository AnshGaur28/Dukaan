const mongoose = require('mongoose');

// The _id is the user's id, so a user can never have two carts.
const cartSchema = new mongoose.Schema(
  {
    _id: mongoose.Schema.Types.ObjectId,
    items: [
      {
        _id: false,
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'products', required: true },
        size: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
      },
    ],
  },
  { timestamps: true, collection: 'shop_carts', optimisticConcurrency: true },
);

module.exports = mongoose.model('shopCart', cartSchema);
