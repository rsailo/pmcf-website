let members = [];

document.addEventListener("DOMContentLoaded", () => {
  const tbody = document.querySelector("#memberTable tbody");
  const searchInput = document.getElementById("searchInput");
  const sortSelect = document.getElementById("sortSelect");
  const awmFilter = document.getElementById("awmFilter");
  const statusFilter = document.getElementById("statusFilter");

  /* ================= FETCH MEMBERS ================= */
  async function loadMembers() {
    try {
      const res = await fetch("/api/member/all");

      if (!res.ok) {
        throw new Error("Failed to fetch members");
      }

      members = await res.json();
      renderTable(members);

    } catch (err) {
      console.error(err);
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align:center;color:red;">
            Failed to load members
          </td>
        </tr>
      `;
    }
  }

  /* ================= RENDER TABLE ================= */
  function renderTable(data) {
    tbody.innerHTML = "";

    if (data.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align:center;">
            No members found
          </td>
        </tr>
      `;
      return;
    }

    data.forEach((m, i) => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>${i + 1}</td>
        <td>${m.name || '-'}</td>
        <td>${m.email || '-'}</td>
        <td>${m.phone || '-'}</td>
        <td>${m.puneAddress || '-'}</td>
        <td>${m.mizoramAddress || '-'}</td>
        <td>${m.awmChhan || '-'}</td>
        <td>${m.tunaStatus || '-'}</td>
        <td>${m.createdAt ? new Date(m.createdAt).toLocaleDateString() : '-'}</td>
      `;

      tbody.appendChild(tr);
    });
  }

  /* ================= APPLY FILTERS ================= */
  function applyFilters() {
    let filtered = [...members];

    // Search by name
    const search = searchInput.value.toLowerCase();
    if (search) {
      filtered = filtered.filter(m =>
        m.name.toLowerCase().includes(search)
      );
    }

    // Filter by Awm chhan
    if (awmFilter.value) {
      filtered = filtered.filter(m =>
        awmFilter.value === "Others"
          ? !["Zirlai", "Hnathawk"].includes(m.awmChhan)
          : m.awmChhan === awmFilter.value
      );
    }

    // Filter by Tuna Status
    if (statusFilter.value) {
      filtered = filtered.filter(m =>
        m.tunaStatus === statusFilter.value
      );
    }

    // Sort
    if (sortSelect.value === "az") {
      filtered.sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortSelect.value === "za") {
      filtered.sort((a, b) => b.name.localeCompare(a.name));
    }

    renderTable(filtered);
  }

  /* ================= EVENTS ================= */
  searchInput.addEventListener("input", applyFilters);
  sortSelect.addEventListener("change", applyFilters);
  awmFilter.addEventListener("change", applyFilters);
  statusFilter.addEventListener("change", applyFilters);

  /* ================= INIT ================= */
  loadMembers();
});
