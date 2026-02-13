const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '../data/default-year.json');

function _readFile() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return {};
  }
}

function _writeFile(payload) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Default year write failed', err);
    return false;
  }
}

function getDefaultYear() {
  const data = _readFile();
  return data.year || null;
}

function setDefaultYear(year) {
  if (!year) return false;
  return _writeFile({ year: String(year) });
}

module.exports = {
  getDefaultYear,
  setDefaultYear,
};
