require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const Member = require("../models/Member");

const csvPath = process.argv[2];

if (!csvPath) {
  console.error("Usage: node seed/importMembersCsv.js <path-to-csv>");
  process.exit(1);
}

function normalizeHeader(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

function parseCsvRows(text, delimiter = ",") {
  const rows = [];
  let row = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === delimiter && !inQuotes) {
      row.push(current.trim());
      current = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") {
        index += 1;
      }
      row.push(current.trim());
      current = "";
      if (row.some((cell) => cell !== "")) {
        rows.push(row);
      }
      row = [];
      continue;
    }

    current += char;
  }

  if (current.length || row.length) {
    row.push(current.trim());
    if (row.some((cell) => cell !== "")) {
      rows.push(row);
    }
  }

  return rows;
}

const headerMap = {
  name: "name",
  fullname: "name",
  hmingpumfullname: "name",
  email: "email",
  emailaddress: "email",
  phone: "phone",
  phonenumber: "phone",
  mobilenumber: "phone",
  phonenumbermobile: "phone",
  puneaddress: "puneAddress",
  puneaddresscurrentaddress: "puneAddress",
  mizoramaddress: "mizoramAddress",
  permanentaddress: "mizoramAddress",
  reason: "reason",
  awmchhan: "reason",
  purpose: "reason",
  otherreason: "otherReason",
  puneaiawmchhan: "reason",
  puneailoawmchhanpurposeofcomingtopune: "reason",
  puneailoawmchhanpurposeofcomingtopunezirlaistudieshnaemploymentothers: "reason",
  tunastatus: "tunaStatus",
  dateofbirth: "dateOfBirth",
  dob: "dateOfBirth",
  birthdate: "dateOfBirth",
  piannidob: "dateOfBirth",
  parentname: "parentName",
  parentsname: "parentName",
  parentcontact: "parentContact",
  parentscontactnumber: "parentContact",
  nupahmingparentsname: "parentName",
  nupaphonenumberparentscontactnumber: "parentContact",
  emergencycontactname: "emergencyContactName",
  emergencycontacthmingname: "emergencyContactName",
  emergencycontactnumber: "emergencyContactNumber",
  emergencycontactphonenumber: "emergencyContactNumber",
  emergencyphone: "emergencyContactNumber",
  emergencycontactnamenumber: "emergencyContactNumber",
  emergencycontactnamenumbercombined: "emergencyCombined",
  emergencycontactnamenumbernamenumber: "emergencyCombined",
  punesincedate: "puneSinceDate",
  sincewhenhaveyoubeeninpune: "puneSinceDate",
  puneaiawmannasincewhenhaveyoubeeninpune: "puneSinceDate",
  puneaiawmannasincewhenhaveyoubeenpuneddmmyyyy: "puneSinceDate",
  pmcfprogramroles: "pmcfProgramRoles",
  pmcfroles: "pmcfProgramRoles",
  pmcfprogramroleother: "pmcfProgramRoleOther",
  skills: "pmcfProgramRoles",
  pmcfprogramaichanvochantheihturselectitemsyoucanperform: "pmcfProgramRoles",
  pmcfprogramaichanvochantheihtturselectitemsyoucanperform: "pmcfProgramRoles",
  pmcfprogramaichanvochantheihtrselectitemsyoucanperform: "pmcfProgramRoles",
  pmcfprogramaichanvochantheihtrselectitemsyoucanperformothers: "pmcfProgramRoles",
  password: "password",
  status: "status",
};

const KNOWN_PMFC_PROGRAM_ROLES = new Set([
  "Ṭantu (Bible Reading & Prayer)",
  "Receptionist/Ushering",
  "Zai Hruai (Worship Lead)",
  "Zai (Singing)",
  "Hla Hril",
  "Guitarist",
  "Bassist",
  "Keyboardist",
  "Drummer",
  "Khuangpu"
]);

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

function parseEmergencyContact(value) {
  const raw = String(value || "").trim();
  if (!raw) return {};

  const match = raw.match(/(\+?\d[\d\s()/.-]{5,}\d)/);
  if (!match) {
    return { emergencyContactName: undefined, emergencyContactNumber: raw };
  }

  const emergencyContactNumber = match[1].replace(/\s+/g, " ").trim();
  const emergencyContactName = raw
    .replace(match[1], " ")
    .replace(/[@()\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim() || undefined;

  return { emergencyContactName, emergencyContactNumber };
}

function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "").slice(-10);
}

function normalizeName(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeReason(value) {
  const raw = String(value || "").trim();
  if (!raw) return "Hna";

  const normalized = raw.toLowerCase();
  if (["zirlai", "zirlai (studies)"].includes(normalized)) return "Zirlai";
  if (["hna", "hna (employment)", "hnathawk", "hnathawk (employment)"].includes(normalized)) return "Hna";
  if (["chhungkua", "chhungkua (family)"].includes(normalized)) return "Chhungkua";

  return raw.split(",")[0].trim() || raw;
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

function buildReasonFromRecord(record) {
  const reasonValue = String(record.reason || "").trim();
  const otherReasonValue = String(record.otherReason || "").trim();
  if (!reasonValue) return otherReasonValue;
  if (reasonValue.toLowerCase() === "others") return otherReasonValue || reasonValue;
  return reasonValue;
}

function normalizeProgramRoles(value) {
  return String(value || "")
    .split(/\||,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function splitProgramRoles(roles) {
  const standardRoles = [];
  const otherRoles = [];

  roles.forEach((role) => {
    const trimmedRole = String(role || "").trim();
    if (!trimmedRole || trimmedRole.toLowerCase() === "others") return;
    if (KNOWN_PMFC_PROGRAM_ROLES.has(trimmedRole)) {
      standardRoles.push(trimmedRole);
    } else {
      otherRoles.push(trimmedRole);
    }
  });

  return {
    standardRoles: [...new Set(standardRoles)],
    otherRoles: [...new Set(otherRoles)]
  };
}

function buildProgramRolesFromRecord(record) {
  const roles = normalizeProgramRoles(record.pmcfProgramRoles);
  const otherRole = String(record.pmcfProgramRoleOther || "").trim();
  if (otherRole) {
    roles.push(otherRole);
  }
  const { standardRoles, otherRoles } = splitProgramRoles(roles);
  return [...standardRoles, ...otherRoles];
}

async function main() {
  const absoluteCsvPath = path.resolve(csvPath);
  const raw = fs.readFileSync(absoluteCsvPath, "utf8").replace(/^\uFEFF/, "");
  const commaRows = parseCsvRows(raw, ",");
  const delimiter = commaRows[0] && commaRows[0].length === 1 && String(commaRows[0][0] || "").includes(";") ? ";" : ",";
  const rows = delimiter === ";" ? parseCsvRows(raw, ";") : commaRows;
  const headers = rows.shift() || [];
  const mappedHeaders = headers.map((header) => headerMap[normalizeHeader(header)] || null);
  const timestampSeed = Date.now();

  await mongoose.connect(process.env.MONGO_URI);

  const existingMembers = await Member.find().select("name phone email").lean();
  const existingKeys = new Set(existingMembers.map((member) => `${normalizeName(member.name)}|${normalizePhone(member.phone)}`));
  const existingEmails = new Set(existingMembers.map((member) => String(member.email || "").trim().toLowerCase()).filter(Boolean));

  let created = 0;
  let skipped = 0;
  const failures = [];

  for (const [index, values] of rows.entries()) {
    const record = {};
    mappedHeaders.forEach((key, headerIndex) => {
      if (!key) return;
      record[key] = String(values[headerIndex] || "").trim();
    });

    if (!Object.values(record).some(Boolean)) {
      continue;
    }

    const normalizedPhone = normalizePhone(record.phone);
    const key = `${normalizeName(record.name)}|${normalizedPhone}`;
    if (!record.name || !normalizedPhone || existingKeys.has(key)) {
      skipped += 1;
      continue;
    }

    let email = String(record.email || "").trim().toLowerCase();
    if (!email || existingEmails.has(email)) {
      email = `imported-${timestampSeed}-${index + 1}@pmcf.local`;
      while (existingEmails.has(email)) {
        email = `imported-${timestampSeed}-${index + 1}-${Math.floor(Math.random() * 1000)}@pmcf.local`;
      }
    }

    const emergencyCombined = parseEmergencyContact(record.emergencyCombined);
    const roles = buildProgramRolesFromRecord(record);
    const password = String(record.password || "").trim() || "pmcf@123";
    const finalRoles = roles.length ? roles : ["Not specified"];
    const finalReason = buildReasonFromRecord(record);

    if (!finalReason) {
      failures.push(`Row ${index + 2}: missing awmChhan/reason for ${record.name || "unknown member"}`);
      continue;
    }

    try {
      const member = new Member({
        name: String(record.name || "").trim(),
        email,
        phone: normalizedPhone,
        puneAddress: String(record.puneAddress || "").trim(),
        mizoramAddress: String(record.mizoramAddress || "").trim(),
        awmChhan: normalizeReason(finalReason),
        tunaStatus: normalizeTunaStatus(record.tunaStatus),
        password: await bcrypt.hash(password, 10),
        dateOfBirth: parseFlexibleDate(record.dateOfBirth),
        parentName: String(record.parentName || "").trim() || undefined,
        parentContact: String(record.parentContact || "").trim() || undefined,
        emergencyContactName: String(record.emergencyContactName || "").trim() || emergencyCombined.emergencyContactName,
        emergencyContactNumber: String(record.emergencyContactNumber || "").trim() || emergencyCombined.emergencyContactNumber,
        puneSinceDate: parseFlexibleDate(record.puneSinceDate),
        pmcfProgramRoles: finalRoles,
        status: String(record.status || "").trim().toLowerCase() === "inactive" ? "inactive" : "active",
      });

      await member.save();
      existingKeys.add(key);
      existingEmails.add(email);
      created += 1;
    } catch (error) {
      failures.push(`Row ${index + 2}: ${error.message}`);
    }
  }

  console.log(JSON.stringify({
    created,
    skipped,
    failures,
  }, null, 2));

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore disconnect errors on failure path
  }
  process.exit(1);
});