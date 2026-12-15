// Fills the shop with the sample products: npm run seed
// Safe to run again, products that are already there are skipped. With
// --if-empty it only fills a shop that has no products at all.
const mongoose = require('mongoose');
const { connectDb } = require('../src/config/db');
const { Product } = require('../src/modules/catalog/product.model');
const { createCategoryPath } = require('../src/modules/catalog/catalog.service');
const sampleData = require('./data/products.json');

const seed = async () => {
  await connectDb();
  if (process.argv.includes('--if-empty') && (await Product.exists({}))) return console.log('The shop already has products');
  let added = 0;
  for (const { category, products } of sampleData) {
    const { _id } = await createCategoryPath(category);
    for (const product of products) {
      if (await Product.exists({ title: product.title, imageUrl: product.imageUrl })) continue;
      await Product.create({ ...product, category: _id });
      added += 1;
    }
  }
  return console.log(`Added ${added} products`);
};

seed()
  .catch((error) => {
    console.error('Could not add the products:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
