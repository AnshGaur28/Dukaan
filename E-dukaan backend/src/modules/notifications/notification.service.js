const env = require('../../config/env');
const logger = require('../../config/logger');
const { sendEmail } = require('../../queue/email');
const User = require('../users/user.model');
const Notification = require('./notification.model');

/**
 * Tells a user something in the app and optionally by email. It runs after the
 * real work is saved, so a problem here is logged and does not undo that work.
 */
const notify = async (userId, { title, body, link, email = false }) => {
  try {
    await Notification.create({ user: userId, title, body, link });
    if (email) {
      const user = await User.findById(userId);
      if (user?.email) {
        await sendEmail(user.email, 'orderUpdate', { name: user.firstName, title, body, url: env.PUBLIC_URL + link });
      }
    }
  } catch (error) {
    logger.error({ err: error, userId }, 'Could not notify a user');
  }
};

const notifyAdmins = async (message) => {
  try {
    const admins = await User.find({ Role: 'Admin', disabled: { $ne: true } }).select('_id').lean();
    await Notification.insertMany(admins.map((admin) => ({ user: admin._id, ...message })));
  } catch (error) {
    logger.error({ err: error }, 'Could not notify the admins');
  }
};

const list = async (userId) => {
  const [items, unread] = await Promise.all([
    Notification.find({ user: userId }).sort({ createdAt: -1 }).limit(30).lean(),
    Notification.countDocuments({ user: userId, readAt: null }),
  ]);
  return { items, unread };
};

const markAllRead = (userId) => Notification.updateMany({ user: userId, readAt: null }, { $set: { readAt: new Date() } });

module.exports = { notify, notifyAdmins, list, markAllRead };
