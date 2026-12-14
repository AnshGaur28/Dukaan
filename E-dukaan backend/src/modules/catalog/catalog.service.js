const ApiError = require('../../lib/apiError');
const { escapeRegex } = require('../../lib/validate');
const Category = require('./category.model');
const { Product, isVisible } = require('./product.model');

const SORTS = {
  relevance: { score: { $meta: 'textScore' }, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  popular: { sold: -1, ratingAverage: -1, _id: 1 },
  price_low: { discountedPrice: 1, _id: 1 },
  price_high: { discountedPrice: -1, _id: 1 },
  discount: { discountPercent: -1, _id: 1 },
};

const toLabel = ({ label, name }) => label || name.replace(/_/g, ' ').replace(/^./, (char) => char.toUpperCase());

const listCategories = async () => {
  const categories = await Category.aggregate([
    { $match: { level: 3 } },
    {
      $lookup: {
        from: 'products',
        localField: '_id',
        foreignField: 'category',
        pipeline: [{ $match: isVisible }, { $sort: { sold: -1, _id: 1 } }, { $project: { imageUrl: 1 } }],
        as: 'products',
      },
    },
    { $lookup: { from: 'categories', localField: 'parentCategory', foreignField: '_id', as: 'parent' } },
    { $lookup: { from: 'categories', localField: 'parent.parentCategory', foreignField: '_id', as: 'department' } },
    {
      $project: {
        name: 1,
        label: 1,
        group: { $first: '$parent.name' },
        department: { $first: '$department.name' },
        productCount: { $size: '$products' },
        imageUrl: { $first: '$products.imageUrl' },
      },
    },
    { $sort: { department: 1, name: 1 } },
  ]);
  return categories.map((category) => ({ ...category, label: toLabel(category) }));
};

const buildFilter = async ({ category, search, colors, sizes, minPrice, maxPrice, minDiscount, inStock }) => {
  const filter = { ...isVisible };
  if (category) {
    const found = await Category.findOne({ name: category, level: 3 });
    if (!found) return null;
    filter.category = found._id;
  }
  if (search) filter.$text = { $search: search };
  if (colors?.length) filter.color = { $in: colors.map((color) => new RegExp(`^${escapeRegex(color)}$`, 'i')) };
  if (sizes?.length) filter.sizes = { $elemMatch: { name: { $in: sizes }, quantity: { $gt: 0 } } };
  else if (inStock) filter.sizes = { $elemMatch: { quantity: { $gt: 0 } } };
  if (minPrice || maxPrice) filter.discountedPrice = { ...(minPrice && { $gte: minPrice }), ...(maxPrice && { $lte: maxPrice }) };
  if (minDiscount) filter.discountPercent = { $gte: minDiscount };
  return filter;
};

const listProducts = async (query) => {
  const { page, limit } = query;
  const filter = await buildFilter(query);
  if (!filter) return { items: [], total: 0, page, pages: 0 };

  const sort = SORTS[query.sort] && !(query.sort === 'relevance' && !query.search) ? query.sort : query.search ? 'relevance' : 'popular';
  const [items, total] = await Promise.all([
    Product.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit).populate('category', 'name label').lean(),
    Product.countDocuments(filter),
  ]);
  return { items, total, page, pages: Math.ceil(total / limit) };
};

/** The filter choices that exist in a category or search, so no choice leads to an empty page. */
const listFacets = async ({ category, search }) => {
  const filter = await buildFilter({ category, search });
  if (!filter) return { colors: [], sizes: [], minPrice: 0, maxPrice: 0 };
  const [{ colors, sizes, prices }] = await Product.aggregate([
    { $match: filter },
    {
      $facet: {
        colors: [
          { $match: { color: { $type: 'string' } } },
          { $group: { _id: { $toLower: '$color' }, count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $limit: 16 },
        ],
        sizes: [
          { $unwind: '$sizes' },
          { $match: { 'sizes.quantity': { $gt: 0 } } },
          { $group: { _id: '$sizes.name', count: { $sum: 1 } } },
        ],
        prices: [{ $group: { _id: null, min: { $min: '$discountedPrice' }, max: { $max: '$discountedPrice' } } }],
      },
    },
  ]);
  const toChoice = ({ _id, count }) => ({ value: _id, count });
  return {
    colors: colors.map(toChoice),
    sizes: sizes.map(toChoice),
    minPrice: prices[0]?.min || 0,
    maxPrice: prices[0]?.max || 0,
  };
};

const getProduct = async (id) => {
  const product = await Product.findOne({ _id: id, ...isVisible }).populate('category', 'name label').lean();
  if (!product) throw ApiError.notFound('Product');
  return product;
};

const listSimilar = async (id) => {
  const product = await getProduct(id);
  return Product.find({ _id: { $ne: product._id }, category: product.category?._id, ...isVisible })
    .sort({ sold: -1, _id: 1 })
    .limit(8)
    .lean();
};

const findOrCreateCategory = async (name, level, parentCategory, label) =>
  Category.findOneAndUpdate(
    { name, level, parentCategory },
    { $setOnInsert: { name, level, parentCategory, ...(label && { label }) } },
    { upsert: true, returnDocument: 'after' },
  );

const createCategoryPath = async ({ department, group, name, label }) => {
  const top = await findOrCreateCategory(department, 1);
  const middle = await findOrCreateCategory(group, 2, top._id);
  return findOrCreateCategory(name, 3, middle._id, label);
};

module.exports = { listCategories, listProducts, listFacets, getProduct, listSimilar, createCategoryPath };
