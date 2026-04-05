require("dotenv").config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  const password = await bcrypt.hash("Admin@123", 10);

  const existing = await User.findOne({
    $or: [{ phone: "7000000000" }, { email: "admin@pmcf.org" }],
  });
  if (!existing) {
    await User.create({
      name: "Admin",
      phone: "7000000000",
      password,
      role: "SuperAdmin"
    });
    console.log("Super admin created");
  } else {
    console.log("Super admin already exists");
  }
  process.exit();
})();
