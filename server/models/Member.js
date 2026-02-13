const mongoose = require("mongoose");

const MemberSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String, required: true, unique: true },

  puneAddress: { type: String, required: true },
  mizoramAddress: { type: String, required: true },
  awmChhan: { type: String, required: true },   // Zirlai / Hnathawk / text
  tunaStatus: { type: String, required: true }, // Awm mek / Awm tawh lo

  dateOfBirth: { type: Date },
  parentName: { type: String },
  parentContact: { type: String },

  password: { type: String, required: true },

  role: {
    type: String,
    default: "member"
  },

  status: {
    type: String,
    default: "active"   // ✅ ACTIVE IMMEDIATELY
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Member", MemberSchema);
