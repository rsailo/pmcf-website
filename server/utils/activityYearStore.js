const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '../data/activity-years.json');

function readFile() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.years) ? parsed : { years: [] };
  } catch (err) {
    return { years: [] };
  }
}

function writeFile(payload) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Activity years write failed', err);
    return false;
  }
}

function normalizeYears(years) {
  return [...new Set((years || []).map((year) => String(year || '').trim()).filter(Boolean))]
    .sort((a, b) => Number(b) - Number(a));
}

function getYears() {
  const data = readFile();
  return normalizeYears(data.years);
}

function addYear(year) {
  if (!year) return false;
  const years = normalizeYears([...getYears(), year]);
  return writeFile({ years });
}

function deleteYear(year) {
  if (!year) return false;
  const years = normalizeYears(getYears().filter((entry) => entry !== String(year)));
  return writeFile({ years });
}

function setYears(years) {
  return writeFile({ years: normalizeYears(years) });
}

module.exports = {
  getYears,
  addYear,
  deleteYear,
  setYears,
};
