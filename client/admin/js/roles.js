const token = localStorage.getItem("token");
const userTable = document.getElementById("userTable");
const logoutBtn = document.querySelector(".logout");
const nameInput = document.getElementById("name");
const passwordInput = document.getElementById("password");
const designationTextInput = document.getElementById("designationText");
const hruaituteGroupInput = document.getElementById("hruaituteGroup");
const phoneInput = document.getElementById("phone");
const accessDropdown = document.getElementById("accessDropdown");
const accessPanel = document.getElementById("accessPanel");
const photoInput = document.getElementById("photo");
const photoFileName = document.getElementById("photoFileName");
const createBtn = document.querySelector(".primary-btn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const termRequiredMsg = document.getElementById("termRequiredMsg");

let currentTerm = localStorage.getItem("adminSelectedYear") || localStorage.getItem("defaultYear") || "";
let editingUserId = null;
const usersCache = new Map();

const ACCESS_OPTIONS = [
  "Admin Dashboard",
  "Members",
  "Activities",
  "Calendar",
  "Finance Tracer",
  "Documents",
  "Hruaitute",
  "Inventory",
  "Read Only"
];
const ACCESS_OPTIONS_UI = ACCESS_OPTIONS.filter((item) => item !== "Admin Dashboard");
const MAX_PHOTO_SIZE = 10 * 1024 * 1024;

function authHeaders(json = false) {
  const headers = { Authorization: `Bearer ${token}` };
  if (json) headers["Content-Type"] = "application/json";
  return headers;
}

function updatePhotoFileName() {
  if (!photoFileName) return;
  const fileName = photoInput?.files?.[0]?.name;
  photoFileName.textContent = fileName || "No file selected";
}

function accessCheckboxesMarkup(selected = []) {
  const selectionSet = new Set(Array.isArray(selected) ? selected : [selected]);
  return ACCESS_OPTIONS_UI.map((item) => {
    const checked = selectionSet.has(item) ? "checked" : "";
    return `
      <label class="access-option">
        <input type="checkbox" value="${item}" ${checked}>
        <span>${item}</span>
      </label>
    `;
  }).join("");
}

function getSelectedAccess(panel = accessPanel) {
  if (!panel) return [];
  return Array.from(panel.querySelectorAll("input[type='checkbox']"))
    .filter((input) => input.checked)
    .map((input) => input.value);
}

function updateAccessSummary(selections) {
  if (!accessDropdown) return;
  const label = accessDropdown.querySelector(".access-label");
  const chevron = accessDropdown.querySelector(".chevron");
  if (!label) return;
  const text = selections && selections.length
    ? selections.join(", ")
    : "Select access areas";
  label.textContent = text;
  if (chevron) {
    chevron.textContent = selections && selections.length ? "✓" : "▾";
  }
}

function toggleAccessDropdown(open) {
  if (!accessDropdown || !accessPanel) return;
  const btn = accessDropdown.querySelector(".access-toggle");
  const expanded = btn?.getAttribute("aria-expanded") === "true";
  const shouldOpen = typeof open === "boolean" ? open : !expanded;
  accessPanel.classList.toggle("is-open", shouldOpen);
  if (btn) btn.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
  accessPanel.setAttribute("aria-hidden", shouldOpen ? "false" : "true");
}

function renderAccessCheckboxes() {
  if (!accessPanel) return;
  accessPanel.innerHTML = accessCheckboxesMarkup([]);
  accessPanel.querySelectorAll("input[type='checkbox']").forEach((input) => {
    input.addEventListener("change", () => {
      updateAccessSummary(getSelectedAccess());
    });
  });
  updateAccessSummary([]);
}

function resetAccessSelections() {
  setAccessSelections([]);
}

function setAccessSelections(selected = []) {
  if (!accessPanel) return;
  const allowed = new Set(ACCESS_OPTIONS_UI);
  const normalized = Array.from(new Set((selected || []).filter((perm) => allowed.has(perm))));
  accessPanel.querySelectorAll("input[type='checkbox']").forEach((input) => {
    input.checked = normalized.includes(input.value);
  });
  updateAccessSummary(normalized);
}

function resetFormState() {
  editingUserId = null;
  if (createBtn) createBtn.textContent = "Create User";
  if (cancelEditBtn) cancelEditBtn.style.display = "none";
  if (nameInput) nameInput.value = "";
  if (passwordInput) passwordInput.value = "";
  if (phoneInput) phoneInput.value = "";
  if (designationTextInput) designationTextInput.value = "";
  if (hruaituteGroupInput) hruaituteGroupInput.value = "";
  if (photoInput) photoInput.value = "";
  updatePhotoFileName();
  resetAccessSelections();
}

function enterEditMode(user) {
  if (!user) return;
  editingUserId = user._id;
  if (nameInput) nameInput.value = user.name || "";
  if (phoneInput) phoneInput.value = user.phone || "";
  if (designationTextInput) designationTextInput.value = user.designation || "";
  if (hruaituteGroupInput) hruaituteGroupInput.value = user.hruaituteGroup || "";
  if (passwordInput) passwordInput.value = "";
  setAccessSelections(user.permissions || []);
  if (createBtn) createBtn.textContent = "Save Changes";
  if (cancelEditBtn) cancelEditBtn.style.display = "inline-flex";
  document.querySelector(".panel")?.scrollIntoView({ behavior: "smooth" });
}

function cancelEdit() {
  resetFormState();
}

function renderUsers(users) {
  if (!userTable) return;
  usersCache.clear();
  if (!users.length) {
    userTable.innerHTML =
      '<tr><td colspan="7" style="text-align:center;color:#64748b;">No users created yet for this term.</td></tr>';
    return;
  }
  users.forEach((user) => usersCache.set(user._id, user));
  userTable.innerHTML = users
    .map((u, idx) => `
      <tr data-id="${u._id}">
        <td>${idx + 1}</td>
        <td>
          <img
            class="user-photo"
            src="${u.photo?.url || "../assets/logo.png"}"
            alt="${u.name || "User"}"
          />
        </td>
        <td>${u.name || "-"}</td>
        <td>${u.phone || "-"}</td>
        <td>
          <div>${u.designation || "-"}</div>
          <small class="subtext">${u.hruaituteGroup || ""}</small>
          <small class="subtext">${(Array.isArray(u.permissions) && u.permissions.length) ? u.permissions.filter((p) => p !== "Admin Dashboard").join(", ") : "No access assigned"}</small>
        </td>
        <td>${u.term ? `${u.term}-${Number.parseInt(u.term, 10) + 1}` : "-"}</td>
        <td>
          <button class="table-btn-edit" data-action="edit" data-id="${u._id}">Edit</button>
          <button class="table-btn-danger" data-action="delete" data-id="${u._id}">Delete</button>
        </td>
      </tr>
    `)
    .join("");
}

async function loadUsers() {
  try {
    if (!token) {
      renderUsers([]);
      return;
    }
    const query = currentTerm ? `?term=${encodeURIComponent(currentTerm)}` : "";
    const res = await fetch(`/api/admin/users${query}`, {
      headers: authHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.msg || "Failed to fetch users");
      return;
    }
    renderUsers(Array.isArray(data) ? data : []);
  } catch (err) {
    console.error("LOAD USERS ERROR:", err);
    alert("Server error while fetching users");
  }
}

async function createUser() {
  try {
    const name = nameInput.value.trim();
    const phone = phoneInput.value.trim();
    const password = passwordInput.value;
    const designation = designationTextInput.value.trim();
    const hruaituteGroup = hruaituteGroupInput.value.trim();
    const permissions = getSelectedAccess();
    const photoFile = photoInput.files[0];
    const isCreating = !editingUserId;

    if (!currentTerm) {
      alert("Select year/term first");
      return;
    }

    if (!name || !designation || !phone || !permissions.length) {
      alert("Name, designation, phone, and at least one access area are required");
      return;
    }
    if (isCreating && !password) {
      alert("Password is required when creating a user");
      return;
    }

    if (photoFile && photoFile.size > MAX_PHOTO_SIZE) {
      alert("Profile photo is too large. Maximum size is 10MB.");
      return;
    }

    if (!token) {
      alert("Not authenticated");
      return;
    }

    if (isCreating) {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("password", password);
      formData.append("designation", designation);
      formData.append("hruaituteGroup", hruaituteGroup);
      formData.append("phone", phone);
      formData.append("permissions", JSON.stringify(permissions));
      formData.append("term", currentTerm);
      if (photoFile) {
        formData.append("photo", photoFile);
      }
      const res = await fetch("/api/admin/create-user", {
        method: "POST",
        headers: authHeaders(),
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.msg || "Failed to create user");
        return;
      }
      alert("User created successfully");
    } else {
      const payload = {
        name,
        designation,
        hruaituteGroup,
        phone,
        permissions: JSON.stringify(permissions),
        term: currentTerm,
      };
      if (password) {
        payload.password = password;
      }
      const res = await fetch(`/api/admin/users/${editingUserId}`, {
        method: "PUT",
        headers: authHeaders(true),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.msg || "Failed to update user");
        return;
      }
      alert("User updated successfully");
    }

    resetFormState();
    await loadUsers();
  } catch (err) {
    console.error("CREATE USER ERROR:", err);
    alert("Server error while creating user");
  }
}

async function deleteUser(id) {
  if (!confirm("Delete this user?")) return;
  try {
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.msg || "Failed to delete user");
      return;
    }
    await loadUsers();
  } catch (err) {
    console.error("DELETE USER ERROR:", err);
    alert("Server error while deleting user");
  }
}

function bindTableActions() {
  if (!userTable) return;
  userTable.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.action;
    if (action === "delete") {
      await deleteUser(id);
      return;
    }
    if (action === "edit") {
      const user = usersCache.get(id);
      if (!user) {
        alert("User data not found");
        return;
      }
      enterEditMode(user);
    }
  });
}

function setCreateFormEnabled(enabled) {
  [nameInput, passwordInput, phoneInput, designationTextInput, hruaituteGroupInput, photoInput, createBtn].forEach((el) => {
    if (!el) return;
    el.disabled = !enabled;
  });
  if (accessDropdown) {
    const toggleBtn = accessDropdown.querySelector(".access-toggle");
    if (toggleBtn) toggleBtn.disabled = !enabled;
  }
  if (accessPanel) {
    accessPanel.querySelectorAll("input[type='checkbox']").forEach((input) => {
      input.disabled = !enabled;
    });
  }
  if (termRequiredMsg) {
    termRequiredMsg.style.display = enabled ? "none" : "block";
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  renderAccessCheckboxes();
  resetFormState();
  photoInput?.addEventListener("change", updatePhotoFileName);
  const toggleButton = accessDropdown?.querySelector(".access-toggle");
  if (toggleButton) {
    toggleButton.addEventListener("click", (event) => {
      event.stopPropagation();
      if (!toggleButton.disabled) toggleAccessDropdown();
    });
  }
  if (accessPanel) {
    accessPanel.addEventListener("click", (event) => event.stopPropagation());
  }
  document.addEventListener("click", () => toggleAccessDropdown(false));
  setCreateFormEnabled(Boolean(currentTerm));
  bindTableActions();
  await loadUsers();
});

window.addEventListener("shared-year-change", async (event) => {
  const year = event.detail?.year || "";
  currentTerm = year;
  resetFormState();
  setCreateFormEnabled(Boolean(currentTerm));
  await loadUsers();
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/login.html";
  });
}

window.createUser = createUser;
window.cancelEdit = cancelEdit;
