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

let terms = [];
let eventsByTerm = {};
let currentTerm = "";
let eventSearchQuery = "";

const grid = document.getElementById("yearGrid");
const termSelect = document.getElementById("termSelect");
const eventTableBody = document.getElementById("eventTableBody");
const eventSearchInput = document.getElementById("eventSearchInput");
const termBadge = document.getElementById("termBadge");

function getDefaultTerm() {
  const d = new Date();
  const y = d.getFullYear();
  return d.getMonth() >= 3 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

function parseTermYears(term) {
  const [startStr, endStr] = String(term || "").split("-");
  const start = Number.parseInt(startStr, 10);
  const end = Number.parseInt(endStr, 10);
  if (!Number.isInteger(start) || !Number.isInteger(end) || end !== start + 1) return null;
  return { start, end };
}

function buildEventMap(events) {
  const map = {};
  events.forEach((event) => {
    if (!event?.term || !event?.date) return;
    if (!map[event.term]) map[event.term] = {};
    map[event.term][event.date] = {
      id: event._id || null,
      eventName: event.eventName,
      description: event.description || "",
    };
  });
  return map;
}

function eventMatchesSearch(iso, value) {
  const query = eventSearchQuery.trim().toLowerCase();
  if (!query) return true;

  const d = new Date(`${iso}T00:00:00`);
  const month = Number.isNaN(d.getTime()) ? "" : months[d.getMonth()];
  const day = Number.isNaN(d.getTime()) ? "" : String(d.getDate());
  const haystack = [iso, month, day, value?.eventName || "", value?.description || ""]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

function populateTermSelect() {
  termSelect.innerHTML = "";
  terms.forEach((term) => {
    termSelect.add(new Option(term, term));
  });

  if (!terms.includes(currentTerm)) {
    currentTerm = terms[0] || getDefaultTerm();
  }

  termSelect.value = currentTerm;
  termBadge.textContent = `FY ${currentTerm}`;
}

function renderCalendar() {
  grid.innerHTML = "";
  const years = parseTermYears(currentTerm);
  if (!years) return;

  const events = eventsByTerm[currentTerm] || {};

  fiscalMonths.forEach(({ name, monthIndex, yearOffset }) => {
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
        const dot = document.createElement("span");
        dot.className = "event-dot";
        dot.setAttribute("aria-label", `Event: ${event.eventName}`);
        dayEl.appendChild(dot);

        const tooltip = document.createElement("div");
        tooltip.className = "day-tooltip";
        tooltip.textContent = event.eventName;
        dayEl.appendChild(tooltip);
      }

      daysEl.appendChild(dayEl);
    }

    grid.appendChild(monthCard);
  });
}

function renderEventTable() {
  eventTableBody.innerHTML = "";
  const entries = Object.entries(eventsByTerm[currentTerm] || {})
    .filter(([iso, value]) => eventMatchesSearch(iso, value))
    .sort(([a], [b]) => a.localeCompare(b));

  if (!entries.length) {
    const row = document.createElement("tr");
    const emptyText = eventSearchQuery.trim()
      ? `No events match "${eventSearchQuery.trim()}".`
      : "No events for this term.";
    row.innerHTML = `<td colspan="3" class="sheet-empty">${emptyText}</td>`;
    eventTableBody.appendChild(row);
    return;
  }

  entries.forEach(([iso, value]) => {
    const d = new Date(`${iso}T00:00:00`);
    const month = Number.isNaN(d.getTime()) ? "-" : months[d.getMonth()];
    const day = Number.isNaN(d.getTime()) ? "-" : d.getDate();
    const eventName = value?.eventName || "";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${month}</td>
      <td>${day}</td>
      <td class="event-col" title="${eventName.replace(/"/g, "&quot;")}">${eventName}</td>
    `;
    eventTableBody.appendChild(row);
  });
}

function renderAll() {
  termBadge.textContent = `FY ${currentTerm}`;
  renderCalendar();
  renderEventTable();
}

async function fetchPublicEvents(term = "") {
  const qs = term ? `?term=${encodeURIComponent(term)}` : "";
  const res = await fetch(`/api/calendar/public/events${qs}`);
  if (res.ok) return res.json();

  const token = localStorage.getItem("token");
  if (token) {
    const fallbackRes = await fetch(`/api/calendar/events${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (fallbackRes.ok) return fallbackRes.json();
  }

  throw new Error(`Calendar fetch failed: public=${res.status}`);
}

async function syncCurrentTermEvents() {
  if (!currentTerm) return;
  const events = await fetchPublicEvents(currentTerm);
  const nextMap = {};
  events.forEach((event) => {
    if (!event?.date) return;
    nextMap[event.date] = {
      id: event._id || null,
      eventName: event.eventName || "",
      description: event.description || "",
    };
  });
  eventsByTerm[currentTerm] = nextMap;
}

function loadSnapshotFromLocalStorage() {
  const storedTerms = JSON.parse(localStorage.getItem("pmcfTerms") || "[]");
  const storedEventsByTerm = JSON.parse(localStorage.getItem("pmcfEventsByTerm") || "{}");
  return {
    terms: Array.isArray(storedTerms) ? storedTerms : [],
    eventsByTerm: storedEventsByTerm && typeof storedEventsByTerm === "object" ? storedEventsByTerm : {},
  };
}

async function init() {
  try {
    const events = await fetchPublicEvents();
    eventsByTerm = buildEventMap(events);
    terms = Object.keys(eventsByTerm).sort((a, b) => a.localeCompare(b));
  } catch (error) {
    console.error("Failed to load calendar events", error);
    const snapshot = loadSnapshotFromLocalStorage();
    eventsByTerm = snapshot.eventsByTerm;
    terms = snapshot.terms.length
      ? snapshot.terms
      : Object.keys(eventsByTerm).sort((a, b) => a.localeCompare(b));
  }

  if (!terms.length) {
    currentTerm = getDefaultTerm();
    terms = [currentTerm];
    eventsByTerm[currentTerm] = eventsByTerm[currentTerm] || {};
  } else {
    currentTerm = localStorage.getItem("pmcfCurrentTerm") || terms[0];
    if (!terms.includes(currentTerm)) currentTerm = terms[0];
  }

  populateTermSelect();
  try {
    await syncCurrentTermEvents();
  } catch (error) {
    console.error("Failed to sync selected term", error);
    const snapshot = loadSnapshotFromLocalStorage();
    if (snapshot.eventsByTerm[currentTerm]) {
      eventsByTerm[currentTerm] = snapshot.eventsByTerm[currentTerm];
    }
  }
  renderAll();

  termSelect.addEventListener("change", async () => {
    currentTerm = termSelect.value;
    localStorage.setItem("pmcfCurrentTerm", currentTerm);
    try {
      await syncCurrentTermEvents();
    } catch (error) {
      console.error("Failed to sync selected term", error);
    }
    renderAll();
  });

  eventSearchInput.addEventListener("input", (event) => {
    eventSearchQuery = event.target.value || "";
    renderAll();
  });
}

init();
