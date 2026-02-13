window.userPermissions = new Set();
window.hasPagePermission = true;
window.canWriteCurrentPage = true;

const storedUser = JSON.parse(localStorage.getItem("user"));

if (!storedUser) {
  window.location.href = "/index.html";
}

document.addEventListener("DOMContentLoaded", () => {
  const user = JSON.parse(localStorage.getItem("user")) || {};
  const rolesMenu = document.getElementById("rolesMenu");
  const readOnlyHint = document.getElementById("readOnlyHint");
  const welcomeName = document.getElementById("welcomeName");
  const welcomeDesignation = document.getElementById("welcomeDesignation");
  const adminUserAvatar = document.getElementById("adminUserAvatar");
  const adminUserName = document.getElementById("adminUserName");
  const adminUserDesignation = document.getElementById("adminUserDesignation");
  const logoutBtn = document.querySelector(".logout");
  const page = window.location.pathname.split("/").pop();

  // 🔑 NORMALIZE ROLE
  const rawRole = user.role || "";
  const normalizedRole = rawRole.toLowerCase().replace(/[^a-z]/g, "");
  const role = normalizedRole;
  const isSuperAdmin = normalizedRole === "superadmin";
  const isAdminRole = normalizedRole.includes("admin");
  const userPermissions = new Set(user.permissions || []);
  const hasActivitiesPermission = userPermissions.has("Activities");
  const onlyReadOnlyMode = userPermissions.has("Read Only") && userPermissions.size === 1;
  const PAGE_PERMISSION_MAP = {
    "admin.html": "Admin Dashboard",
    "add-activity.html": "Activities",
    "add-member.html": "Members",
    "members.html": "Members",
    "inventory.html": "Inventory",
    "calendar.html": "Calendar",
    "finance.html": "Finance Tracer",
    "documents.html": "Documents",
    "hruaitute.html": "Hruaitute",
    "roles.html": "Admin Dashboard"
  };
  const requiredPermission = PAGE_PERMISSION_MAP[page] || "Admin Dashboard";
  const hasPagePermission = isAdminRole || userPermissions.has(requiredPermission);
  const canWriteCurrentPage = hasPagePermission && !onlyReadOnlyMode;
  window.userPermissions = userPermissions;
  window.hasPagePermission = hasPagePermission;
  window.canWriteCurrentPage = canWriteCurrentPage;

  /* ================= DASHBOARD USER INFO ================= */
  const fullName = user.name || "Admin PMCF";
  const designationText = user.designation || "Dashboard Access";
  const formatTerm = (termValue) => {
    const raw = String(termValue || "").trim();
    if (!raw) return "";
    if (/^\d{4}-\d{4}$/.test(raw)) return raw;
    if (/^\d{4}$/.test(raw)) return `${raw}-${Number.parseInt(raw, 10) + 1}`;
    return raw;
  };
  const termText = formatTerm(user.term);
  const subLine = termText ? `${designationText}, ${termText}` : designationText;
  const initial = fullName.charAt(0).toUpperCase();

  if (welcomeName) {
    welcomeName.classList.add("welcome-title-wrap");
    welcomeName.textContent = "";

    const top = document.createElement("span");
    top.className = "welcome-title-top";
    top.textContent = "Welcome,";

    const userLine = document.createElement("span");
    userLine.className = "welcome-user-line";

    const avatar = document.createElement("span");
    avatar.className = "welcome-avatar";
    if (user.photo) {
      avatar.style.backgroundImage = `url(${user.photo})`;
    } else {
      avatar.textContent = initial || "A";
    }

    const nameStrong = document.createElement("strong");
    nameStrong.textContent = fullName;

    userLine.appendChild(avatar);
    userLine.appendChild(nameStrong);
    welcomeName.appendChild(top);
    welcomeName.appendChild(userLine);
  }
  if (welcomeDesignation) {
    welcomeDesignation.textContent = subLine;
    welcomeDesignation.style.display = "block";
  }
  if (adminUserName) {
    adminUserName.textContent = page === "admin.html" ? `Welcome, ${fullName}` : fullName;
  }
  if (adminUserDesignation) {
    adminUserDesignation.textContent = subLine;
  }
  if (adminUserAvatar) {
    adminUserAvatar.textContent = initial || "A";
    if (user.photo) {
      adminUserAvatar.textContent = "";
      adminUserAvatar.style.backgroundImage = `url(${user.photo})`;
    }
  }

  /* ================= SHOW / HIDE ADD ROLE ================= */
  if (rolesMenu) {
    if (isAdminRole) {
      rolesMenu.style.display = "block";
    } else {
      rolesMenu.style.display = "none";
    }
  }

  const showSuperControls = isSuperAdmin || hasActivitiesPermission;
  document.querySelectorAll(".super-admin-only").forEach((el) => {
    el.style.display = showSuperControls ? "" : "none";
  });

  document.querySelectorAll("[data-permission]").forEach((el) => {
    const required = el.dataset.permission;
    if (!required) return;
    const hasAccess = isAdminRole || userPermissions.has(required);
    if (!hasAccess) {
      el.style.display = "none";
      el.dataset.permissionHidden = "true";
    } else {
      el.style.display = "";
      delete el.dataset.permissionHidden;
    }
  });

  document.querySelectorAll('[data-write-only="true"]').forEach((el) => {
    el.style.display = canWriteCurrentPage ? "" : "none";
  });

  if (readOnlyHint) {
    if (!canWriteCurrentPage) {
      readOnlyHint.textContent = hasPagePermission
        ? "You have view-only access for this area."
        : "Editing is disabled for your role on this page.";
      readOnlyHint.style.display = "block";
    } else {
      readOnlyHint.style.display = "none";
    }
  }

  /* ================= BLOCK roles.html ================= */
  if (page === "roles.html" && !isAdminRole) {
    window.location.href = "admin.html";
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login.html";
    });
  }
});
