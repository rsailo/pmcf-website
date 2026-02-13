const express = require("express");
const bcrypt = require("bcryptjs");
const Member = require("../models/Member");

const router = express.Router();

/* ================= GET FULL MEMBER DATA ================= */
router.get("/profile", async (req, res) => {
  try {
    const { email } = req.query;

    const member = await Member.findOne({ email }).select("-password");
    if (!member) {
      return res.status(404).json({ msg: "Member not found" });
    }

    res.json(member);
  } catch (err) {
    res.status(500).json({ msg: "Server error" });
  }
});

/* ================= UPDATE PROFILE ================= */
router.put("/profile", async (req, res) => {
  try {
    const { email, ...updates } = req.body;

    const member = await Member.findOneAndUpdate(
      { email },
      updates,
      { new: true }
    ).select("-password");

    if (!member) {
      return res.status(404).json({ msg: "Member not found" });
    }

    res.json({ msg: "Profile updated successfully", member });
  } catch (err) {
    res.status(500).json({ msg: "Server error" });
  }
});

/* ================= CHANGE PASSWORD ================= */
router.put("/change-password", async (req, res) => {
  try {
    const { email, oldPassword, newPassword } = req.body;

    const member = await Member.findOne({ email });
    if (!member) return res.status(404).json({ msg: "Member not found" });

    const ok = await bcrypt.compare(oldPassword, member.password);
    if (!ok) return res.status(400).json({ msg: "Old password incorrect" });

    member.password = await bcrypt.hash(newPassword, 10);
    await member.save();

    res.json({ msg: "Password changed successfully" });
  } catch (err) {
    res.status(500).json({ msg: "Server error" });
  }
});

/* ================= DELETE ACCOUNT ================= */
router.delete("/delete", async (req, res) => {
  try {
    const { email } = req.query;

    console.log("DELETE REQUEST FOR:", email);

    if (!email) {
      return res.status(400).json({ msg: "Email required" });
    }

    const deleted = await Member.findOneAndDelete({ email });

    if (!deleted) {
      return res.status(404).json({ msg: "Member not found" });
    }

    res.json({ msg: "Account deleted permanently" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
});

/* ================= GET ALL MEMBERS ================= */
router.get("/all", async (req, res) => {
  try {
    const members = await Member.find().select("-password").sort({ createdAt: -1 });
    res.json(members);
  } catch (err) {
    res.status(500).json({ msg: "Server error" });
  }
});


module.exports = router;
