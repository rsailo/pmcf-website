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

const fiscalMonths = [
  { name: "April", monthIndex: 3, yearOffset: 0 },
  { name: "May", monthIndex: 4, yearOffset: 0 },
  { name: "June", monthIndex: 5, yearOffset: 0 },
  { name: "July", monthIndex: 6, yearOffset: 0 },
  { name: "August", monthIndex: 7, yearOffset: 0 },
  { name: "September", monthIndex: 8, yearOffset: 0 },
  { name: "October", monthIndex: 9, yearOffset: 0 },
  { name: "November", monthIndex: 10, yearOffset: 0 },
  { name: "December", monthIndex: 11, yearOffset: 0 },
  { name: "January", monthIndex: 0, yearOffset: 1 },
  { name: "February", monthIndex: 1, yearOffset: 1 },
  { name: "March", monthIndex: 2, yearOffset: 1 },
];

const API_BASE = "/api/calendar";
const token = localStorage.getItem("token");
const ALLOWED_MONTH_COLS = [1, 2, 3, 4, 6];
const FULL_YEAR_COUNT = 12;

let terms = JSON.parse(localStorage.getItem("pmcfTerms")) || [];
let eventsByTerm = JSON.parse(localStorage.getItem("pmcfEventsByTerm")) || {};
let currentTerm = localStorage.getItem("pmcfCurrentTerm");
let selectedDateIso = "";
let eventSearchQuery = "";
let monthViewCount = FULL_YEAR_COUNT;

const grid = document.getElementById("yearGrid");
const termSelect = document.getElementById("termSelect");
const compareSelectA = document.getElementById("compareSelectA");
const compareSelectB = document.getElementById("compareSelectB");
const addYearInput = document.getElementById("addYearInput");
const addYearBtn = document.getElementById("addYearBtn");
const deleteTermBtn = document.getElementById("deleteTermBtn");
const exportCsvBtn = document.getElementById("exportCsvBtn");
const compareBtn = document.getElementById("compareBtn");
const importCsvInput = document.getElementById("importCsv");
const printCalendarBtn = document.getElementById("printCalendarBtn");
const importCalendarBtn = document.getElementById("importCalendarBtn");
const exportEventsBtn = document.getElementById("exportEventsBtn");
const eventTableBody = document.getElementById("eventTableBody");
const eventSearchInput = document.getElementById("eventSearchInput");

const eventModal = document.getElementById("eventModal");
const modalTitle = document.getElementById("modalTitle");
const selectedDateText = document.getElementById("selectedDate");
const eventTitleInput = document.getElementById("eventTitle");
const deleteEventBtn = document.getElementById("deleteEventBtn");
const termBadge = document.querySelector(".page-header .pill");
const monthViewButtons = document.querySelectorAll(".view-month-btn[data-month-cols]");

function getDefaultTerm() {
  const d = new Date();
  const y = d.getFullYear();
  return d.getMonth() >= 3 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

function parseTermYears(term) {
  const [startStr, endStr] = String(term || "").split("-");
  const start = Number.parseInt(startStr, 10);
  const end = Number.parseInt(endStr, 10);
  if (!Number.isInteger(start) || !Number.isInteger(end) || end !== start + 1) {
    return null;
  }
  return { start, end };
}

function isDateWithinTerm(isoDate, term) {
  const years = parseTermYears(term);
  if (!years || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;

  const target = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(target.getTime())) return false;

  const fyStart = new Date(Date.UTC(years.start, 3, 1));
  const fyEnd = new Date(Date.UTC(years.end, 2, 31, 23, 59, 59));

  return target >= fyStart && target <= fyEnd;
}

function normalizeCsvDate(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const shortMonthMap = {
    jan: 1,
    feb: 2,
    mar: 3,
    apr: 4,
    may: 5,
    jun: 6,
    jul: 7,
    aug: 8,
    sep: 9,
    oct: 10,
    nov: 11,
    dec: 12,
  };
  const longMonthMap = {
    january: 1,
    february: 2,
    march: 3,
    april: 4,
    may: 5,
    june: 6,
    july: 7,
    august: 8,
    september: 9,
    october: 10,
    november: 11,
    december: 12,
  };

  const normalizeYear = (yearText) => {
    if (!yearText) return NaN;
    if (yearText.length === 2) return 2000 + Number.parseInt(yearText, 10);
    return Number.parseInt(yearText, 10);
  };

  const namedMonthMatch = raw.match(/^(\d{1,2})[/-]([a-zA-Z]{3,9})[/-](\d{2}|\d{4})$/);
  if (namedMonthMatch) {
    const day = Number.parseInt(namedMonthMatch[1], 10);
    const monthText = namedMonthMatch[2].toLowerCase();
    const year = normalizeYear(namedMonthMatch[3]);
    const month = shortMonthMap[monthText] || longMonthMap[monthText] || 0;
    if (!month || !Number.isInteger(year)) return "";

    const dt = new Date(year, month - 1, day);
    if (
      Number.isNaN(dt.getTime()) ||
      dt.getFullYear() !== year ||
      dt.getMonth() !== month - 1 ||
      dt.getDate() !== day
    ) {
      return "";
    }
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const slashMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/);
  if (!slashMatch) return "";

  let first = Number.parseInt(slashMatch[1], 10);
  let second = Number.parseInt(slashMatch[2], 10);
  const year = normalizeYear(slashMatch[3]);
  if (!Number.isInteger(year)) return "";

  if (first > 12 && second <= 12) {
    [first, second] = [second, first];
  }

  const month = first;
  const day = second;
  const dt = new Date(year, month - 1, day);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return "";
  }

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function ensureEventShape() {
  Object.keys(eventsByTerm).forEach((term) => {
    const eventMap = eventsByTerm[term] || {};
    Object.keys(eventMap).forEach((dateKey) => {
      const value = eventMap[dateKey];
      if (typeof value === "string") {
        eventMap[dateKey] = { id: null, eventName: value, description: "" };
      }
    });
    eventsByTerm[term] = eventMap;
  });
}

function saveState() {
  localStorage.setItem("pmcfTerms", JSON.stringify(terms));
  localStorage.setItem("pmcfEventsByTerm", JSON.stringify(eventsByTerm));
  localStorage.setItem("pmcfCurrentTerm", currentTerm);
}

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

function populateSelectors() {
  termSelect.innerHTML = "";
  compareSelectA.innerHTML = "";
  compareSelectB.innerHTML = "";
  compareSelectA.add(new Option("Select term", ""));
  compareSelectB.add(new Option("Select term", ""));

  terms.forEach((term) => {
    termSelect.add(new Option(term, term));
    compareSelectA.add(new Option(term, term));
    compareSelectB.add(new Option(term, term));
  });

  if (!terms.includes(currentTerm)) {
    currentTerm = terms[0] || getDefaultTerm();
  }

  termSelect.value = currentTerm;
  compareSelectA.value = "";
  compareSelectB.value = "";
  if (termBadge) termBadge.textContent = `FY ${currentTerm}`;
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

function renderAll() {
  renderCalendar();
  renderEventTable();
}

function getGridColumnsForCount(count) {
  if (count === FULL_YEAR_COUNT) return 2;
  if (count === 1 || count === 2 || count === 3 || count === 4 || count === 6) return count;
  return 2;
}

function getCurrentFiscalStartIndex() {
  const years = parseTermYears(currentTerm);
  if (!years) return 0;

  const now = new Date();
  const nowYear = now.getFullYear();
  const nowMonth = now.getMonth();

  const idx = fiscalMonths.findIndex((m) => {
    const y = years.start + m.yearOffset;
    return y === nowYear && m.monthIndex === nowMonth;
  });

  // If today's month is outside selected term, default to first month of term.
  return idx >= 0 ? idx : 0;
}

function visibleFiscalMonths() {
  if (monthViewCount === FULL_YEAR_COUNT) return fiscalMonths;
  const start = getCurrentFiscalStartIndex();
  return fiscalMonths.slice(start, start + monthViewCount);
}

function visibleYearMonthSet() {
  const years = parseTermYears(currentTerm);
  if (!years) return new Set();
  const set = new Set();
  visibleFiscalMonths().forEach(({ monthIndex, yearOffset }) => {
    const year = years.start + yearOffset;
    const month = String(monthIndex + 1).padStart(2, "0");
    set.add(`${year}-${month}`);
  });
  return set;
}

function applyMonthViewState() {
  const cols = getGridColumnsForCount(monthViewCount);
  if (grid) grid.style.setProperty("--months-cols", String(cols));

  monthViewButtons.forEach((btn) => {
    const count = Number.parseInt(btn.getAttribute("data-month-cols") || "", 10);
    btn.classList.toggle("active", count === monthViewCount);
  });
}

function eventMatchesSearch(iso, value) {
  const query = eventSearchQuery.trim().toLowerCase();
  if (!query) return true;

  const d = new Date(`${iso}T00:00:00`);
  const month = Number.isNaN(d.getTime()) ? "" : months[d.getMonth()];
  const day = Number.isNaN(d.getTime()) ? "" : String(d.getDate());
  const haystack = [
    iso,
    month,
    day,
    value?.eventName || "",
    value?.description || "",
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

async function syncTermsFromServer() {
  if (!token) return;
  const res = await apiRequest("/events", { headers: authHeaders() });
  const events = await res.json();
  const serverTerms = [...new Set(events.map((event) => event.term).filter(Boolean))];
  if (!serverTerms.length) return;

  const merged = [...new Set([...terms, ...serverTerms])];
  terms = merged.sort((a, b) => a.localeCompare(b));
}

async function syncEventsFromServer(term) {
  if (!token) {
    renderAll();
    return;
  }

  try {
    const res = await apiRequest(`/events?term=${encodeURIComponent(term)}`, {
      headers: authHeaders(),
    });
    const data = await res.json();
    eventsByTerm[term] = buildEventMap(data);
    saveState();
  } catch (error) {
    console.error("Failed to sync events", error);
  }

  renderAll();
}

function renderCalendar() {
  grid.innerHTML = "";
  const years = parseTermYears(currentTerm);
  if (!years) return;

  const events = eventsByTerm[currentTerm] || {};
  const monthsToRender = visibleFiscalMonths();
  monthsToRender.forEach(({ name, monthIndex, yearOffset }) => {
    const targetYear = years.start + yearOffset;
    const monthCard = document.createElement("div");
    monthCard.className = "month";
    monthCard.innerHTML = `
      <h4>${name} <small>${targetYear}</small></h4>
      <div class="weekdays">
        <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
      </div>
      <div class="days"></div>
    `;

    const daysEl = monthCard.querySelector(".days");
    const firstDay = new Date(targetYear, monthIndex, 1).getDay();
    const totalDays = new Date(targetYear, monthIndex + 1, 0).getDate();

    for (let i = 0; i < firstDay; i += 1) {
      const empty = document.createElement("div");
      empty.className = "empty";
      daysEl.appendChild(empty);
    }

    for (let dayNum = 1; dayNum <= totalDays; dayNum += 1) {
      const iso = `${targetYear}-${String(monthIndex + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      const rawEvent = events[iso];
      const event = rawEvent && eventMatchesSearch(iso, rawEvent) ? rawEvent : null;

      const dayEl = document.createElement("div");
      dayEl.className = `day${event ? " has-event" : ""}`;
      dayEl.innerHTML = `<div class="day-number">${dayNum}</div>`;

      if (event?.eventName) {
        const pill = document.createElement("div");
        pill.className = "event-pill";
        pill.title = event.eventName;
        pill.textContent = event.eventName;
        dayEl.appendChild(pill);
      }

      dayEl.addEventListener("click", () => openModal(iso));
      daysEl.appendChild(dayEl);
    }

    grid.appendChild(monthCard);
  });
}

function renderEventTable() {
  if (!eventTableBody) return;

  eventTableBody.innerHTML = "";
  const visibleMonths = visibleYearMonthSet();
  const entries = Object.entries(eventsByTerm[currentTerm] || {})
    .filter(([iso]) => visibleMonths.has(iso.slice(0, 7)))
    .filter(([iso, value]) => eventMatchesSearch(iso, value))
    .sort(([a], [b]) => a.localeCompare(b));

  if (!entries.length) {
    const row = document.createElement("tr");
    const emptyText = eventSearchQuery.trim()
      ? `No events match "${eventSearchQuery.trim()}".`
      : "No events for this term.";
    row.innerHTML = `<td colspan="4" class="sheet-empty">${emptyText}</td>`;
    eventTableBody.appendChild(row);
    return;
  }

  entries.forEach(([iso, value]) => {
    const d = new Date(`${iso}T00:00:00`);
    const month = Number.isNaN(d.getTime()) ? "-" : months[d.getMonth()];
    const day = Number.isNaN(d.getTime()) ? "-" : d.getDate();
    const eventName = value?.eventName || "";
    const row = document.createElement("tr");

    const monthCell = document.createElement("td");
    monthCell.textContent = String(month);

    const dayCell = document.createElement("td");
    dayCell.textContent = String(day);

    const eventCell = document.createElement("td");
    eventCell.className = "event-col";
    eventCell.title = eventName;
    eventCell.textContent = eventName;

    const actionCell = document.createElement("td");
    actionCell.className = "sheet-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "table-btn edit";
    editBtn.type = "button";
    editBtn.dataset.action = "edit";
    editBtn.dataset.date = iso;
    editBtn.textContent = "Edit";

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "table-btn danger";
    deleteBtn.type = "button";
    deleteBtn.dataset.action = "delete";
    deleteBtn.dataset.date = iso;
    deleteBtn.textContent = "Delete";

    actionCell.appendChild(editBtn);
    actionCell.appendChild(deleteBtn);
    row.appendChild(monthCell);
    row.appendChild(dayCell);
    row.appendChild(eventCell);
    row.appendChild(actionCell);
    eventTableBody.appendChild(row);
  });
}

function openModal(isoDate) {
  selectedDateIso = isoDate;
  const existing = eventsByTerm[currentTerm]?.[isoDate];

  if (modalTitle) modalTitle.textContent = existing ? "✏️ Edit Event" : "✨ Add Event";
  if (deleteEventBtn) deleteEventBtn.style.display = existing ? "inline-flex" : "none";

  eventTitleInput.value = existing?.eventName || "";
  selectedDateText.textContent = `Date: ${isoDate}`;
  eventModal.style.display = "flex";
}

function closeModal() {
  eventModal.style.display = "none";
  selectedDateIso = "";
  eventTitleInput.value = "";
}

async function saveEvent() {
  const eventName = eventTitleInput.value.trim();
  if (!selectedDateIso) return;
  if (!eventName) {
    alert("Please enter an event name");
    return;
  }

  const existing = eventsByTerm[currentTerm]?.[selectedDateIso] || null;

  try {
    let savedId = existing?.id || null;

    if (token) {
      if (existing?.id) {
        const res = await apiRequest(`/events/${existing.id}`, {
          method: "PUT",
          headers: authHeaders(true),
          body: JSON.stringify({
            term: currentTerm,
            date: selectedDateIso,
            eventName,
            description: existing.description || "",
          }),
        });
        const payload = await res.json();
        savedId = payload?.event?._id || existing.id;
      } else {
        const res = await apiRequest("/events", {
          method: "POST",
          headers: authHeaders(true),
          body: JSON.stringify({
            term: currentTerm,
            date: selectedDateIso,
            eventName,
            description: "",
          }),
        });
        const payload = await res.json();
        savedId = payload?.event?._id || null;
      }
    }

    if (!eventsByTerm[currentTerm]) eventsByTerm[currentTerm] = {};
    eventsByTerm[currentTerm][selectedDateIso] = {
      id: savedId,
      eventName,
      description: existing?.description || "",
    };

    saveState();
    closeModal();
    renderAll();
  } catch (error) {
    console.error("Save failed", error);
    alert("Failed to save event");
  }
}

async function deleteEvent(isoDate = selectedDateIso) {
  if (!isoDate) return;

  const existing = eventsByTerm[currentTerm]?.[isoDate];
  if (!existing) return;

  if (!confirm(`Delete event on ${isoDate}?`)) return;

  try {
    let eventId = existing.id || null;

    if (token && !eventId) {
      await syncEventsFromServer(currentTerm);
      eventId = eventsByTerm[currentTerm]?.[isoDate]?.id || null;
    }

    if (token && eventId) {
      await apiRequest(`/events/${eventId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
    }

    delete eventsByTerm[currentTerm][isoDate];
    saveState();
    closeModal();
    renderAll();
  } catch (error) {
    console.error("Delete event failed", error);
    alert("Failed to delete event");
  }
}

function parseCsvLine(line) {
  const parts = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }

  parts.push(current.trim());
  return parts;
}

function parseCsvText(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];

  const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, " ").trim());
  const monthIndex = header.findIndex((h) => h === "month");
  const dateIndex = header.findIndex(
    (h) => h === "date" || h === "date(dt-month-year)" || h === "date (dt-month-year)"
  );
  const eventIndex = header.findIndex((h) => h === "event" || h === "event name" || h === "eventname");
  const dayIndex = header.findIndex((h) => h === "day");
  const descIndex = header.findIndex((h) => h === "description");

  if (dateIndex === -1 || eventIndex === -1) {
    throw new Error("CSV needs Date and Event columns");
  }

  return lines
    .slice(1)
    .map((line) => {
      const cols = parseCsvLine(line);
      return {
        date: cols[dateIndex],
        month: monthIndex >= 0 ? cols[monthIndex] : "",
        eventName: cols[eventIndex],
        day: dayIndex >= 0 ? cols[dayIndex] : "",
        description: descIndex >= 0 ? cols[descIndex] || "" : "",
      };
    })
    .filter((event) => event.date && event.eventName);
}

async function handleCsvImport(file) {
  if (!file) return;

  try {
    const text = await file.text();
    const rawEvents = parseCsvText(text);
    const parsedEvents = rawEvents
      .map((event) => ({
        ...event,
        date: normalizeCsvDate(event.date),
      }))
      .filter((event) => event.date && isDateWithinTerm(event.date, currentTerm));

    if (!parsedEvents.length) {
      alert("No valid in-term events found in CSV");
      return;
    }

    if (token) {
      await apiRequest("/events/import", {
        method: "POST",
        headers: authHeaders(true),
        body: JSON.stringify({ term: currentTerm, events: parsedEvents }),
      });
      await syncEventsFromServer(currentTerm);
    } else {
      if (!eventsByTerm[currentTerm]) eventsByTerm[currentTerm] = {};
      parsedEvents.forEach((event) => {
        eventsByTerm[currentTerm][event.date] = {
          id: null,
          eventName: event.eventName,
          description: event.description || "",
        };
      });
      saveState();
      renderAll();
    }

    const skipped = rawEvents.length - parsedEvents.length;
    const skippedMsg = skipped > 0 ? ` (${skipped} skipped outside term/invalid date)` : "";
    alert(`Imported ${parsedEvents.length} events${skippedMsg}`);
  } catch (error) {
    console.error("Import failed", error);
    alert(error.message || "Failed to import CSV");
  } finally {
    importCsvInput.value = "";
  }
}

async function exportCsv() {
  const monthShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const formatDtMonthYear = (isoDate) => {
    const d = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return isoDate;
    const dd = String(d.getDate()).padStart(2, "0");
    const mmm = monthShort[d.getMonth()];
    return `${dd}-${mmm}-${d.getFullYear()}`;
  };

  try {
    if (token) {
      await syncEventsFromServer(currentTerm);
    }

    const rows = ["month,date(dt-month-year),event"];
    Object.entries(eventsByTerm[currentTerm] || {}).forEach(([date, value]) => {
      const d = new Date(`${date}T00:00:00`);
      const month = Number.isNaN(d.getTime()) ? "" : months[d.getMonth()];
      const formattedDate = formatDtMonthYear(date);
      const name = value?.eventName || "";
      rows.push(`"${month}",${formattedDate},"${name.replace(/"/g, '""')}"`);
    });

    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${currentTerm}_events.csv`;
    a.click();
  } catch (error) {
    console.error("Export failed", error);
    alert("Failed to export CSV");
  }
}

function addTerm() {
  const value = addYearInput.value.trim();
  const match = value.match(/^(\d{4})-(\d{4})$/);
  if (!match) {
    alert("Use format YYYY-YYYY (example: 2026-2027)");
    return;
  }

  const start = Number.parseInt(match[1], 10);
  const end = Number.parseInt(match[2], 10);
  if (end !== start + 1) {
    alert("Second year should be first year + 1");
    return;
  }

  if (!terms.includes(value)) {
    terms.push(value);
    terms.sort((a, b) => a.localeCompare(b));
  }

  currentTerm = value;
  if (!eventsByTerm[currentTerm]) eventsByTerm[currentTerm] = {};
  addYearInput.value = "";
  saveState();
  populateSelectors();
  applyMonthViewState();
  renderAll();
}

async function deleteCurrentTerm() {
  if (!currentTerm) return;
  if (!confirm(`Delete term ${currentTerm} and all its events?`)) return;

  try {
    if (token) {
      await apiRequest(`/events/term/${encodeURIComponent(currentTerm)}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
    }

    delete eventsByTerm[currentTerm];
    terms = terms.filter((term) => term !== currentTerm);

    if (!terms.length) {
      const fallback = getDefaultTerm();
      terms.push(fallback);
      eventsByTerm[fallback] = eventsByTerm[fallback] || {};
    }

    currentTerm = terms[0];
    saveState();
    populateSelectors();
    applyMonthViewState();
    await syncEventsFromServer(currentTerm);
  } catch (error) {
    console.error("Delete term failed", error);
    alert("Failed to delete term");
  }
}

async function compareTerms() {
  const termA = compareSelectA.value;
  const termB = compareSelectB.value;
  if (!termA || !termB || termA === termB) {
    alert("Choose two different terms to compare");
    return;
  }
  window.location.href = `calendar-compare.html?termA=${encodeURIComponent(termA)}&termB=${encodeURIComponent(termB)}`;
}

async function handleTermChange() {
  currentTerm = termSelect.value;
  if (!eventsByTerm[currentTerm]) eventsByTerm[currentTerm] = {};
  saveState();
  populateSelectors();
  applyMonthViewState();
  await syncEventsFromServer(currentTerm);
}

function handleTableClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const date = button.getAttribute("data-date");
  const action = button.getAttribute("data-action");

  if (action === "edit") {
    openModal(date);
    return;
  }

  if (action === "delete") {
    deleteEvent(date);
  }
}

function attachEvents() {
  addYearBtn.addEventListener("click", addTerm);
  deleteTermBtn.addEventListener("click", deleteCurrentTerm);
  compareBtn.addEventListener("click", compareTerms);
  exportCsvBtn.addEventListener("click", exportCsv);
  termSelect.addEventListener("change", handleTermChange);
  importCsvInput.addEventListener("change", (event) => handleCsvImport(event.target.files[0]));
  if (eventSearchInput) {
    eventSearchInput.addEventListener("input", (event) => {
      eventSearchQuery = event.target.value || "";
      renderAll();
    });
  }

  if (eventTableBody) {
    eventTableBody.addEventListener("click", handleTableClick);
  }

  if (printCalendarBtn) {
    printCalendarBtn.addEventListener("click", () => window.print());
  }

  if (importCalendarBtn) {
    importCalendarBtn.addEventListener("click", () => importCsvInput.click());
  }

  if (exportEventsBtn) {
    exportEventsBtn.addEventListener("click", exportCsv);
  }

  monthViewButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const count = Number.parseInt(btn.getAttribute("data-month-cols") || "", 10);
      if (count !== FULL_YEAR_COUNT && !ALLOWED_MONTH_COLS.includes(count)) return;
      monthViewCount = count;
      applyMonthViewState();
      renderAll();
    });
  });

  eventModal.addEventListener("click", (event) => {
    if (event.target === eventModal) closeModal();
  });
}

async function init() {
  ensureEventShape();

  if (!terms.length) terms = [getDefaultTerm()];
  if (!currentTerm) currentTerm = terms[0];
  if (!eventsByTerm[currentTerm]) eventsByTerm[currentTerm] = {};

  try {
    await syncTermsFromServer();
  } catch (error) {
    console.error("Term sync failed", error);
  }

  if (!terms.includes(currentTerm)) {
    terms.unshift(currentTerm);
  }

  saveState();
  populateSelectors();
  attachEvents();
  applyMonthViewState();
  await syncEventsFromServer(currentTerm);
}

window.closeModal = closeModal;
window.saveEvent = saveEvent;
window.deleteEvent = deleteEvent;

function applySuperAdminControls() {
  // Use the same logic as in auth-check.js
  const user = JSON.parse(localStorage.getItem("user")) || {};
  const rawRole = user.role || "";
  const normalizedRole = rawRole.toLowerCase().replace(/[^a-z]/g, "");
  const isSuperAdmin = normalizedRole === "superadmin";
  const userPermissions = new Set(user.permissions || []);
  const hasCalendarPermission = userPermissions.has("Calendar");
  const showSuperControls = isSuperAdmin || hasCalendarPermission;

  // Hide/show all .super-admin-only elements
  document.querySelectorAll('.super-admin-only').forEach((el) => {
    el.style.display = showSuperControls ? '' : 'none';
  });

  // Hide edit/delete buttons in event table for non-superadmin
  const canEdit = showSuperControls;
  if (eventTableBody) {
    eventTableBody.querySelectorAll('button.table-btn.edit, button.table-btn.danger').forEach((btn) => {
      btn.style.display = canEdit ? '' : 'none';
    });
  }

  // Hide delete button in modal
  if (deleteEventBtn) {
    deleteEventBtn.style.display = canEdit ? '' : 'none';
  }
}

function renderAllWithPermissions() {
  renderAll();
  applySuperAdminControls();
}

// Patch renderEventTable to call applySuperAdminControls after rendering
const origRenderEventTable = renderEventTable;
renderEventTable = function() {
  origRenderEventTable();
  applySuperAdminControls();
};

init();
applySuperAdminControls();
