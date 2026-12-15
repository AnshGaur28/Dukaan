const mongoose = require('mongoose');

// One document per signed-in browser. Only hashes of refresh tokens are stored.
const sessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true, index: true },
    tokenHash: { type: String, required: true },
    previousTokenHash: String,
    rotatedAt: { type: Date, default: Date.now },
    userAgent: String,
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

// MongoDB deletes expired sessions by itself.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('sessions', sessionSchema);
