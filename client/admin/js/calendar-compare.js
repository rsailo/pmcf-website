const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const monthShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const API_BASE = "/api/calendar";
const token = localStorage.getItem("token");

let terms = JSON.parse(localStorage.getItem("pmcfTerms")) || [];
let eventsByTerm = JSON.parse(localStorage.getItem("pmcfEventsByTerm")) || {};
let searchQuery = "";

const compareSelectA = document.getElementById("compareSelectA");
const compareSelectB = document.getElementById("compareSelectB");
const compareBtn = document.getElementById("compareBtn");
const compareTitle = document.getElementById("compareTitle");
const compareHeaderA = document.getElementById("compareHeaderA");
const compareHeaderB = document.getElementById("compareHeaderB");
const compareTableBody = document.getElementById("compareTableBody");
const compareSearchInput = document.getElementById("compareSearchInput");
const compareBadge = document.getElementById("compareBadge");
const LONG_EVENT_LIMIT = 52;

function authHeaders(json = false) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json) headers["Content-Type"] = "application/json";
  return headers;
}

async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res;
}

function buildEventMap(events) {
  const map = {};
  events.forEach((event) => {
    map[event.date] = {
      id: event._id || null,
      eventName: event.eventName || "",
      description: event.description || "",
    };
  });
  return map;
}

async function syncTermsFromServer() {
  if (!token) return;
  const res = await apiRequest("/events", { headers: authHeaders() });
  const events = await res.json();
  const serverTerms = [...new Set(events.map((event) => event.term).filter(Boolean))];
  if (!serverTerms.length) return;
  terms = [...new Set([...terms, ...serverTerms])].sort((a, b) => a.localeCompare(b));
}

async function syncEventsFromServer(term) {
  if (!token || !term) return;
  const res = await apiRequest(`/events?term=${encodeURIComponent(term)}`, {
    headers: authHeaders(),
  });
  const data = await res.json();
  eventsByTerm[term] = buildEventMap(data);
  localStorage.setItem("pmcfEventsByTerm", JSON.stringify(eventsByTerm));
}

function getMonthDayKeyFromIso(iso) {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${month}-${day}`;
}

function parseTermYears(term) {
  const [startText, endText] = String(term || "").split("-");
  const start = Number.parseInt(startText, 10);
  const end = Number.parseInt(endText, 10);
  if (!Number.isInteger(start) || !Number.isInteger(end) || end !== start + 1) return null;
  return { start, end };
}

function formatDateFromIso(iso) {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getDate()).padStart(2, "0")}-${monthShort[d.getMonth()]}-${String(d.getFullYear()).slice(-2)}`;
}

function formatMonthDay(key) {
  const [monthText, dayText] = key.split("-");
  const month = Number.parseInt(monthText, 10);
  if (!Number.isInteger(month) || !Number.isInteger(Number.parseInt(dayText, 10))) {
    return { monthName: "-" };
  }
  return {
    monthName: months[month - 1] || "-",
  };
}

function formatDateFromKeyAndTerm(key, term) {
  const [monthText, dayText] = key.split("-");
  const month = Number.parseInt(monthText, 10);
  const day = Number.parseInt(dayText, 10);
  const years = parseTermYears(term);
  if (!Number.isInteger(month) || !Number.isInteger(day) || !years) return key;
  const year = month >= 4 ? years.start : years.end;
  return `${String(day).padStart(2, "0")}-${monthShort[month - 1] || "---"}-${String(year).slice(-2)}`;
}

function fiscalSortMonthDay(a, b) {
  const [amText, adText] = a.split("-");
  const [bmText, bdText] = b.split("-");
  const am = Number.parseInt(amText, 10);
  const bm = Number.parseInt(bmText, 10);
  const ad = Number.parseInt(adText, 10);
  const bd = Number.parseInt(bdText, 10);

  const fiscalA = am >= 4 ? am : am + 12;
  const fiscalB = bm >= 4 ? bm : bm + 12;
  if (fiscalA !== fiscalB) return fiscalA - fiscalB;
  return ad - bd;
}

function buildRows(termA, termB) {
  const eventsA = eventsByTerm[termA] || {};
  const eventsB = eventsByTerm[termB] || {};

  const mapA = {};
  Object.entries(eventsA).forEach(([iso, value]) => {
    const key = getMonthDayKeyFromIso(iso);
    if (!key) return;
    mapA[key] = {
      iso,
      eventName: value?.eventName?.trim() || "",
    };
  });

  const mapB = {};
  Object.entries(eventsB).forEach(([iso, value]) => {
    const key = getMonthDayKeyFromIso(iso);
    if (!key) return;
    mapB[key] = {
      iso,
      eventName: value?.eventName?.trim() || "",
    };
  });

  const monthDayKeys = [...new Set([...Object.keys(mapA), ...Object.keys(mapB)])].sort(fiscalSortMonthDay);

  return monthDayKeys
    .map((key) => {
      const entryA = mapA[key] || null;
      const entryB = mapB[key] || null;
      const eventA = entryA?.eventName || "";
      const eventB = entryB?.eventName || "";
      const formatted = formatMonthDay(key);

      return {
        month: formatted.monthName,
        dateA: entryA?.iso ? formatDateFromIso(entryA.iso) : formatDateFromKeyAndTerm(key, termA),
        dateB: entryB?.iso ? formatDateFromIso(entryB.iso) : formatDateFromKeyAndTerm(key, termB),
        key,
        eventA: eventA || "-",
        eventB: eventB || "-",
      };
    })
    .filter(Boolean);
}

function rowMatchesSearch(row) {
  const query = searchQuery.trim().toLowerCase();
  if (!query) return true;
  return [row.month, row.dateA, row.dateB, row.key, row.eventA, row.eventB]
    .join(" ")
    .toLowerCase()
    .includes(query);
}

function appendEventCellContent(cell, value) {
  const text = String(value || "-");
  cell.title = text;

  if (text.length <= LONG_EVENT_LIMIT || text === "-") {
    cell.textContent = text;
    return;
  }

  const details = document.createElement("details");
  details.className = "event-details";

  const summary = document.createElement("summary");
  summary.textContent = `${text.slice(0, LONG_EVENT_LIMIT)}...`;

  const full = document.createElement("div");
  full.className = "event-details-body";
  full.textContent = text;

  details.appendChild(summary);
  details.appendChild(full);
  cell.appendChild(details);
}

function render(termA, termB) {
  if (!termA || !termB) {
    compareTableBody.innerHTML = '<tr><td colspan="6" class="sheet-empty">Select both terms to compare.</td></tr>';
    if (compareTitle) compareTitle.textContent = "Comparison Sheet";
    return;
  }

  const rows = buildRows(termA, termB).filter(rowMatchesSearch);

  if (compareTitle) compareTitle.textContent = `Comparison: ${termA} vs ${termB}`;
  if (compareHeaderA) compareHeaderA.textContent = `Term ${termA}`;
  if (compareHeaderB) compareHeaderB.textContent = `Term ${termB}`;
  if (compareBadge) compareBadge.textContent = `${termA} / ${termB}`;

  compareTableBody.innerHTML = "";
  if (!rows.length) {
    const msg = searchQuery.trim()
      ? `No compare rows match "${searchQuery.trim()}".`
      : "No events found for selected terms.";
    compareTableBody.innerHTML = `<tr><td colspan="6" class="sheet-empty">${msg}</td></tr>`;
    return;
  }

  rows.forEach((rowItem) => {
    const row = document.createElement("tr");

    const monthCellA = document.createElement("td");
    monthCellA.textContent = rowItem.month;

    const dateCellA = document.createElement("td");
    dateCellA.textContent = rowItem.dateA;
    dateCellA.title = rowItem.key;

    const eventCellA = document.createElement("td");
    eventCellA.className = "event-col";
    appendEventCellContent(eventCellA, rowItem.eventA);

    const monthCellB = document.createElement("td");
    monthCellB.textContent = rowItem.month;

    const dateCellB = document.createElement("td");
    dateCellB.textContent = rowItem.dateB;
    dateCellB.title = rowItem.key;

    const eventCellB = document.createElement("td");
    eventCellB.className = "event-col";
    appendEventCellContent(eventCellB, rowItem.eventB);

    row.appendChild(monthCellA);
    row.appendChild(dateCellA);
    row.appendChild(eventCellA);
    row.appendChild(monthCellB);
    row.appendChild(dateCellB);
    row.appendChild(eventCellB);

    compareTableBody.appendChild(row);
  });
}

function setUrl(termA, termB) {
  const url = new URL(window.location.href);
  url.searchParams.set("termA", termA);
  url.searchParams.set("termB", termB);
  window.history.replaceState({}, "", url.toString());
}

function populateSelectors(termA, termB) {
  compareSelectA.innerHTML = "";
  compareSelectB.innerHTML = "";

  compareSelectA.add(new Option("Select term", ""));
  compareSelectB.add(new Option("Select term", ""));

  terms.forEach((term) => {
    compareSelectA.add(new Option(term, term));
    compareSelectB.add(new Option(term, term));
  });

  compareSelectA.value = terms.includes(termA) ? termA : "";
  compareSelectB.value = terms.includes(termB) ? termB : "";
}

async function runCompare() {
  const termA = compareSelectA.value;
  const termB = compareSelectB.value;

  if (!termA || !termB || termA === termB) {
    alert("Choose two different terms to compare");
    return;
  }

  try {
    await syncEventsFromServer(termA);
    await syncEventsFromServer(termB);
  } catch (error) {
    console.error("Compare sync failed", error);
  }

  render(termA, termB);
  setUrl(termA, termB);
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const termA = params.get("termA") || "";
  const termB = params.get("termB") || "";

  try {
    await syncTermsFromServer();
  } catch (error) {
    console.error("Term sync failed", error);
  }

  populateSelectors(termA, termB);

  compareBtn.addEventListener("click", runCompare);
  compareSearchInput.addEventListener("input", (event) => {
    searchQuery = event.target.value || "";
    render(compareSelectA.value, compareSelectB.value);
  });

  if (compareSelectA.value && compareSelectB.value && compareSelectA.value !== compareSelectB.value) {
    await runCompare();
  } else {
    render("", "");
  }
}

init();
