const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const Member = require("../models/Member");

const router = express.Router();

/* ================= REGISTER MEMBER ================= */
router.post("/register", async (req, res) => {
  try {
    const {
      name,
      phone,
      email,
      puneAddress,
      mizoramAddress,
      reason,
      tunaStatus,
      password,
      dateOfBirth,
      parentName,
      parentContact
    } = req.body;

    const exists = await Member.findOne({ email });
    if (exists) {
      return res.status(400).json({ msg: "Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await Member.create({
      name,
      phone,
      email,
      puneAddress,
      mizoramAddress,
      awmChhan: reason,
      tunaStatus,
      password: hashedPassword,
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
      parentName: parentName || undefined,
      parentContact: parentContact || undefined,
      status: "active"
    });

    res.json({ msg: "Registration successful. You can login now." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
});

/* ================= LOGIN (MEMBER + ADMIN) ================= */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1️⃣ Try MEMBER login first
    let account = await Member.findOne({ email });
    let role = "member";

    // 2️⃣ If not member, try ADMIN
    if (!account) {
      account = await User.findOne({ email });
      if (!account) {
        return res.status(400).json({ msg: "Invalid credentials" });
      }
      role = account.role; // admin / super_admin
    }

    // 3️⃣ Compare password
    const ok = await bcrypt.compare(password, account.password);
    if (!ok) {
      return res.status(400).json({ msg: "Invalid credentials" });
    }

    // 4️⃣ Generate token (include name)
    const token = jwt.sign(
      { id: account._id, role, name: account.name },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    const permissions = Array.isArray(account.permissions) ? [...account.permissions] : [];
    if (role && role.toLowerCase().includes("admin")) {
      if (!permissions.includes("Admin Dashboard")) {
        permissions.push("Admin Dashboard");
      }
    }

    res.json({
      token,
      id: account._id,
      role,
      name: account.name,
      email: account.email,
      designation: account.designation || null,
      term: account.term || null,
      phone: account.phone || null,
      permissions,
      photo: account.photo?.url || null
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
});

module.exports = router;
