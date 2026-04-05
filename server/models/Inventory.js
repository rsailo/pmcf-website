const mongoose = require("mongoose");

const inventorySchema = new mongoose.Schema({
  item: { type: String, required: true },
  brand: { type: String },
  qty: { type: Number, default: 0 },
  category: { type: String, default: "Other" },
  location: { type: String },
  status: { type: String, default: "NR" },
}, { timestamps: true });

module.exports = mongoose.model("Inventory", inventorySchema);
