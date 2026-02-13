const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,

  role: {
    type: String,
    enum: ["SuperAdmin", "User"],
    default: "User"
  },

  designation: String,
  phone: String,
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
