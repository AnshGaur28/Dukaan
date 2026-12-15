const ApiError = require('../../lib/apiError');
const { paginate, escapeRegex } = require('../../lib/validate');
const User = require('../users/user.model');
const { Product, isVisible } = require('../catalog/product.model');
const { createCategoryPath } = require('../catalog/catalog.service');
const { Order } = require('../orders/order.model');
const { LOW_STOCK } = require('../orders/order.service');
const sessionService = require('../auth/session.service');
const Audit = require('./audit.model');

const TIMEZONE = 'Asia/Kolkata';
const DAY = 24 * 60 * 60 * 1000;
const isSale = { status: { $in: ['PLACED', 'CONFIRMED', 'SHIPPED', 'DELIVERED'] } };

const log = (admin, action, target, details) => Audit.create({ admin: admin._id, action, target, details });

const toDay = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(date);

const getTotals = async (from, to) => {
  const [totals] = await Order.aggregate([
    { $match: { ...isSale, createdAt: { $gte: from, $lt: to } } },
    { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
  ]);
  return { revenue: totals?.revenue ?? 0, orders: totals?.orders ?? 0 };
};

const getStats = async (days) => {
  const now = new Date();
  const from = new Date(now - days * DAY);
  const [current, previous, customers, byDay, byStatus, topProducts, lowStock, recentOrders] = await Promise.all([
    getTotals(from, now),
    getTotals(new Date(from - days * DAY), from),
    User.countDocuments({ Role: 'Customer', createdAt: { $gte: from } }),
    Order.aggregate([
      { $match: { ...isSale, createdAt: { $gte: from } } },
      {
        $group: {
          _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: TIMEZONE } },
          revenue: { $sum: '$total' },
          orders: { $sum: 1 },
        },
      },
    ]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { ...isSale, createdAt: { $gte: from } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          title: { $first: '$items.title' },
          imageUrl: { $first: '$items.imageUrl' },
          quantity: { $sum: '$items.quantity' },
          revenue: { $sum: { $multiply: ['$items.discountedPrice', '$items.quantity'] } },
        },
      },
      { $sort: { revenue: -1, _id: 1 } },
      { $limit: 5 },
    ]),
    Product.find({ ...isVisible, 'sizes.quantity': { $lte: LOW_STOCK } }).select('title imageUrl sizes').limit(6).lean(),
    Order.find().sort({ createdAt: -1 }).limit(6).populate('user', 'firstName lastName').lean(),
  ]);

  const dayTotals = new Map(byDay.map((day) => [day._id, day]));
  const series = Array.from({ length: days }, (_, index) => {
    const date = toDay(new Date(now - (days - 1 - index) * DAY));
    return { date, revenue: dayTotals.get(date)?.revenue ?? 0, orders: dayTotals.get(date)?.orders ?? 0 };
  });

  return {
    current: { ...current, customers },
    previous,
    series,
    byStatus: Object.fromEntries(byStatus.map(({ _id, count }) => [_id, count])),
    topProducts,
    lowStock,
    recentOrders,
  };
};

const listProducts = ({ search, archived, stock, ...paging }) => {
  const filter = { archived: archived ? true : { $ne: true } };
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: pattern }, { brand: pattern }];
  }
  if (stock === 'low') filter['sizes.quantity'] = { $lte: LOW_STOCK };
  return paginate(Product, filter, { ...paging, sort: { createdAt: -1, _id: 1 }, populate: { path: 'category', select: 'name label' } });
};

const getProduct = async (id) => {
  const product = await Product.findById(id).populate({
    path: 'category',
    populate: { path: 'parentCategory', populate: { path: 'parentCategory' } },
  });
  if (!product) throw ApiError.notFound('Product');
  return product;
};

const saveProduct = async (admin, id, { category, ...fields }) => {
  const product = id ? await Product.findById(id) : new Product();
  if (!product) throw ApiError.notFound('Product');
  if (category) product.category = await createCategoryPath(category);
  product.set(fields);
  await product.save();
  await log(admin, id ? 'product.update' : 'product.create', String(product._id), { title: product.title });
  return product;
};

const setArchived = async (admin, id, archived) => {
  const product = await Product.findByIdAndUpdate(id, { $set: { archived } }, { returnDocument: 'after' });
  if (!product) throw ApiError.notFound('Product');
  await log(admin, archived ? 'product.archive' : 'product.restore', id, { title: product.title });
  return product;
};

const listOrders = async ({ search, status, ...paging }) => {
  const filter = {};
  if (status) filter.status = status;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    const users = await User.find({ $or: [{ email: pattern }, { firstName: pattern }, { lastName: pattern }] }).select('_id').limit(200).lean();
    filter.$or = [{ orderNumber: pattern }, { user: { $in: users.map((user) => user._id) } }];
  }
  return paginate(Order, filter, { ...paging, sort: { createdAt: -1 }, populate: { path: 'user', select: 'firstName lastName email' } });
};

const listUsers = ({ search, role, ...paging }) => {
  const filter = {};
  if (role) filter.Role = role;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ email: pattern }, { firstName: pattern }, { lastName: pattern }];
  }
  return paginate(User, filter, { ...paging, sort: { createdAt: -1 }, select: 'firstName lastName email avatarUrl Role disabled createdAt' });
};

const updateUser = async (admin, id, changes) => {
  // Otherwise the last admin could lock everybody out.
  if (String(admin._id) === id) throw ApiError.badRequest('You cannot change your own access');
  const user = await User.findByIdAndUpdate(id, { $set: changes }, { returnDocument: 'after' });
  if (!user) throw ApiError.notFound('User');
  if (user.disabled) await sessionService.endAllSessions(user._id);
  await log(admin, 'user.update', id, changes);
  return user;
};

const listAudit = (paging) =>
  paginate(Audit, {}, { ...paging, sort: { createdAt: -1 }, populate: { path: 'admin', select: 'firstName lastName' } });

module.exports = { log, getStats, listProducts, getProduct, saveProduct, setArchived, listOrders, listUsers, updateUser, listAudit };
