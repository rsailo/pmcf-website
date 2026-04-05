const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, trim: true, sparse: true },
  password: String,

  role: {
    type: String,
    enum: ["SuperAdmin", "User"],
    default: "User"
  },

  designation: String,
  hruaituteGroup: String,
  excludeFromHruaituteArchive: {
    type: Boolean,
    default: false
  },
  phone: { type: String, unique: true, sparse: true, trim: true },
  permissions: {
    type: [String],
    default: []
  },
  term: {
    type: String
  },
  photo: {
    url: String,
    public_id: String
  }
});

module.exports = mongoose.model("User", userSchema);
