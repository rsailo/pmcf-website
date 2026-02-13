(function () {
  const token = localStorage.getItem("token");
  const grid = document.getElementById("hruaituteGrid");
  const termLabel = document.getElementById("hruaituteTermLabel");
  const logoutBtn = document.querySelector(".logout");

  let currentTerm = localStorage.getItem("adminSelectedYear") || localStorage.getItem("defaultYear") || "";

  function termText(year) {
    return `${year}-${Number.parseInt(year, 10) + 1}`;
  }

  async function loadArchive() {
    if (!grid) return;

    if (!token) {
      grid.innerHTML = '<p style="color:#64748b;">Not authenticated.</p>';
      return;
    }

    if (!currentTerm) {
      if (termLabel) termLabel.textContent = "Select a term to view archive.";
      grid.innerHTML = '<p style="color:#64748b;">No term selected.</p>';
      return;
    }

    if (termLabel) termLabel.textContent = `Archive for ${termText(currentTerm)}`;

    try {
      const res = await fetch(`/api/admin/users?term=${encodeURIComponent(currentTerm)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const users = await res.json();
      if (!res.ok) {
        grid.innerHTML = `<p style="color:#ef4444;">${users.msg || "Failed to load archive."}</p>`;
        return;
      }

      if (!Array.isArray(users) || !users.length) {
        grid.innerHTML = '<p style="color:#64748b;">No hruaitute archive for this term.</p>';
        return;
      }

      grid.innerHTML = users
        .map(
          (u) => `
          <article class="hruaitute-card">
            <img src="${u.photo?.url || "../assets/logo.png"}" alt="${u.name || "Hruaitute"}">
            <h4>${u.name || "-"}</h4>
            <p>${u.designation || "-"}</p>
          </article>
        `
        )
        .join("");
    } catch (err) {
      console.error(err);
      grid.innerHTML = '<p style="color:#ef4444;">Server error while loading archive.</p>';
    }
  }

  window.addEventListener("shared-year-change", async (event) => {
    currentTerm = event.detail?.year || "";
    await loadArchive();
  });

  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login.html";
    });
  }

  loadArchive();
})();
