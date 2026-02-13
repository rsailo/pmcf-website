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
    }
  }

  function syncSelectedInfo(year) {
    if (!selectedWrap || !selectedText) return;

    if (!year) {
      selectedWrap.style.display = "none";
      if (notice) notice.style.display = "block";
      return;
    }

    selectedText.textContent = termLabel(year);
    selectedWrap.style.display = "block";
    if (notice) notice.style.display = "none";
    publishSelectedYear(year);
  }

  function renderDropdown() {
    years = [...new Set(years)].sort((a, b) => a.localeCompare(b));
    localStorage.setItem("entriedYears", JSON.stringify(years));

    yearSelect.innerHTML =
      '<option value="">-- Choose --</option>' +
      years.map((y) => `<option value="${y}">${termLabel(y)}</option>`).join("");

    const defaultYear = localStorage.getItem("defaultYear");
    const active = selectedYear || defaultYear;

    if (active && years.includes(active)) {
      yearSelect.value = active;
      if (yearInput) yearInput.value = termLabel(active);
      selectedYear = active;
      syncSelectedInfo(active);
    } else {
      publishSelectedYear("");
    }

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
    addYearBtn.addEventListener("click", () => {
      const year = parseTerm(yearInput.value);
      if (!year) {
        alert("Use format YYYY-YYYY and continuous term (e.g. 2025-2026)");
        return;
      }

      if (!years.includes(year)) years.push(year);
      selectedYear = year;
      renderDropdown();
    });
  }

  yearSelect.addEventListener("change", () => {
    const year = yearSelect.value;
    selectedYear = year || "";
    if (year && yearInput) yearInput.value = termLabel(year);
    syncSelectedInfo(year);
  });

  setDefaultBtn.addEventListener("click", () => {
    if (!selectedYear) {
      alert("Select a year first");
      return;
    }

    localStorage.setItem("defaultYear", selectedYear);
    syncDefaultInfo();
    alert(`Default year set: ${termLabel(selectedYear)}`);
  });

  if (deleteYearBtn) {
    deleteYearBtn.addEventListener("click", () => {
      const targetYear = selectedYear || yearSelect.value || localStorage.getItem("defaultYear");
      if (!targetYear) {
        alert("Select a year first");
        return;
      }

      if (!confirm(`Delete term ${termLabel(targetYear)}?`)) return;

      years = years.filter((y) => y !== targetYear);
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

  ensureSeedYears();
  renderDropdown();
})();
