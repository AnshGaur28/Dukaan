const ApiError = require('../../lib/apiError');
const { Product, isVisible } = require('../catalog/product.model');
const Cart = require('./cart.model');

const MAX_PER_ITEM = 10;
const MAX_ITEMS = 50;

const getStock = (product, size) => product.sizes.find((item) => item.name === size)?.quantity ?? 0;
const isSameItem = (a, b) => String(a.product) === String(b.product) && a.size === b.size;

/** The cart with current prices and stock. Prices are never stored in the cart. */
const getCart = async (userId, session = null) => {
  const cart = await Cart.findById(userId).session(session).lean();
  const items = cart?.items ?? [];
  const products = await Product.find({ _id: { $in: items.map((item) => item.product) }, ...isVisible })
    .session(session)
    .lean();
  const byId = new Map(products.map((product) => [String(product._id), product]));

  const lines = items
    .filter((item) => byId.has(String(item.product)))
    .map((item) => {
      const product = byId.get(String(item.product));
      const stock = getStock(product, item.size);
      return {
        product: {
          _id: product._id,
          title: product.title,
          brand: product.brand,
          color: product.color,
          imageUrl: product.imageUrl,
          price: product.price,
          discountedPrice: product.discountedPrice,
        },
        size: item.size,
        quantity: item.quantity,
        maxQuantity: Math.min(stock, MAX_PER_ITEM),
        available: stock >= item.quantity,
        total: product.discountedPrice * item.quantity,
      };
    });

  const sum = (getValue) => lines.reduce((total, line) => total + getValue(line), 0);
  const subtotal = sum((line) => line.product.price * line.quantity);
  const total = sum((line) => line.total);
  return { items: lines, count: sum((line) => line.quantity), subtotal, discount: subtotal - total, total };
};

const checkQuantity = async ({ product: productId, size, quantity }) => {
  const product = await Product.findOne({ _id: productId, ...isVisible }).lean();
  if (!product) throw ApiError.notFound('Product');
  if (!product.sizes.some((item) => item.name === size)) throw ApiError.badRequest('Please choose a size');
  const stock = getStock(product, size);
  if (stock === 0) throw ApiError.conflict(`Size ${size} is sold out`);
  if (quantity > stock) throw ApiError.conflict(`Only ${stock} left in size ${size}`);
  if (quantity > MAX_PER_ITEM) throw ApiError.badRequest(`You can order up to ${MAX_PER_ITEM} of each item`);
};

const saveItems = async (cart) => {
  try {
    await cart.save();
  } catch (error) {
    if (error.name === 'VersionError' || error.code === 11000) {
      throw ApiError.conflict('Your cart changed in another tab, please try again');
    }
    throw error;
  }
};

const changeItem = async (userId, item, getQuantity) => {
  const cart = (await Cart.findById(userId)) || new Cart({ _id: userId, items: [] });
  const existing = cart.items.find((candidate) => isSameItem(candidate, item));
  const quantity = getQuantity(existing?.quantity ?? 0);
  await checkQuantity({ ...item, quantity });
  if (existing) {
    existing.quantity = quantity;
  } else {
    if (cart.items.length >= MAX_ITEMS) throw ApiError.badRequest('Your cart is full');
    cart.items.push({ ...item, quantity });
  }
  await saveItems(cart);
  return getCart(userId);
};

const addItem = (userId, { product, size, quantity }) => changeItem(userId, { product, size }, (current) => current + quantity);
const setItem = (userId, { product, size, quantity }) => changeItem(userId, { product, size }, () => quantity);

const removeItem = async (userId, { product, size }) => {
  await Cart.updateOne({ _id: userId }, { $pull: { items: { product, size } } });
  return getCart(userId);
};

/** Adds what a visitor collected before logging in. Items that are sold out are left out. */
const mergeItems = async (userId, items) => {
  for (const item of items) {
    try {
      await changeItem(userId, { product: item.product, size: item.size }, (current) => Math.max(current, item.quantity));
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
    }
  }
  return getCart(userId);
};

const clearCart = (userId, session) => Cart.deleteOne({ _id: userId }).session(session);

module.exports = { getCart, addItem, setItem, removeItem, mergeItems, clearCart };
