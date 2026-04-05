const fs = require("fs");

const csvPath = process.argv[2];

if (!csvPath) {
	console.error("Usage: node analyzeMembersCsv.js <path-to-csv>");
	process.exit(1);
}

function normalizeHeader(value) {
	return String(value || "").trim().toLowerCase().replace(/[^a-z]/g, "");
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

const raw = fs.readFileSync(csvPath, "utf8").replace(/^\uFEFF/, "");
const rows = parseCsvRows(raw, ",");
const headers = rows.shift() || [];
const mappedHeaders = headers.map((header) => headerMap[normalizeHeader(header)] || null);

const records = rows
	.map((values) => {
		const record = {};
		mappedHeaders.forEach((key, index) => {
			if (!key) return;
			record[key] = String(values[index] || "").trim();
		});
		return record;
	})
	.filter((record) => Object.values(record).some(Boolean));

const normalizePhone = (value) => String(value || "").replace(/\D/g, "").slice(-10);
const normalizeName = (value) => String(value || "").trim().toLowerCase().replace(/\s+/g, " ");

const keyCounts = new Map();
let missingName = 0;
let missingPhone = 0;
let missingPune = 0;
let missingMizoram = 0;
let missingReason = 0;

records.forEach((record) => {
	if (!record.name) missingName += 1;
	if (!normalizePhone(record.phone)) missingPhone += 1;
	if (!record.puneAddress) missingPune += 1;
	if (!record.mizoramAddress) missingMizoram += 1;
	if (!(record.reason || record.otherReason)) missingReason += 1;

	const key = `${normalizeName(record.name)}|${normalizePhone(record.phone)}`;
	keyCounts.set(key, (keyCounts.get(key) || 0) + 1);
});

const duplicateKeys = [...keyCounts.entries()].filter(([, count]) => count > 1);

console.log(
	JSON.stringify(
		{
			parsedRows: records.length,
			uniqueNamePhone: keyCounts.size,
			duplicateKeyCount: duplicateKeys.length,
			missingName,
			missingPhone,
			missingPune,
			missingMizoram,
			missingReason,
			sampleDuplicateKeys: duplicateKeys.slice(0, 15),
		},
		null,
		2
	)
);
