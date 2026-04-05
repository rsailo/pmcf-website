const mongoose = require("mongoose");

const MemberSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String, required: true, unique: true },

  puneAddress: { type: String, required: true },
  mizoramAddress: { type: String, required: true },
  awmChhan: { type: String, required: true },   // Zirlai / Hna / Chhungkua / text
  tunaStatus: { type: String, required: true, default: "Awm mek(Present)" }, // Awm mek(Present) / Awm tawh lo(Left Pune)

  dateOfBirth: { type: Date },
  parentName: { type: String },
  parentContact: { type: String },
  emergencyContactName: { type: String },
  emergencyContactNumber: { type: String },
  puneSinceDate: { type: Date },
  pmcfProgramRoles: {
    type: [String],
    default: []
  },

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
