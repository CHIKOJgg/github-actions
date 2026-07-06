const mongoose = require('mongoose');

const paymentHistorySchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  payments: [{
    orderId: String,
    plan: String,
    amount: Number,
    currency: String,
    date: { type: Date, default: Date.now },
  }],
}, { timestamps: true });

module.exports = mongoose.model('PaymentHistory', paymentHistorySchema);
