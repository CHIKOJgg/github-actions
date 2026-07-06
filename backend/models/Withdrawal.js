const mongoose = require('mongoose');

const withdrawalSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true },
  amount: Number,
  currency: String,
  address: String,
  network: String,
  status: { type: String, default: 'pending', enum: ['pending', 'completed', 'failed'] },
  transactionId: String,
}, { timestamps: true });

withdrawalSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Withdrawal', withdrawalSchema);
