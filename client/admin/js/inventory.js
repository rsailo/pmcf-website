const sheetId = "1W96KxIk6WLXR9tZdKhCLktTSmFt6cj5yEiuF9I7Rdm0";
const workbookUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`;
const editUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/edit`;
const ALL_DEPARTMENTS_TAB = "All";
let workbook = null;
let activeSheetName = "";
let activeRecords = [];

const totalEl = document.getElementById("total");
const functionalEl = document.getElementById("functional");
const nfEl = document.getElementById("nf");
const soldEl = document.getElementById("sold");
const statusBanner = document.getElementById("statusBanner");
const refreshBtn = document.getElementById("refreshBtn");
const openSheetBtn = document.getElementById("openSheetBtn");
const recordsBody = document.getElementById("recordsBody");
const lastUpdated = document.getElementById("lastUpdated");
const sheetStatus = document.getElementById("sheetStatus");
const categoryCount = document.getElementById("categoryCount");
const topCategory = document.getElementById("topCategory");
const criticalCount = document.getElementById("criticalCount");
const sheetTabs = document.getElementById("sheetTabs");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const departmentFilter = document.getElementById("departmentFilter");
const categoryFilter = document.getElementById("categoryFilter");
const locationFilter = document.getElementById("locationFilter");
const resultsMeta = document.getElementById("resultsMeta");

function setStatus(message, isError = false) {
  statusBanner.textContent = message;
  statusBanner.classList.toggle("error", isError);
  if (sheetStatus) {
    sheetStatus.textContent = isError ? "Offline" : "Live";
  }
}

function renderSheetTabs(sheetNames) {
  if (!sheetTabs) return;
  const tabs = [ALL_DEPARTMENTS_TAB, ...sheetNames];

  sheetTabs.innerHTML = tabs.map((sheetName) => `
    <button type="button" class="sheet-tab${sheetName === activeSheetName ? " active" : ""}" data-sheet-name="${sheetName}">${sheetName}</button>
  `).join("");

  sheetTabs.querySelectorAll(".sheet-tab").forEach((button) => {
    button.addEventListener("click", () => {
      activeSheetName = button.dataset.sheetName || "";
      renderSheetTabs(sheetNames);
      renderActiveSheet();
    });
  });
}

function normalizeStatus(value) {
  return String(value || "").trim().toUpperCase();
}

function normalizeHeaderName(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function findColumnIndex(normalizedHeaders, aliases) {
  for (const alias of aliases) {
    const target = normalizeHeaderName(alias);
    const index = normalizedHeaders.indexOf(target);
    if (index >= 0) return index;
  }
  return -1;
}

function findHeaderIndex(rows) {
  return rows.findIndex((row) => {
    const normalized = row.map((cell) => normalizeHeaderName(cell));
    const hasItem = findColumnIndex(normalized, ["ITEM", "ITEMS", "ITEM NAME", "NAME", "PARTICULARS"]) >= 0;
    const hasQty = findColumnIndex(normalized, ["QTY", "QUANTITY"]) >= 0;
    return hasItem && hasQty;
  });
}

function createRecord(headers, row, sheetName) {
  const normalizedHeaders = headers.map((header) => normalizeHeaderName(header));
  const getValue = (aliases) => {
    const index = findColumnIndex(normalizedHeaders, aliases);
    return index >= 0 ? String(row[index] || "").trim() : "";
  };

  const item = getValue(["ITEM", "ITEMS", "ITEM NAME", "NAME", "PARTICULARS"]);
  if (!item) return null;

  const rawQty = getValue(["QTY", "QUANTITY"]);
  const parsedQty = Number(rawQty);

  return {
    item,
    brand: getValue(["BRAND", "MAKE", "COMPANY"]),
    qty: Number.isNaN(parsedQty) ? (rawQty || "-") : parsedQty,
    department: sheetName || "Other",
    category: getValue(["CATEGORY", "TYPE", "GROUP"]) || sheetName || "Other",
    subCategory: getValue(["SUB-CATEGORY", "SUB CATEGORY", "SUBCATEGORY"]) || "-",
    location: getValue(["LOCATION", "PLACE", "ROOM"]) || "-",
    status: normalizeStatus(getValue(["STATUS", "CONDITION", "STATE"])) || "NR",
    remark: getValue(["REMARK", "REMARKS", "NOTES"]) || "-",
  };
}

function getSheetRecords(sheetName) {
  if (!workbook || !sheetName) return [];
  const worksheet = workbook.Sheets[sheetName];
  if (!worksheet) return [];

  const rows = window.XLSX.utils.sheet_to_json(worksheet, {
    header: 1,
    raw: false,
    defval: "",
  });

  const headerIndex = findHeaderIndex(rows);
  if (headerIndex === -1) return [];

  const headers = rows[headerIndex];
  return rows.slice(headerIndex + 1)
    .map((row) => createRecord(headers, row, sheetName))
    .filter(Boolean);
}

function getActiveRecords() {
  if (!workbook) return [];

  if (activeSheetName === ALL_DEPARTMENTS_TAB) {
    return (workbook.SheetNames || []).flatMap((sheetName) => getSheetRecords(sheetName));
  }

  return getSheetRecords(activeSheetName);
}

function renderSummary(records) {
  const totals = {
    total: records.length,
    functional: 0,
    nf: 0,
    sold: 0,
  };

  const byDepartment = new Map();
  const critical = [];

  records.forEach((record) => {
    if (record.status === "F") totals.functional += 1;
    else if (record.status === "NF") totals.nf += 1;
    else if (record.status === "S") totals.sold += 1;

    const departmentData = byDepartment.get(record.department) || { total: 0, functional: 0, nf: 0, sold: 0 };
    departmentData.total += 1;
    if (record.status === "F") departmentData.functional += 1;
    if (record.status === "NF") departmentData.nf += 1;
    if (record.status === "S") departmentData.sold += 1;
    byDepartment.set(record.department, departmentData);

    if (record.status === "NF" || record.status === "S") {
      critical.push(record);
    }
  });

  totalEl.textContent = totals.total;
  functionalEl.textContent = totals.functional;
  nfEl.textContent = totals.nf;
  soldEl.textContent = totals.sold;
  categoryCount.textContent = byDepartment.size;
  criticalCount.textContent = critical.length;

  const sortedDepartments = [...byDepartment.entries()].sort((a, b) => b[1].total - a[1].total);
  topCategory.textContent = sortedDepartments.length ? `${sortedDepartments[0][0]} (${sortedDepartments[0][1].total})` : "--";
}

function populateFilters(records) {
  const departments = [...new Set((workbook?.SheetNames || records.map((record) => record.department)).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const categories = [...new Set(records.map((record) => record.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const locations = [...new Set(records.map((record) => record.location).filter((value) => value && value !== "-"))].sort((a, b) => a.localeCompare(b));

  const selectedCategory = categoryFilter.value;
  const selectedLocation = locationFilter.value;

  departmentFilter.innerHTML = '<option value="">All Departments</option>' + departments.map((department) => `<option value="${department}">${department}</option>`).join("");
  categoryFilter.innerHTML = '<option value="">All Categories</option>' + categories.map((category) => `<option value="${category}">${category}</option>`).join("");
  locationFilter.innerHTML = '<option value="">All Locations</option>' + locations.map((location) => `<option value="${location}">${location}</option>`).join("");

  departmentFilter.value = activeSheetName !== ALL_DEPARTMENTS_TAB && departments.includes(activeSheetName) ? activeSheetName : "";
  categoryFilter.value = categories.includes(selectedCategory) ? selectedCategory : "";
  locationFilter.value = locations.includes(selectedLocation) ? selectedLocation : "";
}

function renderRecords(records) {
  const searchTerm = String(searchInput.value || "").trim().toLowerCase();
  const statusValue = statusFilter.value;
  const categoryValue = categoryFilter.value;
  const locationValue = locationFilter.value;

  const filtered = records.filter((record) => {
    const haystack = [record.item, record.brand, record.department, record.category, record.subCategory, record.location, record.remark]
      .join(" ")
      .toLowerCase();

    return (!searchTerm || haystack.includes(searchTerm)) &&
      (!statusValue || record.status === statusValue) &&
      (!categoryValue || record.category === categoryValue) &&
      (!locationValue || record.location === locationValue);
  });

  const selectedDepartment = activeSheetName || ALL_DEPARTMENTS_TAB;
  resultsMeta.textContent = `Showing ${filtered.length} of ${records.length} rows from ${selectedDepartment}.`;

  recordsBody.innerHTML = filtered.length
    ? filtered.map((record) => `
        <tr>
          <td>${record.item}</td>
          <td>${record.brand || "-"}</td>
          <td>${record.qty}</td>
          <td>${record.department}</td>
          <td>${record.category}</td>
          <td>${record.subCategory}</td>
          <td>${record.location}</td>
          <td><span class="status-chip ${record.status === "F" ? "f" : record.status === "NF" ? "nf" : record.status === "S" ? "s" : "other"}">${record.status}</span></td>
          <td>${record.remark || "-"}</td>
        </tr>
      `).join("")
    : '<tr><td colspan="9" class="empty-state">No rows match the current filters.</td></tr>';
}

function renderActiveSheet() {
  if (!activeSheetName) {
    activeRecords = [];
    renderSummary([]);
    populateFilters([]);
    renderRecords([]);
    setStatus("No department sheet is selected.", true);
    return;
  }

  const records = getActiveRecords();
  activeRecords = records;
  renderSummary(records);
  populateFilters(records);
  renderRecords(records);
  const now = new Date();
  lastUpdated.textContent = now.toLocaleString();
  const label = activeSheetName === ALL_DEPARTMENTS_TAB ? "All departments" : activeSheetName;
  setStatus(`${label} loaded successfully from Google Sheets. ${records.length} relevant rows are shown on the first page.`);
}

async function loadDashboard() {
  setStatus("Loading inventory data...");

  try {
    const response = await fetch(workbookUrl);
    if (!response.ok) {
      throw new Error(`Sheet returned ${response.status}`);
    }

    if (!window.XLSX) {
      throw new Error("Sheet parser not loaded.");
    }

    const buffer = await response.arrayBuffer();
    workbook = window.XLSX.read(buffer, { type: "array" });
    const sheetNames = workbook.SheetNames || [];
    if (!sheetNames.length) {
      throw new Error("No department sheets found in the workbook.");
    }

    activeSheetName = activeSheetName === ALL_DEPARTMENTS_TAB || sheetNames.includes(activeSheetName)
      ? activeSheetName || ALL_DEPARTMENTS_TAB
      : ALL_DEPARTMENTS_TAB;
    renderSheetTabs(sheetNames);
    renderActiveSheet();
  } catch (error) {
    totalEl.textContent = "0";
    functionalEl.textContent = "0";
    nfEl.textContent = "0";
    soldEl.textContent = "0";
    recordsBody.innerHTML = '<tr><td colspan="8" class="empty-state">Unable to load inventory rows.</td></tr>';
    if (resultsMeta) resultsMeta.textContent = 'Unable to show rows for the selected sheet.';
    topCategory.textContent = "--";
    criticalCount.textContent = "0";
    categoryCount.textContent = workbook?.SheetNames?.length || "0";
    lastUpdated.textContent = "Failed";
    if (sheetTabs) sheetTabs.innerHTML = '<p class="empty-state">Unable to load department sheets.</p>';
    setStatus("Error loading data. Make sure the Google Sheet is public and each sheet keeps the inventory header structure.", true);
    console.error(error);
  }
}

refreshBtn.addEventListener("click", loadDashboard);
openSheetBtn.addEventListener("click", () => {
  window.open(editUrl, "_blank", "noopener,noreferrer");
});

searchInput.addEventListener("input", () => renderRecords(activeRecords));
statusFilter.addEventListener("change", () => renderRecords(activeRecords));
departmentFilter.addEventListener("change", () => {
  if (!workbook) return;
  activeSheetName = departmentFilter.value || ALL_DEPARTMENTS_TAB;
  renderSheetTabs(workbook.SheetNames || []);
  renderActiveSheet();
});
categoryFilter.addEventListener("change", () => renderRecords(activeRecords));
locationFilter.addEventListener("change", () => renderRecords(activeRecords));

loadDashboard();
