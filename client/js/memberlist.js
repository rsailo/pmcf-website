let members = [];
const PAGE_SIZE = 100;

document.addEventListener("DOMContentLoaded", () => {
  const tbody = document.querySelector("#memberTable tbody");
  const searchInput = document.getElementById("searchInput");
  const sortSelect = document.getElementById("sortSelect");
  const paginationBar = document.getElementById("paginationBar");
  let currentPage = 1;

  const canonicalizeTunaStatus = (value) => {
    const normalized = String(value || "Awm mek(Present)")
      .trim()
      .toLowerCase()
      .replace(/[^a-z]/g, "");

    if (normalized === "awmtawhloleftpune" || normalized === "awmtawhlo") {
      return "Awm tawh lo(Left Pune)";
    }

    return "Awm mek(Present)";
  };

  /* ================= FETCH MEMBERS ================= */
  async function loadMembers() {
    try {
      const res = await fetch(`/api/member/all?ts=${Date.now()}`, {
        cache: "no-store"
      });

      if (!res.ok) {
        throw new Error("Failed to fetch members");
      }

      const data = await res.json();
      members = Array.isArray(data) ? data.slice() : [];
      renderTable(getFilteredMembers(), 1);

    } catch (err) {
      console.error(err);
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center;color:red;">
            Failed to load members
          </td>
        </tr>
      `;
      if (paginationBar) {
        paginationBar.innerHTML = "";
      }
    }
  }

  /* ================= RENDER TABLE ================= */
  function renderTable(data, page = 1) {
    tbody.innerHTML = "";
    currentPage = page;

    if (data.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center;">
            No members found
          </td>
        </tr>
      `;
      if (paginationBar) {
        paginationBar.innerHTML = "";
      }
      return;
    }

    const totalPages = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
    const safePage = Math.min(Math.max(page, 1), totalPages);
    currentPage = safePage;
    const startIndex = (safePage - 1) * PAGE_SIZE;
    const pageItems = data.slice(startIndex, startIndex + PAGE_SIZE);

    pageItems.forEach((m) => {
      const tr = document.createElement("tr");

      const nameCell = document.createElement("td");
      nameCell.textContent = m.name || "-";
      tr.appendChild(nameCell);

      const phoneCell = document.createElement("td");
      phoneCell.textContent = m.phone || "-";
      tr.appendChild(phoneCell);

      const puneCell = document.createElement("td");
      puneCell.className = "address-cell";
      puneCell.title = m.puneAddress || "-";
      const puneText = document.createElement("span");
      puneText.className = "address-text";
      puneText.textContent = m.puneAddress || "-";
      puneCell.appendChild(puneText);
      tr.appendChild(puneCell);

      const mizoramCell = document.createElement("td");
      mizoramCell.className = "address-cell";
      mizoramCell.title = m.mizoramAddress || "-";
      const mizoramText = document.createElement("span");
      mizoramText.className = "address-text";
      mizoramText.textContent = m.mizoramAddress || "-";
      mizoramCell.appendChild(mizoramText);
      tr.appendChild(mizoramCell);

      const tunaCell = document.createElement("td");
      tunaCell.textContent = canonicalizeTunaStatus(m.tunaStatus);
      tr.appendChild(tunaCell);

      tbody.appendChild(tr);
    });

    renderPagination(data.length, safePage);
  }

  function renderPagination(totalItems, page) {
    if (!paginationBar) return;

    const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));

    if (totalPages <= 1) {
      paginationBar.innerHTML = "";
      return;
    }

    const startRow = (page - 1) * PAGE_SIZE + 1;
    const endRow = Math.min(page * PAGE_SIZE, totalItems);

    paginationBar.innerHTML = `
      <button type="button" class="page-btn" data-page="${page - 1}" ${page === 1 ? "disabled" : ""}>Previous</button>
      <span class="page-status">Showing ${startRow}-${endRow} of ${totalItems}</span>
      <button type="button" class="page-btn" data-page="${page + 1}" ${page === totalPages ? "disabled" : ""}>Next</button>
    `;

    paginationBar.querySelectorAll(".page-btn").forEach((button) => {
      button.addEventListener("click", () => {
        const nextPage = Number(button.dataset.page);
        if (!Number.isFinite(nextPage) || nextPage < 1 || nextPage > totalPages) return;
        renderTable(getFilteredMembers(), nextPage);
      });
    });
  }

  /* ================= APPLY FILTERS ================= */
  function getFilteredMembers() {
    let filtered = [...members];

    // Search by name
    const search = searchInput.value.toLowerCase();
    if (search) {
      filtered = filtered.filter(m =>
        String(m.name || "").toLowerCase().includes(search)
      );
    }

    // Sort
    if (sortSelect.value === "az") {
      filtered.sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortSelect.value === "za") {
      filtered.sort((a, b) => b.name.localeCompare(a.name));
    }

    return filtered;
  }

  function applyFilters() {
    renderTable(getFilteredMembers(), 1);
  }

  /* ================= EVENTS ================= */
  searchInput.addEventListener("input", applyFilters);
  sortSelect.addEventListener("change", applyFilters);

  /* ================= INIT ================= */
  loadMembers();
});
