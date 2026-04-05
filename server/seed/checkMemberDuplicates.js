require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });

const mongoose = require("mongoose");
const Member = require("../models/Member");

function normalizeName(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "").slice(-10);
}

async function main() {
  await mongoose.connect(process.env.MONGO_URI);

  const members = await Member.find().select("name phone").lean();
  const seen = new Map();
  let duplicateRows = 0;

  members.forEach((member) => {
    const key = `${normalizeName(member.name)}|${normalizePhone(member.phone)}`;
    if (!normalizeName(member.name) || !normalizePhone(member.phone)) {
      return;
    }
    if (seen.has(key)) {
      duplicateRows += 1;
      seen.set(key, seen.get(key) + 1);
      return;
    }
    seen.set(key, 1);
  });

  const duplicateGroups = [...seen.values()].filter((count) => count > 1).length;
  console.log(JSON.stringify({ total: members.length, duplicateGroups, duplicateRows }, null, 2));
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
