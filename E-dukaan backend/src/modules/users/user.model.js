const mongoose = require('mongoose');

const identitySchema = new mongoose.Schema(
  {
    provider: { type: String, enum: ['google', 'x'], required: true },
    providerId: { type: String, required: true },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, trim: true, default: '' },
    // X does not always share an email, so it can be missing.
    email: { type: String, trim: true, lowercase: true },
    emailVerified: { type: Boolean, default: false },
    // A bcrypt hash. Missing for people who only sign in with Google or X.
    password: { type: String, select: false },
    identities: [identitySchema],
    avatarUrl: String,
    Role: { type: String, enum: ['Customer', 'Admin'], default: 'Customer' },
    disabled: { type: Boolean, default: false },
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'products' }],
  },
  { timestamps: true },
);

userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });
userSchema.index(
  { 'identities.provider': 1, 'identities.providerId': 1 },
  { unique: true, partialFilterExpression: { 'identities.providerId': { $type: 'string' } } },
);
userSchema.index({ createdAt: -1 });

userSchema.methods.toProfile = function toProfile() {
  return {
    id: this._id,
    firstName: this.firstName,
    lastName: this.lastName,
    email: this.email,
    emailVerified: this.emailVerified,
    avatarUrl: this.avatarUrl,
    role: this.Role.toLowerCase(),
    providers: this.identities.map((identity) => identity.provider),
    wishlist: this.wishlist,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('user', userSchema);
