// models/User.js
const mongoose = require('mongoose');
const crypto = require('crypto');

const userSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    subscription: { type: String, default: 'free' },
    trialUsed: { type: Boolean, default: false },
    trialScans: { type: Number, default: 1 },
    referralCode: {
      type: String,
      default: () => crypto.randomBytes(8).toString('hex'),
      unique: true,
    },
    referredBy: { type: String, default: null },
    referrals: [{ type: String }],
    // Добавьте другие поля из вашей текущей модели (баланс, etc.)
    balance: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
