const mongoose = require('mongoose');

// Three levels, for example Men > Clothing > mens_kurta. Products sit in the third.
const categorySchema = new mongoose.Schema({
  name: { type: String, required: true },
  label: String,
  parentCategory: { type: mongoose.Schema.Types.ObjectId, ref: 'categories' },
  level: { type: Number, required: true },
});

categorySchema.index({ name: 1, level: 1, parentCategory: 1 });

module.exports = mongoose.model('categories', categorySchema);
