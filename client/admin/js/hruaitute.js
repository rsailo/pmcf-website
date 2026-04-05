(function () {
  const token = localStorage.getItem("token");
  const grid = document.getElementById("hruaituteGrid");
  const stats = document.getElementById("hruaituteStats");
  const title = document.getElementById("hruaituteTitle");
  const logoutBtn = document.querySelector(".logout");
  const removeZone = document.getElementById("hruaituteRemoveZone");
  const main = document.querySelector(".hruaitute-page .main");

  let currentTerm = localStorage.getItem("adminSelectedYear") || localStorage.getItem("defaultYear") || "";
  let archiveUsers = [];
  let memberDragState = null;
  let memberDnDBound = false;
  let activeDropTarget = null;
  let activeRemoveTarget = false;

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
  const FIXED_GROUPS = ["Office Bearers", "Executive Committee Members"];
  const UNASSIGNED_GROUP = "Unassigned Members";
  const POSITION_LANES = ["left", "middle", "right"];

  function termText(year) {
    const startYear = Number.parseInt(year, 10);
    if (Number.isNaN(startYear)) return "";
    return `${startYear}-${startYear + 1}`;
  }

  function renderTitle() {
    if (!title) return;
    const formattedTerm = termText(currentTerm);
    title.textContent = formattedTerm ? `Hruaitute ${formattedTerm}` : "Hruaitute";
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
    const raw = String(value || "").trim();
    if (!raw) return "";

    const normalized = raw.toLowerCase();
    if (["office", "office bearer", "office bearers"].includes(normalized)) {
      return "Office Bearers";
    }
    if (["executive", "executive committee", "executive committee members", "executive members"].includes(normalized)) {
      return "Executive Committee Members";
    }
    return "";
  }

  function officeBearerRank(user) {
    const designation = String(user?.designation || "").toLowerCase();
    const foundIndex = OFFICE_BEARER_PRIORITY.findIndex((keyword) => designation.includes(keyword));
    return foundIndex === -1 ? Number.MAX_SAFE_INTEGER : foundIndex;
  }

  function resolveGroupName(user) {
    const manualGroup = normalizeGroupName(user?.hruaituteGroup);
    if (manualGroup) return manualGroup;
    return UNASSIGNED_GROUP;
  }

  function normalizePositionName(value) {
    const normalized = String(value || "").trim().toLowerCase();
    return POSITION_LANES.includes(normalized) ? normalized : "middle";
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

  function renderStats(officeBearers, executiveMembers, totalMembers = officeBearers.length + executiveMembers.length) {
    if (!stats) return;
    const items = [
      { label: "OB", value: officeBearers.length },
      { label: "ECM", value: executiveMembers.length },
      { label: "Total", value: totalMembers }
    ];

    stats.innerHTML = items
      .map(
        (item) => `
          <article class="hruaitute-stat">
            <strong>${item.value}</strong>
            <span>${item.label}</span>
          </article>
        `
      )
      .join("");
  }

  function memberCardMarkup(user) {
    const name = escapeHtml(user?.name || "-");
    const designation = escapeHtml(user?.designation || "Designation not set");
    const phone = escapeHtml(user?.phone || "Phone not set");
    const photoUrl = user?.photo?.url ? escapeHtml(user.photo.url) : "";
    const currentGroup = resolveGroupName(user);
    const portraitMarkup = photoUrl
      ? `<img src="${photoUrl}" alt="${name}" draggable="false">`
      : `<div class="hruaitute-fallback">${escapeHtml(getInitials(user?.name))}</div>`;

    return `
      <article class="hruaitute-member-card" data-user-id="${escapeHtml(user?._id || "")}" data-position="${escapeHtml(normalizePositionName(user?.hruaitutePosition))}">
        <div class="hruaitute-member-actions">
          <select class="hruaitute-member-action" data-user-id="${escapeHtml(user?._id || "")}" aria-label="Move ${name}">
            <option value="">Options</option>
            <option value="Office Bearers" ${currentGroup === "Office Bearers" ? "selected" : ""}>Move to Office Bearers</option>
            <option value="Executive Committee Members" ${currentGroup === "Executive Committee Members" ? "selected" : ""}>Move to Executive Committee Members</option>
            <option value="__unassign__">Move to Unassigned</option>
            <option value="__delete__">Delete permanently</option>
          </select>
        </div>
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
    const safeGroupName = escapeHtml(groupName);
    const normalizedPosition = normalizePositionName(position);
    const laneUsers = users.filter((user) => normalizePositionName(user?.hruaitutePosition) === normalizedPosition);

    return `
      <section class="hruaitute-lane" data-group-name="${safeGroupName}" data-position="${escapeHtml(normalizedPosition)}">
        <div class="hruaitute-lane-grid" data-group-name="${safeGroupName}" data-position="${escapeHtml(normalizedPosition)}">
          ${laneUsers.length ? laneUsers.map(memberCardMarkup).join("") : ""}
        </div>
      </section>
    `;
  }

  function sectionMarkup(sectionTitle, users) {
    const safeTitle = escapeHtml(sectionTitle);
    const sectionEyebrow = safeTitle.toLowerCase().includes("office") ? "Office Bearer" : safeTitle.toLowerCase().includes("executive") ? "Executive Committee" : safeTitle;
    const bodyMarkup = `
      <div class="hruaitute-grid" data-group-name="${safeTitle}">
        ${POSITION_LANES.map((position) => laneMarkup(sectionTitle, position, users)).join("")}
      </div>
    `;

    return `
      <section class="hruaitute-section" data-group-name="${safeTitle}">
        <header class="hruaitute-section-header">
          <div class="hruaitute-section-heading">
            <span class="hruaitute-section-eyebrow">${escapeHtml(sectionEyebrow)}</span>
          </div>
        </header>
        ${bodyMarkup}
      </section>
    `;
  }

  function renderEmpty(message) {
    archiveUsers = [];
    if (stats) stats.innerHTML = "";
    if (grid) {
      grid.innerHTML = `<div class="hruaitute-empty">${escapeHtml(message)}</div>`;
    }
  }

  function clearSectionDropTargets() {
    if (!grid) return;
    grid.querySelectorAll(".hruaitute-section, .hruaitute-lane, .hruaitute-lane-grid").forEach((node) => {
      node.classList.remove("is-drop-target");
    });
    if (removeZone) removeZone.classList.remove("is-drop-target");
    activeDropTarget = null;
    activeRemoveTarget = false;
  }

  function setMemberDragUi(isDragging) {
    if (main) {
      main.classList.toggle("is-dragging-member", Boolean(isDragging));
    }
  }

  async function moveUserByAction(userId, actionValue) {
    if (!userId || !actionValue) return;
    const user = archiveUsers.find((entry) => entry._id === userId);
    if (!user) return;

    if (actionValue === "__delete__") {
      const confirmed = window.confirm(`Delete ${user.name || "this member"} permanently from Hruaitute data?`);
      if (!confirmed) {
        await loadArchive();
        return;
      }

      try {
        const res = await fetch(`/api/admin/hruaitute/${userId}`, {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.msg || "Failed to delete member");
        }
        await loadArchive();
      } catch (error) {
        console.error(error);
        alert(error.message || "Failed to delete member");
      }
      return;
    }

    if (actionValue === "__unassign__") {
      try {
        await updateUserPlacement(userId, UNASSIGNED_GROUP, "middle");
        await loadArchive();
      } catch (error) {
        console.error(error);
        alert(error.message || "Failed to move member");
      }
      return;
    }

    const nextGroup = actionValue;
    const nextPosition = resolveGroupName(user) === nextGroup
      ? normalizePositionName(user?.hruaitutePosition)
      : "middle";

    try {
      await updateUserPlacement(userId, nextGroup, nextPosition);
      await loadArchive();
    } catch (error) {
      console.error(error);
      alert(error.message || "Failed to move member");
    }
  }

  function bindMemberActions() {
    if (!grid) return;

    grid.querySelectorAll(".hruaitute-member-action").forEach((select) => {
      select.addEventListener("pointerdown", (event) => {
        event.stopPropagation();
      });

      select.addEventListener("change", async (event) => {
        const userId = event.currentTarget.dataset.userId;
        const actionValue = event.currentTarget.value;
        await moveUserByAction(userId, actionValue);
      });
    });
  }

  async function updateUserPlacement(userId, nextGroup, nextPosition) {
    const user = archiveUsers.find((entry) => entry._id === userId);
    if (!user) return;

    const normalizedPosition = normalizePositionName(nextPosition);
    if (resolveGroupName(user) === nextGroup && normalizePositionName(user?.hruaitutePosition) === normalizedPosition) {
      return;
    }

    const res = await fetch(`/api/admin/hruaitute/${userId}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        hruaituteGroup: nextGroup === "Unassigned Members" ? "" : nextGroup,
        hruaitutePosition: normalizedPosition,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.msg || "Failed to move member");
    }
  }

  function bindMemberDnD() {
    if (!grid) return;

    const getRemoveZoneFromPoint = (clientX, clientY) => {
      const element = document.elementFromPoint(clientX, clientY);
      const zone = element?.closest("#hruaituteRemoveZone");
      return zone === removeZone ? zone : null;
    };

    const getDropZoneFromPoint = (clientX, clientY) => {
      const element = document.elementFromPoint(clientX, clientY);
      const dropZone = element?.closest(".hruaitute-lane-grid");
      return dropZone && grid.contains(dropZone) ? dropZone : null;
    };

    const finishMemberDrag = async (clientX, clientY) => {
      if (!memberDragState) return;

      const { userId, card } = memberDragState;
      const dropZone = activeDropTarget || getDropZoneFromPoint(clientX, clientY);
      const removeDropZone = activeRemoveTarget ? removeZone : getRemoveZoneFromPoint(clientX, clientY);
      const targetGroup = removeDropZone ? UNASSIGNED_GROUP : dropZone?.dataset.groupName || "";
      const targetPosition = removeDropZone ? "middle" : dropZone?.dataset.position || "middle";

      if (card) {
        card.classList.remove("is-dragging");
        card.style.transform = "";
        card.style.zIndex = "";
      }

      setMemberDragUi(false);
      clearSectionDropTargets();
      memberDragState = null;

      if (!userId || !targetGroup) return;

      try {
        await updateUserPlacement(userId, targetGroup, targetPosition);
        await loadArchive();
      } catch (error) {
        console.error(error);
        alert(error.message || "Failed to move member");
      }
    };

    grid.querySelectorAll(".hruaitute-member-card").forEach((card) => {
      card.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        if (event.target.closest(".hruaitute-member-actions")) return;
        const userId = card.dataset.userId;
        if (!userId) return;

        memberDragState = {
          userId,
          card,
          startX: event.clientX,
          startY: event.clientY,
        };

        setMemberDragUi(true);
        card.classList.add("is-dragging");
        card.style.zIndex = "12";
        event.preventDefault();
      });
    });

    if (memberDnDBound) return;
    memberDnDBound = true;

    document.addEventListener("pointermove", (event) => {
      if (!memberDragState) return;

      const { card, startX, startY } = memberDragState;
      if (!card) return;

      const deltaX = event.clientX - startX;
      const deltaY = event.clientY - startY;
      card.style.transform = `translate(${deltaX}px, ${deltaY}px)`;

      clearSectionDropTargets();
      const dropZone = getDropZoneFromPoint(event.clientX, event.clientY);
      const removeDropZone = getRemoveZoneFromPoint(event.clientX, event.clientY);
      activeDropTarget = dropZone;
      activeRemoveTarget = Boolean(removeDropZone);
      const section = dropZone?.closest(".hruaitute-section");
      const lane = dropZone?.closest(".hruaitute-lane");
      if (section) section.classList.add("is-drop-target");
      if (lane) lane.classList.add("is-drop-target");
      if (dropZone) dropZone.classList.add("is-drop-target");
      if (removeDropZone) removeDropZone.classList.add("is-drop-target");
    });

    document.addEventListener("pointerup", async (event) => {
      await finishMemberDrag(event.clientX, event.clientY);
    });

    document.addEventListener("pointercancel", async (event) => {
      await finishMemberDrag(event.clientX, event.clientY);
    });
  }

  async function loadArchive() {
    if (!grid) return;
    renderTitle();

    if (!token) {
      renderEmpty("Not authenticated.");
      return;
    }

    if (!currentTerm) {
      renderEmpty("Select a term from the sidebar to load the archive.");
      return;
    }

    try {
      const res = await fetch(`/api/admin/hruaitute?term=${encodeURIComponent(currentTerm)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const raw = await res.text();
      let data = {};
      if (raw) {
        try {
          data = JSON.parse(raw);
        } catch {
          data = { msg: raw };
        }
      }
      if (!res.ok) {
        renderEmpty(data.msg || "Failed to load archive.");
        return;
      }

      const users = Array.isArray(data.users) ? data.users : [];

      if (!Array.isArray(users) || !users.length) {
        renderEmpty("No hruaitute archive for this term.");
        return;
      }

      archiveUsers = users;

      const groupedUsers = new Map();
      FIXED_GROUPS.forEach((groupName) => groupedUsers.set(groupName, []));
      groupedUsers.set(UNASSIGNED_GROUP, []);

      users.forEach((user) => {
        const groupName = resolveGroupName(user);
        groupedUsers.get(groupName).push(user);
      });

      if (!groupedUsers.size) {
        renderStats([], [], 0);
        renderEmpty("No people found for this term.");
        return;
      }

      const officeBearers = sortCommittee(groupedUsers.get("Office Bearers") || [], "office");
      const executiveMembers = sortCommittee(groupedUsers.get("Executive Committee Members") || [], "executive");
      const unassignedMembers = sortCommittee(groupedUsers.get(UNASSIGNED_GROUP) || [], "executive");
      groupedUsers.set("Office Bearers", officeBearers);
      groupedUsers.set("Executive Committee Members", executiveMembers);
      groupedUsers.set(UNASSIGNED_GROUP, unassignedMembers);

      const orderedGroups = ["Office Bearers", "Executive Committee Members", UNASSIGNED_GROUP];

      renderStats(officeBearers, executiveMembers, users.length);

      grid.innerHTML = orderedGroups
        .map((groupName) => {
          const members = groupedUsers.get(groupName) || [];
          return sectionMarkup(groupName, members);
        })
        .join("");

      bindMemberActions();
      bindMemberDnD();
    } catch (err) {
      console.error(err);
      renderEmpty("Server error while loading archive.");
    }
  }

  window.addEventListener("shared-year-change", async (event) => {
    currentTerm = event.detail?.year || "";
    renderTitle();
    await loadArchive();
  });

  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login.html";
    });
  }

  renderTitle();
  loadArchive();
})();
