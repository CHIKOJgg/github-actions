const mongoose = require('mongoose');

const invoiceSchema = new mongoose.Schema({
  orderId: { type: String, required: true, unique: true },
  invoiceId: String,
  hash: String,
  botInvoiceUrl: String,
  miniAppInvoiceUrl: String,
  webAppInvoiceUrl: String,
  status: String,
}, { timestamps: true });

module.exports = mongoose.model('Invoice', invoiceSchema);
