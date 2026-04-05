const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const Member = require("../models/Member");
const { normalizeRoleName } = require("../utils/role-utils");

const router = express.Router();

function parseFlexibleDate(value) {
  const rawValue = String(value || "").trim();
  if (!rawValue) return undefined;

  const directDate = new Date(rawValue);
  if (!Number.isNaN(directDate.getTime())) {
    return directDate;
  }

  const monthMap = {
    jan: 0,
    january: 0,
    feb: 1,
    february: 1,
    mar: 2,
    march: 2,
    apr: 3,
    april: 3,
    may: 4,
    jun: 5,
    june: 5,
    jul: 6,
    july: 6,
    aug: 7,
    august: 7,
    sep: 8,
    sept: 8,
    september: 8,
    oct: 9,
    october: 9,
    nov: 10,
    november: 10,
    dec: 11,
    december: 11,
  };

  const normalized = rawValue
    .replace(/(\d)(st|nd|rd|th)\b/gi, "$1")
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const numericMatch = normalized.match(/^(\d{1,4})[\/.-](\d{1,2})[\/.-](\d{1,4})$/);
  if (numericMatch) {
    let first = Number.parseInt(numericMatch[1], 10);
    let second = Number.parseInt(numericMatch[2], 10);
    let third = Number.parseInt(numericMatch[3], 10);

    if (numericMatch[1].length === 4) {
      return new Date(first, second - 1, third);
    }

    if (numericMatch[3].length === 2) {
      third += third >= 70 ? 1900 : 2000;
    }

    if (first > 12) {
      return new Date(third, second - 1, first);
    }

    if (second > 12) {
      return new Date(third, first - 1, second);
    }

    return new Date(third, first - 1, second);
  }

  const monthYearMatch = normalized.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (monthYearMatch) {
    const monthIndex = monthMap[monthYearMatch[1].toLowerCase()];
    const year = Number.parseInt(monthYearMatch[2], 10);
    if (monthIndex !== undefined && !Number.isNaN(year)) {
      return new Date(year, monthIndex, 1);
    }
  }

  const dayMonthYearMatch = normalized.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (dayMonthYearMatch) {
    const day = Number.parseInt(dayMonthYearMatch[1], 10);
    const monthIndex = monthMap[dayMonthYearMatch[2].toLowerCase()];
    const year = Number.parseInt(dayMonthYearMatch[3], 10);
    if (monthIndex !== undefined && !Number.isNaN(day) && !Number.isNaN(year)) {
      return new Date(year, monthIndex, day);
    }
  }

  return undefined;
}

function buildPhoneLookupVariants(value) {
  const rawValue = String(value || "").trim();
  const digits = rawValue.replace(/\D/g, "");
  const variants = new Set();

  if (rawValue) variants.add(rawValue);
  if (digits) variants.add(digits);

  if (digits.length >= 10) {
    const localDigits = digits.slice(-10);
    variants.add(localDigits);
    variants.add(`91${localDigits}`);
    variants.add(`+91${localDigits}`);
    variants.add(`+91 ${localDigits}`);
  }

  return Array.from(variants);
}

function normalizeAwmChhan(value) {
  const raw = String(value || "").trim();
  const normalized = raw.toLowerCase();

  if (["zirlai", "zirlai (studies)"].includes(normalized)) return "Zirlai";
  if (["hna", "hna (employment)", "hnathawk", "hnathawk (employment)"].includes(normalized)) return "Hna";
  if (["chhungkua", "chhungkua (family)"].includes(normalized)) return "Chhungkua";

  return raw;
}

function normalizeTunaStatus(value) {
  const normalized = String(value || "Awm mek(Present)")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");

  if (normalized === "awmtawhloleftpune" || normalized === "awmtawhlo") {
    return "Awm tawh lo(Left Pune)";
  }

  return "Awm mek(Present)";
}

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
      parentContact,
      emergencyContactName,
      emergencyContactNumber,
      puneSinceDate,
      pmcfProgramRoles
    } = req.body;

    const normalizedReason = normalizeAwmChhan(reason);
    const normalizedProgramRoles = Array.isArray(pmcfProgramRoles)
      ? [...new Set(pmcfProgramRoles.map((item) => String(item || "").trim()).filter(Boolean))]
      : [];
    const finalProgramRoles = normalizedProgramRoles.length ? normalizedProgramRoles : ["Not specified"];

    if (!name || !phone || !email || !puneAddress || !mizoramAddress || !normalizedReason || !password) {
      return res.status(400).json({ msg: "Missing required registration fields" });
    }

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
      awmChhan: normalizedReason,
      tunaStatus: normalizeTunaStatus(tunaStatus),
      password: hashedPassword,
      dateOfBirth: parseFlexibleDate(dateOfBirth),
      parentName: parentName || undefined,
      parentContact: parentContact || undefined,
      emergencyContactName: emergencyContactName || undefined,
      emergencyContactNumber: emergencyContactNumber || undefined,
      puneSinceDate: parseFlexibleDate(puneSinceDate),
      pmcfProgramRoles: finalProgramRoles,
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
    const identifier = String(req.body.identifier || req.body.phone || req.body.email || "").trim();
    const { password } = req.body;
    const phoneVariants = identifier.includes("@") ? [] : buildPhoneLookupVariants(identifier);

    if (!identifier || !password) {
      return res.status(400).json({ msg: "Email or phone number and password are required" });
    }

    const lookupQuery = {
      $or: [{ phone: { $in: phoneVariants } }, { email: identifier }],
    };

    // Try both collections because the same phone/email can exist for a member
    // and a role-based dashboard user.
    const [memberAccount, userAccount] = await Promise.all([
      Member.findOne(lookupQuery),
      User.findOne(lookupQuery),
    ]);

    if (!memberAccount && !userAccount) {
      return res.status(400).json({ msg: "Invalid credentials" });
    }

    const [memberPasswordOk, userPasswordOk] = await Promise.all([
      memberAccount?.password ? bcrypt.compare(password, memberAccount.password) : Promise.resolve(false),
      userAccount?.password ? bcrypt.compare(password, userAccount.password) : Promise.resolve(false),
    ]);

    let account = null;
    let role = "member";

    if (userPasswordOk) {
      account = userAccount;
      role = userAccount.role || "admin";
    } else if (memberPasswordOk) {
      account = memberAccount;
      role = "member";
    }

    if (!account) {
      return res.status(400).json({ msg: "Invalid credentials" });
    }

    // 4️⃣ Generate token (include name)
    role = normalizeRoleName(role);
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
