document.addEventListener("DOMContentLoaded", () => {
  const MAX_ROWS = 100;
  const token = localStorage.getItem("token");

  const membersBody = document.getElementById("membersBody");
  const memberSearch = document.getElementById("memberSearch");
  const statusFilter = document.getElementById("statusFilter");
  const tableNote = document.getElementById("tableNote");
  const paginationLabel = document.getElementById("paginationLabel");
  const prevPageBtn = document.getElementById("prevPageBtn");
  const nextPageBtn = document.getElementById("nextPageBtn");

  const totalMembersEl = document.getElementById("totalMembers");
  const activeMembersEl = document.getElementById("activeMembers");
  const lastUpdatedEl = document.getElementById("lastUpdated");

  const modal = document.getElementById("memberModal");
  const modalCloseBtn = document.getElementById("modalCloseBtn");
  const modalCancelBtn = document.getElementById("modalCancelBtn");
  const saveEditBtn = document.getElementById("saveEditBtn");

  const editName = document.getElementById("editName");
  const editPhone = document.getElementById("editPhone");
  const editPune = document.getElementById("editPune");
  const editMizoram = document.getElementById("editMizoram");
  const editDob = document.getElementById("editDob");
  const editParentName = document.getElementById("editParentName");
  const editParentContact = document.getElementById("editParentContact");
  const editAwm = document.getElementById("editAwm");
  const editAwmOther = document.getElementById("editAwmOther");
  const editTuna = document.getElementById("editTuna");
  const editStatus = document.getElementById("editStatus");
  const sortFilter = document.getElementById("sortFilter");
  const importFeedback = document.getElementById("importFeedback");
  const bulkImportInput = document.getElementById("bulkImportInput");
  const importCsvBtn = document.getElementById("importCsvBtn");
  const exportCsvBtn = document.getElementById("exportCsvBtn");
  const downloadTemplateBtn = document.getElementById("downloadTemplateBtn");

  let members = [];
  let editingEmail = "";
  let currentPage = 1;

  const authHeaders = (json = false) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (json) headers["Content-Type"] = "application/json";
    return headers;
  };

  const formatDate = (value) => {
    if (!value) return "-";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  const statusText = (value) => (value || "active").toLowerCase();
  const getSortValue = () => sortFilter?.value || "";

  const updateStats = () => {
    const total = members.length;
    const active = members.filter((m) => statusText(m.status) === "active").length;

    if (totalMembersEl) totalMembersEl.textContent = total;
    if (activeMembersEl) activeMembersEl.textContent = active;
    if (lastUpdatedEl) {
      const now = new Date();
      lastUpdatedEl.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
  };

  const normalizeHeader = (value) =>
    String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z]/g, "");

  const headerMap = {
    name: "name",
    email: "email",
    phone: "phone",
    puneaddress: "puneAddress",
    mizoramaddress: "mizoramAddress",
    reason: "reason",
    awmchhan: "reason",
    tunastatus: "tunaStatus",
    dateofbirth: "dateOfBirth",
    dob: "dateOfBirth",
    birthdate: "dateOfBirth",
    parentname: "parentName",
    parentcontact: "parentContact",
    password: "password",
    status: "status"
  };

  // Make `email` optional for CSV import; we'll auto-generate placeholders when missing
  const requiredFields = ["name", "phone", "puneAddress", "mizoramAddress", "reason", "tunaStatus", "password"];

  const displayImportFeedback = (message, success = true) => {
    if (!importFeedback) return;
    importFeedback.textContent = message;
    importFeedback.style.color = success ? "#0f172a" : "#b91c1c";
  };

  const parseCsvText = (text) => {
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!lines.length) return { error: "CSV is empty" };

    const rawHeaders = lines.shift().split(",").map(h => h.trim());
    const headerCells = rawHeaders.map((cell) => {
      const key = normalizeHeader(cell);
      return headerMap[key] || null;
    });

    const hasAllRequired = requiredFields.every((field) => headerCells.includes(field));
    if (!hasAllRequired) {
      return { error: `CSV header must include: ${requiredFields.join(", ")}.` };
    }

    const payloads = lines.map((line) => {
      const values = line.split(",").map((value) => value.trim());
      const record = {};
      headerCells.forEach((key, idx) => {
        if (!key) return; // skip unknown columns
        record[key] = values[idx] || "";
      });
      return record;
    });

    return { payloads };
  };

  const handleImportCsvFile = async (file) => {
    if (!file) {
      displayImportFeedback("Select a CSV file before importing.", false);
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseCsvText(text);
      if (parsed.error) {
        displayImportFeedback(parsed.error, false);
        return;
      }

      let success = 0;
      const failures = [];

      for (const [index, record] of parsed.payloads.entries()) {
        // If email is missing, generate a unique placeholder so the server (which requires email) accepts the record.
        const genEmail = (recIdx) => `imported-${Date.now()}-${recIdx}@pmcf.local`;
        const payload = {
          name: record.name,
          email: record.email || genEmail(index),
          phone: record.phone,
          puneAddress: record.puneAddress,
          mizoramAddress: record.mizoramAddress,
          reason: record.reason,
          // allow tunaStatus to be blank; server can accept empty string
          tunaStatus: (record.tunaStatus || ""),
          // default password for imports if not provided
          password: record.password && record.password.trim() ? record.password : "pmcf@123",
          dateOfBirth: record.dateOfBirth || undefined,
          parentName: record.parentName || undefined,
          parentContact: record.parentContact || undefined
        };

        try {
          const res = await fetch("/api/auth/register", {
            method: "POST",
            headers: authHeaders(true),
            body: JSON.stringify(payload)
          });
          const data = await res.json();
          if (!res.ok) {
            failures.push(`Row ${index + 2}: ${data.msg || "Failed to register"}`);
            continue;
          }

          if (record.status?.toLowerCase() === "inactive") {
            await fetch("/api/member/profile", {
              method: "PUT",
              headers: authHeaders(true),
              body: JSON.stringify({ email: payload.email, status: "inactive" })
            });
          }

          success += 1;
        } catch (err) {
          failures.push(`Row ${index + 2}: Server error`);
        }
      }

      await fetchMembers();
      const summary = `${success} imported${failures.length ? `. Failed: ${failures.join("; ")}` : ""}`;
      displayImportFeedback(summary, failures.length === 0);
    } catch (err) {
      console.error(err);
      displayImportFeedback("Invalid CSV file.", false);
    }
  };

  const escapeCsvValue = (value) => {
    const text = String(value || "");
    if (text.includes(",") || text.includes('"') || text.includes("\n")) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };

  const downloadTemplateCsv = () => {
    const columns = [
      "name",
      "phone",
      "puneAddress",
      "mizoramAddress",
      "reason", // awmChhan
      "tunaStatus",
      "password",
      "dateOfBirth",
      "parentName",
      "parentContact",
      "email",
      "status"
    ];

    const header = columns.join(",");
    const example = [
      "Jane Example",
      "9999999999",
      "123 Pune St",
      "456 Mizoram Rd",
      "Zirlai",
      "Awm mek",
      "pmcf@123",
      "2000-01-01",
      "Parent Example",
      "8888888888",
      "jane@example.com",
      "active"
    ].map(escapeCsvValue).join(",");

    const csv = [header, example].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "pmcf-members-template.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    displayImportFeedback("Template downloaded.");
  };

  const handleExportCsv = () => {
    if (!members.length) {
      displayImportFeedback("No members available to export.", false);
      return;
    }

    const columns = ["name","email","phone","dateOfBirth","parentName","parentContact","puneAddress","mizoramAddress","reason","tunaStatus","status"];
    const header = columns.join(",");
    const rows = members.map((member) =>
      columns
        .map((col) => {
          if (col === "reason") return escapeCsvValue(member.awmChhan);
          if (col === "dateOfBirth") return member.dateOfBirth ? new Date(member.dateOfBirth).toISOString().slice(0,10) : "";
          return escapeCsvValue(member[col]);
        })
        .join(",")
    );

    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "pmcf-members.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    displayImportFeedback("CSV exported successfully.");
  };

  const renderEmpty = (message) => {
    membersBody.innerHTML = `<tr><td colspan="13" style="text-align:center;color:#64748b;">${message}</td></tr>`;
    if (tableNote) tableNote.textContent = message;
    if (paginationLabel) paginationLabel.textContent = "No entries";
    if (prevPageBtn) prevPageBtn.disabled = true;
    if (nextPageBtn) nextPageBtn.disabled = true;
    currentPage = 1;
  };

  const filteredMembers = () => {
    const term = (memberSearch?.value || "").trim().toLowerCase();
    const statusVal = statusFilter?.value || "";

    const filtered = members.filter((m) => {
      const matchesTerm = !term
        || (m.name && m.name.toLowerCase().includes(term))
        || (m.email && m.email.toLowerCase().includes(term))
        || (m.phone && m.phone.toLowerCase().includes(term));

      const matchesStatus = !statusVal || statusText(m.status) === statusVal;
      return matchesTerm && matchesStatus;
    });

    const sortKey = getSortValue();
    if (sortKey === "nameAsc") {
      filtered.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    } else if (sortKey === "nameDesc") {
      filtered.sort((a, b) => String(b.name || "").localeCompare(String(a.name || "")));
    }

    return filtered;
  };

  // Debounce helper for search input
  const debounce = (fn, wait = 250) => {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  };

  // Make table columns draggable (reorderable)
  const makeColumnsDraggable = () => {
    const table = document.querySelector(".table-scroll table");
    if (!table) return;
    const thead = table.querySelector("thead");
    const tbody = table.querySelector("tbody");
    const headers = Array.from(thead.querySelectorAll("th"));

    headers.forEach((th, idx) => {
      th.setAttribute("draggable", "true");
      th.dataset.colIndex = idx;

      th.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", th.dataset.colIndex);
        th.classList.add("dragging");
      });
      th.addEventListener("dragend", () => th.classList.remove("dragging"));

      th.addEventListener("dragover", (e) => {
        e.preventDefault();
        th.classList.add("dragover");
      });
      th.addEventListener("dragleave", () => th.classList.remove("dragover"));

      th.addEventListener("drop", (e) => {
        e.preventDefault();
        th.classList.remove("dragover");
        const fromIndex = Number(e.dataTransfer.getData("text/plain"));
        const toIndex = Number(th.dataset.colIndex);
        if (Number.isNaN(fromIndex) || Number.isNaN(toIndex) || fromIndex === toIndex) return;
        // reorder header
        const headerRow = thead.querySelector("tr");
        const fromTh = headerRow.children[fromIndex];
        const toTh = headerRow.children[toIndex];
        if (!fromTh || !toTh) return;
        if (fromIndex < toIndex) headerRow.insertBefore(fromTh, toTh.nextSibling);
        else headerRow.insertBefore(fromTh, toTh);

        // reorder each row's cells
        Array.from(tbody.querySelectorAll("tr")).forEach((row) => {
          const fromCell = row.children[fromIndex];
          const toCell = row.children[toIndex];
          if (!fromCell || !toCell) return;
          if (fromIndex < toIndex) row.insertBefore(fromCell, toCell.nextSibling);
          else row.insertBefore(fromCell, toCell);
        });

        // refresh data-col-index attrs
        Array.from(headerRow.children).forEach((h, i) => (h.dataset.colIndex = i));
      });
    });
  };

  const updatePaginationControls = (total, startIndex, shownCount) => {
    if (!paginationLabel) return;
    if (total === 0) {
      paginationLabel.textContent = "No entries";
      if (prevPageBtn) prevPageBtn.disabled = true;
      if (nextPageBtn) nextPageBtn.disabled = true;
      return;
    }
    const totalPages = Math.max(1, Math.ceil(total / MAX_ROWS));
    const safeStart = Math.min(startIndex, total - 1);
    const safeCount = shownCount || 0;
    paginationLabel.textContent = `Page ${currentPage} of ${totalPages} · Showing ${safeStart + 1}-${safeStart + safeCount} of ${total}`;
    if (prevPageBtn) prevPageBtn.disabled = currentPage <= 1;
    if (nextPageBtn) nextPageBtn.disabled = currentPage >= totalPages;
  };

  const renderTable = () => {
    if (!membersBody) return;
    const list = filteredMembers();
    if (!list.length) {
      renderEmpty("No members match your filters yet.");
      return;
    }
    const totalPages = Math.max(1, Math.ceil(list.length / MAX_ROWS));
    currentPage = Math.min(currentPage, totalPages);
    currentPage = Math.max(currentPage, 1);
    const startIdx = (currentPage - 1) * MAX_ROWS;
    const limited = list.slice(startIdx, startIdx + MAX_ROWS);

    membersBody.innerHTML = "";

    limited.forEach((m, idx) => {
      const tr = document.createElement("tr");

      const idxCell = document.createElement("td");
      idxCell.textContent = idx + 1;
      tr.appendChild(idxCell);

      const nameCell = document.createElement("td");
      nameCell.textContent = m.name || "-";
      tr.appendChild(nameCell);

      const emailCell = document.createElement("td");
      emailCell.textContent = m.email || "-";
      tr.appendChild(emailCell);

      const phoneCell = document.createElement("td");
      phoneCell.textContent = m.phone || "-";
      tr.appendChild(phoneCell);

      const dobCell = document.createElement("td");
      dobCell.textContent = m.dateOfBirth ? new Date(m.dateOfBirth).toLocaleDateString() : "-";
      tr.appendChild(dobCell);

      const parentNameCell = document.createElement("td");
      parentNameCell.textContent = m.parentName || "-";
      tr.appendChild(parentNameCell);

      const parentContactCell = document.createElement("td");
      parentContactCell.textContent = m.parentContact || "-";
      tr.appendChild(parentContactCell);

      const puneCell = document.createElement("td");
      puneCell.textContent = m.puneAddress || "-";
      tr.appendChild(puneCell);

      const mizoramCell = document.createElement("td");
      mizoramCell.textContent = m.mizoramAddress || "-";
      tr.appendChild(mizoramCell);

      const awmCell = document.createElement("td");
      awmCell.textContent = m.awmChhan || "-";
      tr.appendChild(awmCell);

      const tunaCell = document.createElement("td");
      tunaCell.textContent = m.tunaStatus || "-";
      tr.appendChild(tunaCell);


      const statusCell = document.createElement("td");
      const pill = document.createElement("span");
      const st = statusText(m.status);
      pill.className = `status-pill ${st === "inactive" ? "danger" : "success"}`;
      pill.textContent = st === "inactive" ? "Inactive" : "Active";
      statusCell.appendChild(pill);
      tr.appendChild(statusCell);

      const actionCell = document.createElement("td");
      const editBtn = document.createElement("button");
      editBtn.className = "table-btn-edit";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => openEditModal(m.email));

      const deleteBtn = document.createElement("button");
      deleteBtn.className = "table-btn-danger";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => deleteMember(m.email));

      actionCell.appendChild(editBtn);
      actionCell.appendChild(deleteBtn);
      tr.appendChild(actionCell);

      // add data-labels for responsive stacking
      const headers = ["#","Name","Email","Phone","DOB","Parent Name","Parent Contact","Pune Address","Permanent Address","Awm Chhan","Tuna Status","Status","Action"];
      Array.from(tr.children).forEach((cell, i) => {
        cell.setAttribute('data-label', headers[i] || '');
      });

      membersBody.appendChild(tr);
    });

    if (tableNote) {
      const endNum = startIdx + limited.length;
      tableNote.textContent = `Showing ${startIdx + 1}-${endNum} of ${list.length}`;
    }
    updatePaginationControls(list.length, startIdx, limited.length);
  };

  const fetchMembers = async () => {
    if (!membersBody) return;
    try {
      const res = await fetch("/api/member/all", {
        headers: authHeaders()
      });
      if (!res.ok) throw new Error("Failed to fetch members");
      const data = await res.json();
      members = Array.isArray(data)
        ? data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        : [];
      updateStats();
      renderTable();
    } catch (err) {
      console.error(err);
      renderEmpty("Unable to load members right now.");
    }
  };

  const awmValue = (selectEl, otherEl) => {
    if (!selectEl) return "";
    if (selectEl.value === "Others") {
      return otherEl?.value.trim() || "";
    }
    return selectEl.value;
  };

  const openEditModal = (email) => {
    const current = members.find((m) => m.email === email);
    if (!current) {
      alert("Member not found");
      return;
    }

    editingEmail = email;
    editName.value = current.name || "";
    editPhone.value = current.phone || "";
    if (editDob) editDob.value = current.dateOfBirth ? new Date(current.dateOfBirth).toISOString().slice(0,10) : "";
    if (editParentName) editParentName.value = current.parentName || "";
    if (editParentContact) editParentContact.value = current.parentContact || "";
    editPune.value = current.puneAddress || "";
    editMizoram.value = current.mizoramAddress || "";
    editTuna.value = current.tunaStatus || "Awm mek";
    const reason = current.awmChhan || "";
    const standardReasons = ["Zirlai", "Hnathawk"];
    if (standardReasons.includes(reason)) {
      editAwm.value = reason;
      editAwmOther.value = "";
      editAwmOther.classList.add("hidden");
    } else {
      editAwm.value = "Others";
      editAwmOther.value = reason;
      editAwmOther.classList.remove("hidden");
    }
    editStatus.value = statusText(current.status) === "inactive" ? "inactive" : "active";

    modal.classList.remove("hidden");
    modal.setAttribute("aria-hidden", "false");
  };

  const closeModal = () => {
    modal.classList.add("hidden");
    modal.setAttribute("aria-hidden", "true");
    editingEmail = "";
  };

  const saveEdit = async () => {
    if (!editingEmail) return;
    const payload = {
      email: editingEmail,
      name: editName.value.trim(),
      phone: editPhone.value.trim(),
      puneAddress: editPune.value.trim(),
      mizoramAddress: editMizoram.value.trim(),
      dateOfBirth: editDob?.value || undefined,
      parentName: editParentName?.value || undefined,
      parentContact: editParentContact?.value || undefined,
      awmChhan: awmValue(editAwm, editAwmOther),
      tunaStatus: editTuna.value,
      status: editStatus.value
    };

    if (!payload.name || !payload.phone || !payload.puneAddress || !payload.mizoramAddress || !payload.awmChhan || !payload.tunaStatus) {
      alert("Fill all fields before saving changes.");
      return;
    }

    try {
      const res = await fetch("/api/member/profile", {
        method: "PUT",
        headers: authHeaders(true),
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.msg || "Update failed");
        return;
      }

      closeModal();
      fetchMembers();
    } catch (err) {
      console.error(err);
      alert("Server error while updating member");
    }
  };

  const deleteMember = async (email) => {
    if (!confirm("Delete this member permanently?")) return;
    try {
      const res = await fetch(`/api/member/delete?email=${encodeURIComponent(email)}`, {
        method: "DELETE",
        headers: authHeaders()
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.msg || "Could not delete member");
        return;
      }
      fetchMembers();
    } catch (err) {
      console.error(err);
      alert("Server error while deleting member");
    }
  };

  if (editAwm && editAwmOther) {
    editAwm.addEventListener("change", () => {
      if (editAwm.value === "Others") {
        editAwmOther.classList.remove("hidden");
      } else {
        editAwmOther.classList.add("hidden");
      }
    });
  }

  if (memberSearch) memberSearch.addEventListener("input", () => {
    currentPage = 1;
    debouncedRender();
  });
  if (statusFilter) statusFilter.addEventListener("change", () => {
    currentPage = 1;
    renderTable();
  });
  if (sortFilter) sortFilter.addEventListener("change", () => {
    currentPage = 1;
    renderTable();
  });

  // Wire import button to the hidden file input
  if (importCsvBtn && bulkImportInput) {
    importCsvBtn.addEventListener("click", () => bulkImportInput.click());
  }
  if (downloadTemplateBtn) downloadTemplateBtn.addEventListener('click', downloadTemplateCsv);
  if (bulkImportInput) {
    bulkImportInput.addEventListener("change", () => {
      const file = bulkImportInput.files?.[0];
      handleImportCsvFile(file);
      bulkImportInput.value = "";
    });
  }
  if (exportCsvBtn) exportCsvBtn.addEventListener("click", handleExportCsv);
  if (prevPageBtn) {
    prevPageBtn.addEventListener("click", () => {
      if (currentPage > 1) {
        currentPage -= 1;
        renderTable();
      }
    });
  }
  if (nextPageBtn) {
    nextPageBtn.addEventListener("click", () => {
      currentPage += 1;
      renderTable();
    });
  }
  if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
  if (modalCancelBtn) modalCancelBtn.addEventListener("click", closeModal);
  if (saveEditBtn) saveEditBtn.addEventListener("click", saveEdit);

  // Debounced render helper
  const debouncedRender = debounce(renderTable, 200);

  // Create a clear button for search field for nicer UX
  if (memberSearch) {
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "search-clear-btn";
    clearBtn.textContent = "✕";
    clearBtn.style.marginLeft = "6px";
    clearBtn.addEventListener("click", () => {
      memberSearch.value = "";
      currentPage = 1;
      renderTable();
      memberSearch.focus();
    });
    memberSearch.insertAdjacentElement("afterend", clearBtn);
  }

  // initial fetch and enable draggable columns after render
  const boot = async () => {
    await fetchMembers();
    makeColumnsDraggable();
  };

  boot();
});
