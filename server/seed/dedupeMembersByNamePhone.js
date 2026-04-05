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

	const members = await Member.find()
		.select("name phone createdAt")
		.sort({ createdAt: 1, _id: 1 })
		.lean();

	const seen = new Map();
	const duplicateIds = [];

	members.forEach((member) => {
		const key = `${normalizeName(member.name)}|${normalizePhone(member.phone)}`;
		if (!normalizeName(member.name) || !normalizePhone(member.phone)) {
			return;
		}

		if (!seen.has(key)) {
			seen.set(key, member._id);
			return;
		}

		duplicateIds.push(member._id);
	});

	const before = members.length;
	let deleted = 0;
	if (duplicateIds.length) {
		const result = await Member.deleteMany({ _id: { $in: duplicateIds } });
		deleted = result.deletedCount || 0;
	}
	const after = await Member.countDocuments();

	console.log(JSON.stringify({ before, deleted, after }, null, 2));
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
