(function () {
  const grid = document.getElementById("hruaituteGrid");
  const title = document.getElementById("hruaituteTitle");
  const yearSelect = document.getElementById("hruaituteYearSelect");

  const OFFICE_BEARER_PRIORITY = [
    "president",
    "chairman",
    "vice president",
    "vice chairman",
    "general secretary",
    "secretary",
    "assistant secretary",
    "joint secretary",
    "finance secretary",
    "treasurer",
    "music secretary",
    "youth secretary",
    "women secretary",
    "education secretary",
    "prayer secretary"
  ];
  const POSITION_LANES = ["left", "middle", "right"];
  let currentYear = "";

  function termText(year) {
    const startYear = Number.parseInt(year, 10);
    if (Number.isNaN(startYear)) return "";
    return `${startYear}-${startYear + 1}`;
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getInitials(name) {
    const parts = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2);
    if (!parts.length) return "?";
    return parts.map((part) => part.charAt(0).toUpperCase()).join("");
  }

  function normalizeGroupName(value) {
    const raw = String(value || "").trim().toLowerCase();
    if (["office", "office bearer", "office bearers"].includes(raw)) {
      return "Office Bearers";
    }
    if (["executive", "executive committee", "executive committee members", "executive members"].includes(raw)) {
      return "Executive Committee Members";
    }
    return "";
  }

  function resolveGroupName(user) {
    const manualGroup = normalizeGroupName(user?.hruaituteGroup);
    return manualGroup;
  }

  function normalizePositionName(value) {
    const normalized = String(value || "").trim().toLowerCase();
    return POSITION_LANES.includes(normalized) ? normalized : "middle";
  }

  function officeBearerRank(user) {
    const designation = String(user?.designation || "").toLowerCase();
    const foundIndex = OFFICE_BEARER_PRIORITY.findIndex((keyword) => designation.includes(keyword));
    return foundIndex === -1 ? Number.MAX_SAFE_INTEGER : foundIndex;
  }

  function sortCommittee(users, type) {
    return [...users].sort((left, right) => {
      if (type === "office") {
        const rankDelta = officeBearerRank(left) - officeBearerRank(right);
        if (rankDelta !== 0) return rankDelta;
      }

      const designationDelta = String(left.designation || "").localeCompare(String(right.designation || ""));
      if (designationDelta !== 0) return designationDelta;

      return String(left.name || "").localeCompare(String(right.name || ""));
    });
  }

  function renderTitle(term) {
    const formattedTerm = termText(term);
    if (!title) return;
    title.innerHTML = formattedTerm
      ? `Hruaitute <span class="year-fragment">${escapeHtml(formattedTerm)}</span>`
      : "Hruaitute";
  }

  function memberCardMarkup(user) {
    const name = escapeHtml(user?.name || "-");
    const designation = escapeHtml(user?.designation || "Designation not set");
    const phone = escapeHtml(user?.phone || "Phone not set");
    const photoUrl = user?.photo?.url ? escapeHtml(user.photo.url) : "";
    const portraitMarkup = photoUrl
      ? `<img src="${photoUrl}" alt="${name}" draggable="false">`
      : `<div class="hruaitute-fallback">${escapeHtml(getInitials(user?.name))}</div>`;

    return `
      <article class="hruaitute-member-card">
        <div class="hruaitute-portrait">
          ${portraitMarkup}
        </div>
        <div class="hruaitute-member-copy">
          <div class="hruaitute-member-name">${name}</div>
          <div class="hruaitute-member-role">${designation}</div>
          <div class="hruaitute-member-phone">${phone}</div>
        </div>
      </article>
    `;
  }

  function laneMarkup(groupName, position, users) {
    const normalizedPosition = normalizePositionName(position);
    const laneUsers = users.filter((user) => normalizePositionName(user?.hruaitutePosition) === normalizedPosition);

    return `
      <section class="hruaitute-lane" data-group-name="${escapeHtml(groupName)}" data-position="${escapeHtml(normalizedPosition)}">
        <div class="hruaitute-lane-grid">
          ${laneUsers.length ? laneUsers.map(memberCardMarkup).join("") : ""}
        </div>
      </section>
    `;
  }

  function sectionMarkup(sectionTitle, users) {
    const safeTitle = escapeHtml(sectionTitle);
    const sectionKey = safeTitle.toLowerCase().includes("office") ? "office" : "executive";
    const sectionEyebrow = sectionKey === "office" ? "Office Bearers" : "Executive Committee Members";
    return `
      <section class="hruaitute-section" data-section="${sectionKey}">
        <header class="hruaitute-section-header">
          <div class="hruaitute-section-heading">
            <span class="hruaitute-section-eyebrow">${sectionEyebrow}</span>
          </div>
        </header>
        <div class="hruaitute-grid">
          ${POSITION_LANES.map((position) => laneMarkup(sectionTitle, position, users)).join("")}
        </div>
      </section>
    `;
  }

  function renderEmpty(message) {
    if (grid) grid.innerHTML = `<div class="hruaitute-empty">${escapeHtml(message)}</div>`;
  }

  async function fetchDefaultYear() {
    const endpoints = ["/api/admin/public-default-year", "http://localhost:5000/api/admin/public-default-year"];
    for (const url of endpoints) {
      try {
        const res = await fetch(url);
        if (res.status === 204) continue;
        if (!res.ok) continue;
        const data = await res.json();
        const year = String(data?.year || "").trim();
        if (year) return year;
      } catch (error) {
        // Try next endpoint
      }
    }
    return String(localStorage.getItem("defaultYear") || "").trim();
  }

  async function fetchAvailableYears() {
    const endpoints = ["/api/admin/activity-years", "http://localhost:5000/api/admin/activity-years"];
    for (const url of endpoints) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const data = await res.json();
        if (Array.isArray(data?.years)) {
          return data.years.map((year) => String(year || "").trim()).filter(Boolean);
        }
      } catch (error) {
        // Try next endpoint
      }
    }

    try {
      const savedYears = JSON.parse(localStorage.getItem("entriedYears") || "[]");
      return Array.isArray(savedYears) ? savedYears.map((year) => String(year || "").trim()).filter(Boolean) : [];
    } catch (error) {
      return [];
    }
  }

  function renderYearOptions(years, activeYear) {
    if (!yearSelect) return;

    const uniqueYears = [...new Set(years.filter(Boolean))].sort((a, b) => Number(b) - Number(a));
    yearSelect.innerHTML = uniqueYears
      .map((year) => `<option value="${escapeHtml(year)}">${termText(year) || year}</option>`)
      .join("");

    if (activeYear && uniqueYears.includes(activeYear)) {
      yearSelect.value = activeYear;
    } else if (uniqueYears.length) {
      yearSelect.value = uniqueYears[0];
    } else {
      yearSelect.innerHTML = '<option value="">No years</option>';
      yearSelect.value = "";
    }
  }

  async function fetchPublicHruaitute(term) {
    const query = term ? `?term=${encodeURIComponent(term)}` : "";
    const endpoints = [`/api/admin/public-hruaitute${query}`, `http://localhost:5000/api/admin/public-hruaitute${query}`];
    let lastErrorMessage = "Failed to load hruaitute.";

    for (const url of endpoints) {
      try {
        const res = await fetch(url);
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          lastErrorMessage = data.msg || lastErrorMessage;
          continue;
        }

        return {
          ok: true,
          data,
        };
      } catch (error) {
        lastErrorMessage = "Server error while loading hruaitute.";
      }
    }

    return {
      ok: false,
      message: lastErrorMessage,
    };
  }

  async function loadHruaitute() {
    if (!grid) return;

    try {
      const fallbackYear = await fetchDefaultYear();
      const availableYears = await fetchAvailableYears();
      const activeYear = currentYear || fallbackYear || availableYears[0] || "";
      currentYear = activeYear;

      renderYearOptions(availableYears.length ? availableYears : [activeYear], activeYear);
      renderTitle(activeYear);

      const result = await fetchPublicHruaitute(activeYear);
      if (!result.ok) {
        renderEmpty(result.message || "Failed to load hruaitute.");
        return;
      }

      const data = result.data || {};
      const users = Array.isArray(data.users) ? data.users : [];
      const term = data.term || fallbackYear || "";

      renderTitle(term);

      if (!users.length) {
        renderEmpty("No hruaitute archive for the selected year.");
        return;
      }

      const groupedUsers = new Map([
        ["Office Bearers", []],
        ["Executive Committee Members", []]
      ]);

      users.forEach((user) => {
        const groupName = resolveGroupName(user);
        if (groupName && groupedUsers.has(groupName)) {
          groupedUsers.get(groupName).push(user);
        }
      });

      const officeBearers = sortCommittee(groupedUsers.get("Office Bearers") || [], "office");
      const executiveMembers = sortCommittee(groupedUsers.get("Executive Committee Members") || [], "executive");
      grid.innerHTML = [
        sectionMarkup("Office Bearers", officeBearers),
        sectionMarkup("Executive Committee Members", executiveMembers),
      ].join("");
    } catch (error) {
      console.error(error);
      renderEmpty("Server error while loading hruaitute.");
    }
  }

  yearSelect?.addEventListener("change", async () => {
    currentYear = String(yearSelect.value || "").trim();
    await loadHruaitute();
  });

  document.addEventListener("DOMContentLoaded", loadHruaitute);
})();
