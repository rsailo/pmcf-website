function getActivityDateValue(item) {
  return item.date || item.createdAt || "";
}

function formatActivityDate(dateStr) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "-";
  const day = d.getDate();
  const suffix = ["th", "st", "nd", "rd"];
  const v = day % 100;
  const ordinal = day + (suffix[(v - 20) % 10] || suffix[v] || suffix[0]);
  const month = d.toLocaleString("en-US", { month: "short" });
  return `${ordinal} ${month}, ${d.getFullYear()}`;
}

async function fetchActivitiesFromApi() {
  const endpoints = ["/api/admin/activities", "http://localhost:5000/api/admin/activities"];
  for (const url of endpoints) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data)) return data;
    } catch (err) {
      // Try next endpoint
    }
  }
  throw new Error("Failed to fetch activities");
}

function createActivityCard(a, index) {
  const img = a.image && a.image.url ? `<img src="${a.image.url}" alt="${a.title}" />` : "";
  const excerpt = a.story ? (a.story.length > 180 ? `${a.story.slice(0, 180)}...` : a.story) : "";
  const dateText = formatActivityDate(getActivityDateValue(a));
  const badge = index === 0 ? '<span class="activity-badge">Latest</span>' : "";
  const author = "Admin";

  return `
    <article class="activity-list-item ${index === 0 ? "featured" : ""}">
      <div class="activity-list-image">
        ${img}
        ${badge}
      </div>
      <div class="activity-list-content">
        <div class="activity-header">
          <h3>${a.title || "Untitled"}</h3>
        </div>
        <div class="activity-meta-row">
          <img src="/assets/logo.png" alt="PMCF" class="date-logo">
          <b class="activity-author">${author}</b>
          <span class="activity-date">${dateText}</span>
        </div>
        <p>${excerpt}</p>
        <a href="#" class="read-more" data-title="${a.title || ""}" data-story="${(a.story || "").replace(/"/g, "&quot;")}">Read More →</a>
      </div>
    </article>
  `;
}

function showActivityModal(title, story) {
  let modal = document.getElementById("activityModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "activityModal";
    modal.className = "activity-modal";
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="modal-content">
      <button class="modal-close" onclick="document.getElementById('activityModal').style.display='none'">&times;</button>
      <h2>${title}</h2>
      <p>${story}</p>
    </div>
  `;
  modal.style.display = "flex";
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.style.display = "none";
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const grid = document.getElementById("activityGrid");
  const yearFilter = document.getElementById("activityYearFilter");
  const countText = document.getElementById("activityCountText");
  if (!grid || !yearFilter || !countText) return;

  try {
    let activities = await fetchActivitiesFromApi();
    activities.sort((a, b) => new Date(getActivityDateValue(b)) - new Date(getActivityDateValue(a)));

    const years = [...new Set(
      activities
        .map((a) => (a.year ? String(a.year) : ""))
        .filter(Boolean)
    )].sort((a, b) => Number(b) - Number(a));

    yearFilter.innerHTML =
      '<option value="all">All Years</option>' +
      years.map((y) => `<option value="${y}">${y}-${Number(y) + 1}</option>`).join("");

    const defaultYear = localStorage.getItem("defaultYear");
    if (defaultYear && years.includes(defaultYear)) {
      yearFilter.value = defaultYear;
    }

    function render() {
      const selectedYear = yearFilter.value;
      const filtered = selectedYear === "all"
        ? activities
        : activities.filter((a) => String(a.year || "") === selectedYear);

      countText.textContent = `${filtered.length} activities`;

      if (!filtered.length) {
        grid.innerHTML = '<p class="no-activities">No activities found for selected year.</p>';
        return;
      }

      grid.innerHTML = filtered.map((a, i) => createActivityCard(a, i)).join("");
      document.querySelectorAll(".read-more").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          showActivityModal(btn.dataset.title || "", btn.dataset.story || "");
        });
      });
    }

    yearFilter.addEventListener("change", render);
    render();
  } catch (err) {
    console.error(err);
    countText.textContent = "0 activities";
    grid.innerHTML = '<p class="error-message">Failed to load activities.</p>';
  }
});
