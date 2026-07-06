const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  planId: { type: String, required: true },
  userId: { type: String, required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USDT' },
  status: { type: String, default: 'pending', enum: ['pending', 'paid', 'failed'] },
  invoiceId: String,
  transactionId: String,
}, { timestamps: true });

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ invoiceId: 1 });

module.exports = mongoose.model('Order', orderSchema);
