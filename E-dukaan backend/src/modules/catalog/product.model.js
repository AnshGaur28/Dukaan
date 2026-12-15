const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    brand: { type: String, required: true, trim: true },
    color: { type: String, trim: true },
    // Whole rupees. "price" is the MRP and "discountedPrice" is what customers pay.
    price: { type: Number, required: true, min: 1 },
    discountedPrice: { type: Number, required: true, min: 1 },
    discountPercent: { type: Number, default: 0 },
    imageUrl: { type: String, required: true },
    images: [String],
    sizes: [{ _id: false, name: { type: String, required: true }, quantity: { type: Number, required: true, min: 0 } }],
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'categories', required: true },
    ratingAverage: { type: Number, default: 0 },
    numRatings: { type: Number, default: 0 },
    sold: { type: Number, default: 0 },
    archived: { type: Boolean, default: false },
  },
  { timestamps: true },
);

productSchema.pre('validate', function setDiscount() {
  if (this.discountedPrice > this.price) {
    this.invalidate('discountedPrice', 'The selling price cannot be higher than the MRP');
  }
  this.discountPercent = Math.round((1 - this.discountedPrice / this.price) * 100);
});

productSchema.index({ category: 1, discountedPrice: 1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ title: 'text', brand: 'text', color: 'text', description: 'text' }, { weights: { title: 10, brand: 5, color: 3, description: 1 } });

const Product = mongoose.model('products', productSchema);

// "Not true" instead of "false", because older products do not have the field.
const isVisible = { archived: { $ne: true } };

module.exports = { Product, isVisible };
