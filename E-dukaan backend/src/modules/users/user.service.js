const bcrypt = require('bcrypt');
const ApiError = require('../../lib/apiError');
const User = require('./user.model');
const Address = require('./address.model');
const { Product, isVisible } = require('../catalog/product.model');
const sessionService = require('../auth/session.service');
const verificationService = require('../auth/verification.service');

const MAX_ADDRESSES = 10;

const updateProfile = async (user, { firstName, lastName, email }) => {
  if (firstName !== undefined) user.firstName = firstName;
  if (lastName !== undefined) user.lastName = lastName;

  // Changing a known email would let a stolen session take over the account,
  // so an email can only be added when there is none yet.
  if (email && email !== user.email) {
    if (user.email) throw ApiError.badRequest('Your email cannot be changed here');
    if (await User.exists({ email })) throw ApiError.conflict('This email belongs to another account');
    user.email = email;
    user.emailVerified = false;
    await user.save();
    await verificationService.sendVerificationEmail(user);
    return user;
  }
  return user.save();
};

const hasPassword = async (userId) => Boolean((await User.findById(userId).select('password')).password);

const changePassword = async (user, sessionId, { currentPassword, newPassword }) => {
  const { password } = await User.findById(user._id).select('+password');
  if (password && !(await bcrypt.compare(currentPassword || '', password))) {
    throw ApiError.badRequest('Your current password is not correct');
  }
  user.password = await bcrypt.hash(newPassword, 10);
  await user.save();
  await sessionService.endOtherSessions(user._id, sessionId);
};

const listAddresses = (userId) => Address.find({ user: userId }).sort({ _id: -1 }).lean();

const addAddress = async (userId, fields) => {
  if ((await Address.countDocuments({ user: userId })) >= MAX_ADDRESSES) {
    throw ApiError.badRequest(`You can save up to ${MAX_ADDRESSES} addresses`);
  }
  return Address.create({ ...fields, user: userId });
};

const updateAddress = async (userId, addressId, fields) => {
  const address = await Address.findOneAndUpdate({ _id: addressId, user: userId }, { $set: fields }, { returnDocument: 'after' });
  if (!address) throw ApiError.notFound('Address');
  return address;
};

const removeAddress = async (userId, addressId) => {
  const { deletedCount } = await Address.deleteOne({ _id: addressId, user: userId });
  if (!deletedCount) throw ApiError.notFound('Address');
};

const listWishlist = (user) => Product.find({ _id: { $in: user.wishlist }, ...isVisible }).lean();

const setWishlisted = async (user, productId, wishlisted) => {
  if (wishlisted && !(await Product.exists({ _id: productId, ...isVisible }))) {
    throw ApiError.notFound('Product');
  }
  const change = wishlisted ? { $addToSet: { wishlist: productId } } : { $pull: { wishlist: productId } };
  return User.findByIdAndUpdate(user._id, change, { returnDocument: 'after' });
};

module.exports = {
  updateProfile,
  hasPassword,
  changePassword,
  listAddresses,
  addAddress,
  updateAddress,
  removeAddress,
  listWishlist,
  setWishlisted,
};
