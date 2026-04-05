const mongoose = require("mongoose");

const HruaituteArchiveSchema = new mongoose.Schema(
  {
    sourceUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
      sparse: true,
    },
    term: {
      type: String,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },
    designation: {
      type: String,
      default: "",
      trim: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    hruaituteGroup: {
      type: String,
      default: "",
      trim: true,
    },
    hruaitutePosition: {
      type: String,
      default: "middle",
      trim: true,
    },
    photo: {
      url: String,
      public_id: String,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("HruaituteArchive", HruaituteArchiveSchema);