// models/FundingHistory.js
const mongoose = require('mongoose');

const fundingHistorySchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true }, // exchange:contract
    records: [
      {
        timestamp: { type: Date, default: Date.now },
        funding: { type: Number, required: true },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('FundingHistory', fundingHistorySchema);
