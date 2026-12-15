const ApiError = require('../../lib/apiError');
const { paginate } = require('../../lib/validate');
const { Product } = require('../catalog/product.model');
const { Order } = require('../orders/order.model');
const Review = require('./review.model');

const updateProductRating = async (productId) => {
  const [result] = await Review.aggregate([
    { $match: { product: productId } },
    { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Product.updateOne(
    { _id: productId },
    { $set: { ratingAverage: Math.round((result?.average ?? 0) * 10) / 10, numRatings: result?.count ?? 0 } },
  );
};

const listReviews = async (productId, { page, limit }) => {
  const [reviews, ratings] = await Promise.all([
    paginate(Review, { product: productId }, { page, limit, sort: { createdAt: -1 }, populate: { path: 'user', select: 'firstName avatarUrl' } }),
    Review.aggregate([
      { $match: { product: (await Product.findById(productId).select('_id'))?._id } },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]),
  ]);
  return { ...reviews, ratings: Object.fromEntries(ratings.map(({ _id, count }) => [_id, count])) };
};

const hasReceived = (userId, productId) =>
  Order.exists({ user: userId, status: 'DELIVERED', 'items.product': productId });

const getOwnReview = async (userId, productId) => {
  const [review, canReview] = await Promise.all([
    Review.findOne({ user: userId, product: productId }).lean(),
    hasReceived(userId, productId),
  ]);
  return { review, canReview: Boolean(canReview) };
};

/** Creates or replaces the user's review. Only people who received the product can write one. */
const saveReview = async (userId, productId, { rating, review }) => {
  if (!(await hasReceived(userId, productId))) {
    throw ApiError.forbidden('You can review this product once it has been delivered to you');
  }
  const saved = await Review.findOneAndUpdate(
    { user: userId, product: productId },
    { $set: { rating, review } },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );
  await updateProductRating(saved.product);
  return saved;
};

module.exports = { listReviews, getOwnReview, saveReview };
