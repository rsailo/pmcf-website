require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  const password = await bcrypt.hash("Admin@123", 10);

  await User.insertMany([
    {
      name: "Super Admin 1",
      email: "super1@pmcf.org",
      password,
      role: "super_admin"
    },
    {
      name: "Super Admin 2",
      email: "super2@pmcf.org",
      password,
      role: "super_admin"
    }
  ]);

  console.log("Super admins created");
  process.exit();
})();
