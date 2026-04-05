(function () {
  const yearInput = document.getElementById("sharedYearInput");
  const addYearBtn = document.getElementById("sharedAddYearBtn");
  const yearSelect = document.getElementById("sharedYearSelect");
  const setDefaultBtn = document.getElementById("sharedSetDefaultBtn");
  const deleteYearBtn = document.getElementById("sharedDeleteYearBtn");

  const selectedWrap = document.getElementById("sharedSelectedYearDisplay");
  const selectedText = document.getElementById("sharedSelectedYearText");
  const defaultWrap = document.getElementById("sharedDefaultInfo");
  const defaultText = document.getElementById("sharedDefaultText");
  const notice = document.getElementById("sharedYearNotice");
  const token = localStorage.getItem("token");
  const hideYearFlagsInOptions = document.body.classList.contains("roles-page");

  if (!yearSelect || !setDefaultBtn) return;

  const BASELINE_YEAR = "2025";
  let years = JSON.parse(localStorage.getItem("entriedYears")) || [];
  let selectedYear = localStorage.getItem("defaultYear") || "";

  function publishSelectedYear(year) {
    if (year) localStorage.setItem("adminSelectedYear", year);
    else localStorage.removeItem("adminSelectedYear");
    window.dispatchEvent(new CustomEvent("shared-year-change", { detail: { year: year || "" } }));
  }

  function termLabel(year) {
    return `${year}-${Number.parseInt(year, 10) + 1}`;
  }

  function getAcademicStartYear() {
    const d = new Date();
    const y = d.getFullYear();
    return d.getMonth() >= 6 ? String(y) : String(y - 1);
  }

  async function loadServerYears() {
    try {
      const res = await fetch("/api/admin/activity-years");
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data.years) ? data.years.map((year) => String(year)) : [];
    } catch {
      return [];
    }
  }

  async function persistYear(year) {
    if (!token || !year) return false;
    try {
      const res = await fetch("/api/admin/activity-years", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ year }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async function removeServerYear(year) {
    if (!token || !year) return false;
    try {
      const res = await fetch(`/api/admin/activity-years/${encodeURIComponent(year)}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async function loadServerDefaultYear() {
    if (!token) return "";
    try {
      const res = await fetch("/api/admin/default-year", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status === 204 || !res.ok) return "";
      const data = await res.json();
      return data.year ? String(data.year) : "";
    } catch {
      return "";
    }
  }

  async function persistDefaultYear(year) {
    if (!token || !year) return false;
    try {
      const res = await fetch("/api/admin/default-year", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ year }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  function ensureSeedYears() {
    const defaultYear = localStorage.getItem("defaultYear");
    years = [
      ...new Set([BASELINE_YEAR, getAcademicStartYear(), defaultYear, ...years].filter(Boolean).map(String)),
    ];

    if (!defaultYear) {
      localStorage.setItem("defaultYear", BASELINE_YEAR);
      selectedYear = BASELINE_YEAR;
    }
  }

  function syncDefaultInfo() {
    const defaultYear = localStorage.getItem("defaultYear");
    if (defaultYear && defaultWrap && defaultText) {
      defaultText.textContent = termLabel(defaultYear);
      defaultWrap.style.display = "block";
    } else if (defaultWrap) {
      defaultWrap.style.display = "none";
    }
  }

  function syncDefaultActionState(year) {
    if (!setDefaultBtn) return;
    const defaultYear = localStorage.getItem("defaultYear") || "";
    const isDefault = Boolean(year) && year === defaultYear;
    setDefaultBtn.textContent = isDefault ? "Undefault" : "Default";
    setDefaultBtn.classList.toggle("is-undefault", isDefault);

    if (selectedWrap) {
      selectedWrap.classList.toggle("is-default-year", isDefault);
    }

    if (yearSelect) {
      yearSelect.classList.toggle("is-default-year", isDefault);
    }
  }

  function syncSelectedInfo(year) {
    if (!year) {
      if (selectedWrap) {
        selectedWrap.style.display = "none";
        selectedWrap.classList.remove("is-default-year");
      }
      if (yearSelect) yearSelect.classList.remove("is-default-year");
      syncDefaultActionState("");
      if (notice) notice.style.display = "block";
      return;
    }

    if (selectedText) selectedText.textContent = termLabel(year);
    if (selectedWrap) selectedWrap.style.display = "block";
    syncDefaultActionState(year);
    if (notice) notice.style.display = "none";
    publishSelectedYear(year);
  }

  function renderDropdown() {
    years = [...new Set(years)].sort((a, b) => a.localeCompare(b));
    localStorage.setItem("entriedYears", JSON.stringify(years));

    const defaultYear = localStorage.getItem("defaultYear") || "";
    const active = selectedYear || defaultYear;

    yearSelect.innerHTML =
      '<option value="">-- Choose Year --</option>' +
      years.map((y) => {
        const flags = [];
        if (y === active) flags.push("Selected");
        if (y === defaultYear) flags.push("Default");
        const suffix = hideYearFlagsInOptions || !flags.length ? "" : ` (${flags.join(", ")})`;
        return `<option value="${y}">${termLabel(y)}${suffix}</option>`;
      }).join("");

    if (active && years.includes(active)) {
      yearSelect.value = active;
      selectedYear = active;
      syncSelectedInfo(active);
    } else {
      publishSelectedYear("");
    }

    if (yearInput) yearInput.value = "";

    syncDefaultInfo();
  }

  function parseTerm(input) {
    const match = String(input).trim().match(/^(\d{4})-(\d{4})$/);
    if (!match) return null;

    const start = Number.parseInt(match[1], 10);
    const end = Number.parseInt(match[2], 10);
    if (end !== start + 1) return null;

    return String(start);
  }

  if (addYearBtn && yearInput) {
    addYearBtn.addEventListener("click", async () => {
      const year = parseTerm(yearInput.value);
      if (!year) {
        alert("Use format YYYY-YYYY and continuous term (e.g. 2025-2026)");
        return;
      }

      if (!years.includes(year)) years.push(year);
      await persistYear(year);
      selectedYear = year;
      renderDropdown();
    });
  }

  yearSelect.addEventListener("change", () => {
    const year = yearSelect.value;
    selectedYear = year || "";
    if (yearInput) yearInput.value = "";
    syncSelectedInfo(year);
  });

  setDefaultBtn.addEventListener("click", async () => {
    if (!selectedYear) {
      alert("Select a year first");
      return;
    }

    const currentDefaultYear = localStorage.getItem("defaultYear") || "";
    if (selectedYear === currentDefaultYear) {
      localStorage.removeItem("defaultYear");
      syncDefaultInfo();
      syncSelectedInfo(selectedYear);
      alert(`Removed default year from ${termLabel(selectedYear)}`);
      return;
    }

    localStorage.setItem("defaultYear", selectedYear);
    await persistYear(selectedYear);
    await persistDefaultYear(selectedYear);
    syncDefaultInfo();
    syncSelectedInfo(selectedYear);
    alert(`Default year set: ${termLabel(selectedYear)}`);
  });

  if (deleteYearBtn) {
    deleteYearBtn.addEventListener("click", async () => {
      const targetYear = selectedYear || yearSelect.value || localStorage.getItem("defaultYear");
      if (!targetYear) {
        alert("Select a year first");
        return;
      }

      if (!confirm(`Delete term ${termLabel(targetYear)}?`)) return;

      years = years.filter((y) => y !== targetYear);
      await removeServerYear(targetYear);
      ensureSeedYears();
      years = [...new Set(years)];

      const defaultYear = localStorage.getItem("defaultYear");
      if (!defaultYear || defaultYear === targetYear || !years.includes(defaultYear)) {
        localStorage.setItem("defaultYear", years[0]);
      }

      selectedYear = localStorage.getItem("defaultYear") || years[0] || "";
      renderDropdown();
      alert(`Deleted term ${termLabel(targetYear)}`);
    });
  }

  async function init() {
    const serverYears = await loadServerYears();
    const serverDefaultYear = await loadServerDefaultYear();
    if (serverDefaultYear) {
      localStorage.setItem("defaultYear", serverDefaultYear);
      selectedYear = serverDefaultYear;
    }
    years = [...new Set([...years, ...serverYears].filter(Boolean).map(String))];
    ensureSeedYears();
    renderDropdown();
  }

  init();
})();
