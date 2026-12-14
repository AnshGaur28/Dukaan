// Fills the shop with the sample products: npm run seed
// Safe to run again, products that are already there are skipped.
const path = require('path');
const { pathToFileURL } = require('url');
const mongoose = require('mongoose');
const { connectDb } = require('../src/config/db');
const { Product } = require('../src/modules/catalog/product.model');
const { createCategoryPath } = require('../src/modules/catalog/catalog.service');

const DATA_DIR = path.join(__dirname, '../../E-Dukaan frontend/src/customer/assets');

const seed = async () => {
  await connectDb();
  const load = (file) => import(pathToFileURL(path.join(DATA_DIR, file)));
  const { mens_kurta } = await load('mensKurta.js');
  const { womens_dress } = await load('womensdress.js');
  const kurtas = await createCategoryPath({ department: 'Men', group: 'Clothing', name: 'mens_kurta', label: "Men's Kurtas" });
  const dresses = await createCategoryPath({ department: 'Women', group: 'Clothing', name: 'women_dress', label: "Women's Dresses" });

  let added = 0;
  for (const [category, items] of [[kurtas, mens_kurta], [dresses, womens_dress]]) {
    for (const { title, description, brand, color, price, discountedPrice, imageUrl, size } of items) {
      if (await Product.exists({ title, imageUrl })) continue;
      await Product.create({ title, description, brand, color, price, discountedPrice, imageUrl, sizes: size, category });
      added += 1;
    }
  }
  console.log(`Added ${added} products`);
};

seed()
  .catch((error) => {
    console.error('Could not add the products:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
