const DRIVE_STATE_KEY = "pmcfDriveStateV1";
const DRIVE_FOLDER_KEY = "pmcfDriveCurrentFolderV1";
const DRIVE_VIEW_KEY = "pmcfDriveViewV1";
const DRIVE_DB_NAME = "pmcfDriveDB";
const DRIVE_DB_STORE = "fileBlobs";
const ROOT_ID = "root";

const defaultState = {
  folders: [{ id: ROOT_ID, name: "My Drive", parentId: null, createdAt: Date.now() }],
  files: []
};

const user = JSON.parse(localStorage.getItem("user") || "{}");
const isExecutive = String(user.designation || "").toLowerCase().includes("executive");

let driveState = loadState();
let currentFolderId = localStorage.getItem(DRIVE_FOLDER_KEY) || ROOT_ID;
let viewMode = localStorage.getItem(DRIVE_VIEW_KEY) === "list" ? "list" : "grid";
let searchTerm = "";
let sortMode = "name-asc";
const selectedItems = new Set();

const driveGrid = document.getElementById("driveGrid");
const emptyStateEl = document.getElementById("driveEmptyState");
const breadcrumbEl = document.getElementById("breadcrumb");
const newFolderInput = document.getElementById("newFolderInput");
const createFolderBtn = document.getElementById("createFolderBtn");
const fileUploadInput = document.getElementById("fileUploadInput");
const upFolderBtn = document.getElementById("upFolderBtn");
const searchInput = document.getElementById("driveSearchInput");
const sortSelect = document.getElementById("driveSortSelect");
const gridViewBtn = document.getElementById("gridViewBtn");
const listViewBtn = document.getElementById("listViewBtn");
const selectionBar = document.getElementById("selectionBar");
const selectionCount = document.getElementById("selectionCount");
const clearSelectionBtn = document.getElementById("clearSelectionBtn");
const deleteSelectedBtn = document.getElementById("deleteSelectedBtn");
const statsFolders = document.getElementById("statsFolders");
const statsFiles = document.getElementById("statsFiles");

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(DRIVE_STATE_KEY));
    if (!saved || !Array.isArray(saved.folders) || !Array.isArray(saved.files)) {
      return { folders: [...defaultState.folders], files: [] };
    }
    if (!saved.folders.some((f) => f.id === ROOT_ID)) {
      saved.folders.unshift({ id: ROOT_ID, name: "My Drive", parentId: null, createdAt: Date.now() });
    }
    return saved;
  } catch {
    return { folders: [...defaultState.folders], files: [] };
  }
}

function saveState() {
  localStorage.setItem(DRIVE_STATE_KEY, JSON.stringify(driveState));
}

function uid(prefix) {
  if (window.crypto && window.crypto.randomUUID) return `${prefix}_${window.crypto.randomUUID()}`;
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function ensureCurrentFolder() {
  const exists = driveState.folders.some((f) => f.id === currentFolderId);
  if (!exists) {
    currentFolderId = ROOT_ID;
    localStorage.setItem(DRIVE_FOLDER_KEY, currentFolderId);
  }
}

function folderById(id) {
  return driveState.folders.find((f) => f.id === id);
}

function getCurrentFolder() {
  return folderById(currentFolderId) || folderById(ROOT_ID);
}

function formatBytes(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sortItems(items) {
  const sorted = [...items];
  sorted.sort((a, b) => {
    let base = 0;
    if (sortMode === "name-asc" || sortMode === "name-desc") {
      base = a.name.localeCompare(b.name);
    } else if (sortMode === "date-asc" || sortMode === "date-desc") {
      base = (a.createdAt || 0) - (b.createdAt || 0);
    } else if (sortMode === "size-asc" || sortMode === "size-desc") {
      base = (a.size || 0) - (b.size || 0);
    }
    if (sortMode.endsWith("desc")) base *= -1;
    if (base === 0) {
      if (a.kind === "folder" && b.kind === "file") return -1;
      if (a.kind === "file" && b.kind === "folder") return 1;
    }
    return base;
  });
  return sorted;
}

function visibleItemsForCurrentFolder() {
  const folders = driveState.folders
    .filter((f) => f.parentId === currentFolderId)
    .map((f) => ({
      id: f.id,
      kind: "folder",
      name: f.name,
      createdAt: f.createdAt,
      size: 0,
      folderCount: driveState.folders.filter((x) => x.parentId === f.id).length,
      fileCount: driveState.files.filter((x) => x.parentId === f.id).length
    }));

  const files = driveState.files
    .filter((f) => f.parentId === currentFolderId)
    .map((f) => ({
      id: f.id,
      kind: "file",
      name: f.name,
      createdAt: f.createdAt,
      size: f.size,
      type: f.type
    }));

  let merged = [...folders, ...files];
  const term = searchTerm.trim().toLowerCase();
  if (term) {
    merged = merged.filter((item) => item.name.toLowerCase().includes(term));
  }
  return sortItems(merged);
}

function renderStats() {
  const allFolders = driveState.folders.filter((f) => f.id !== ROOT_ID).length;
  const allFiles = driveState.files.length;
  if (statsFolders) statsFolders.textContent = `${allFolders} folders`;
  if (statsFiles) statsFiles.textContent = `${allFiles} files`;
}

function renderSelectionBar() {
  const count = selectedItems.size;
  if (!selectionBar || !selectionCount) return;
  selectionBar.style.display = count ? "flex" : "none";
  selectionCount.textContent = `${count} selected`;
}

function renderBreadcrumb() {
  const chain = [];
  let ptr = getCurrentFolder();
  while (ptr) {
    chain.unshift(ptr);
    ptr = ptr.parentId ? folderById(ptr.parentId) : null;
  }

  breadcrumbEl.innerHTML = "";
  chain.forEach((folder, index) => {
    const btn = document.createElement("button");
    btn.className = "crumb-btn";
    btn.type = "button";
    btn.textContent = folder.name;
    btn.addEventListener("click", () => {
      currentFolderId = folder.id;
      localStorage.setItem(DRIVE_FOLDER_KEY, currentFolderId);
      selectedItems.clear();
      render();
    });
    breadcrumbEl.appendChild(btn);
    if (index < chain.length - 1) {
      const sep = document.createElement("span");
      sep.className = "crumb-sep";
      sep.textContent = "/";
      breadcrumbEl.appendChild(sep);
    }
  });
}

function itemIcon(item) {
  if (item.kind === "folder") return "📁";
  if (item.type && item.type.startsWith("image/")) return "🖼️";
  if (item.type === "application/pdf") return "📕";
  return "📄";
}

function render() {
  ensureCurrentFolder();
  renderStats();
  renderBreadcrumb();
  renderSelectionBar();

  driveGrid.classList.toggle("drive-list", viewMode === "list");
  if (gridViewBtn) gridViewBtn.classList.toggle("active", viewMode === "grid");
  if (listViewBtn) listViewBtn.classList.toggle("active", viewMode === "list");

  const items = visibleItemsForCurrentFolder();
  driveGrid.innerHTML = "";
  emptyStateEl.style.display = items.length ? "none" : "block";
  if (!items.length) return;

  items.forEach((item) => {
    const itemKey = `${item.kind}:${item.id}`;
    const selected = selectedItems.has(itemKey);
    const meta =
      item.kind === "folder"
        ? `${item.folderCount} folders, ${item.fileCount} files`
        : `${formatBytes(item.size || 0)} · ${new Date(item.createdAt).toLocaleDateString()}`;

    const card = document.createElement("article");
    card.className = `drive-item${selected ? " selected" : ""}`;
    card.innerHTML = `
      <input class="drive-item-check" type="checkbox" data-select-item="${itemKey}" ${selected ? "checked" : ""}>
      <div class="drive-item-top">
        <span class="drive-icon">${itemIcon(item)}</span>
        <div>
          <h4 class="drive-title">${escapeHtml(item.name)}</h4>
          <p class="drive-meta">${escapeHtml(meta)}</p>
        </div>
      </div>
      <div class="drive-actions">
        ${
          item.kind === "folder"
            ? `<button class="btn-open" type="button" data-open-folder="${item.id}">Open</button>`
            : `
              <button class="btn-view" type="button" data-view-file="${item.id}">View</button>
              <button class="btn-download" type="button" data-download-file="${item.id}">Download</button>
            `
        }
        ${
          isExecutive
            ? ""
            : `<button class="btn-delete" type="button" data-delete-${item.kind}="${item.id}">Delete</button>`
        }
      </div>
    `;
    driveGrid.appendChild(card);
  });
}

function collectFolderIds(folderId) {
  const ids = [folderId];
  const children = driveState.folders.filter((f) => f.parentId === folderId);
  children.forEach((child) => ids.push(...collectFolderIds(child.id)));
  return ids;
}

function openDriveDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DRIVE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DRIVE_DB_STORE)) {
        db.createObjectStore(DRIVE_DB_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveBlob(fileId, file) {
  const db = await openDriveDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(DRIVE_DB_STORE, "readwrite");
    tx.objectStore(DRIVE_DB_STORE).put({ id: fileId, blob: file });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function getBlob(fileId) {
  const db = await openDriveDB();
  const result = await new Promise((resolve, reject) => {
    const tx = db.transaction(DRIVE_DB_STORE, "readonly");
    const req = tx.objectStore(DRIVE_DB_STORE).get(fileId);
    req.onsuccess = () => resolve(req.result ? req.result.blob : null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return result;
}

async function deleteBlob(fileId) {
  const db = await openDriveDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(DRIVE_DB_STORE, "readwrite");
    tx.objectStore(DRIVE_DB_STORE).delete(fileId);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function deleteFolderWithChildren(folderId) {
  const folderIds = collectFolderIds(folderId);
  const filesToDelete = driveState.files.filter((f) => folderIds.includes(f.parentId));
  for (const file of filesToDelete) {
    await deleteBlob(file.id);
    selectedItems.delete(`file:${file.id}`);
  }
  folderIds.forEach((id) => selectedItems.delete(`folder:${id}`));
  driveState.files = driveState.files.filter((f) => !folderIds.includes(f.parentId));
  driveState.folders = driveState.folders.filter((f) => !folderIds.includes(f.id));
  if (!folderById(currentFolderId)) {
    currentFolderId = ROOT_ID;
    localStorage.setItem(DRIVE_FOLDER_KEY, currentFolderId);
  }
}

async function deleteFile(fileId) {
  await deleteBlob(fileId);
  selectedItems.delete(`file:${fileId}`);
  driveState.files = driveState.files.filter((f) => f.id !== fileId);
}

createFolderBtn?.addEventListener("click", () => {
  if (isExecutive) return;
  const name = (newFolderInput.value || "").trim();
  if (!name) return;
  const duplicate = driveState.folders.some(
    (f) => f.parentId === currentFolderId && f.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) {
    alert("A folder with this name already exists.");
    return;
  }
  driveState.folders.push({
    id: uid("fld"),
    name,
    parentId: currentFolderId,
    createdAt: Date.now()
  });
  newFolderInput.value = "";
  saveState();
  render();
});

newFolderInput?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    createFolderBtn.click();
  }
});

fileUploadInput?.addEventListener("change", async () => {
  if (isExecutive) return;
  const selectedFiles = Array.from(fileUploadInput.files || []);
  if (!selectedFiles.length) return;
  try {
    for (const file of selectedFiles) {
      const fileId = uid("fil");
      await saveBlob(fileId, file);
      driveState.files.push({
        id: fileId,
        parentId: currentFolderId,
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size || 0,
        createdAt: Date.now()
      });
    }
    saveState();
    render();
  } catch {
    alert("Upload failed. Please try smaller files.");
  } finally {
    fileUploadInput.value = "";
  }
});

upFolderBtn?.addEventListener("click", () => {
  const folder = getCurrentFolder();
  if (!folder || !folder.parentId) return;
  currentFolderId = folder.parentId;
  localStorage.setItem(DRIVE_FOLDER_KEY, currentFolderId);
  selectedItems.clear();
  render();
});

searchInput?.addEventListener("input", () => {
  searchTerm = searchInput.value || "";
  render();
});

sortSelect?.addEventListener("change", () => {
  sortMode = sortSelect.value || "name-asc";
  render();
});

gridViewBtn?.addEventListener("click", () => {
  viewMode = "grid";
  localStorage.setItem(DRIVE_VIEW_KEY, viewMode);
  render();
});

listViewBtn?.addEventListener("click", () => {
  viewMode = "list";
  localStorage.setItem(DRIVE_VIEW_KEY, viewMode);
  render();
});

clearSelectionBtn?.addEventListener("click", () => {
  selectedItems.clear();
  render();
});

deleteSelectedBtn?.addEventListener("click", async () => {
  if (isExecutive || !selectedItems.size) return;
  if (!confirm(`Delete ${selectedItems.size} selected items?`)) return;
  const entries = Array.from(selectedItems);
  for (const entry of entries) {
    const [kind, id] = entry.split(":");
    if (kind === "file") await deleteFile(id);
    if (kind === "folder" && id !== ROOT_ID) await deleteFolderWithChildren(id);
  }
  selectedItems.clear();
  saveState();
  render();
});

driveGrid?.addEventListener("change", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (!(target instanceof HTMLInputElement)) return;
  const itemKey = target.getAttribute("data-select-item");
  if (!itemKey) return;
  if (target.checked) selectedItems.add(itemKey);
  else selectedItems.delete(itemKey);
  renderSelectionBar();
  target.closest(".drive-item")?.classList.toggle("selected", target.checked);
});

driveGrid?.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  const openFolderId = target.getAttribute("data-open-folder");
  if (openFolderId) {
    currentFolderId = openFolderId;
    localStorage.setItem(DRIVE_FOLDER_KEY, currentFolderId);
    selectedItems.clear();
    render();
    return;
  }

  const deleteFolderId = target.getAttribute("data-delete-folder");
  if (deleteFolderId && deleteFolderId !== ROOT_ID) {
    if (isExecutive) return;
    if (!confirm("Delete this folder and everything inside it?")) return;
    await deleteFolderWithChildren(deleteFolderId);
    saveState();
    render();
    return;
  }

  const deleteFileId = target.getAttribute("data-delete-file");
  if (deleteFileId) {
    if (isExecutive) return;
    if (!confirm("Delete this file?")) return;
    await deleteFile(deleteFileId);
    saveState();
    render();
    return;
  }

  const downloadFileId = target.getAttribute("data-download-file");
  if (downloadFileId) {
    const fileMeta = driveState.files.find((f) => f.id === downloadFileId);
    if (!fileMeta) return;
    const blob = await getBlob(downloadFileId);
    if (!blob) {
      alert("File content not found.");
      return;
    }
    const fileUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = fileUrl;
    a.download = fileMeta.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(fileUrl);
  }

  const viewFileId = target.getAttribute("data-view-file");
  if (viewFileId) {
    const blob = await getBlob(viewFileId);
    if (!blob) {
      alert("File content not found.");
      return;
    }
    const fileUrl = URL.createObjectURL(blob);
    const win = window.open(fileUrl, "_blank", "noopener,noreferrer");
    if (!win) {
      const a = document.createElement("a");
      a.href = fileUrl;
      a.target = "_blank";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(fileUrl), 60000);
  }
});

if (sortSelect) sortSelect.value = sortMode;
render();
