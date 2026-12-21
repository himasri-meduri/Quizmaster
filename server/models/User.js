const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String }, // missing for accounts that only use Google sign-in
    googleId: { type: String, index: true, sparse: true },
    resetTokenHash: { type: String, index: true, sparse: true },
    resetTokenExpires: Date,
    resetRequestedAt: Date,
    resetAttempts: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
