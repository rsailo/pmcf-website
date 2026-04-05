// Add Activity page behavior: image preview, year select, and submit to server
(function () {
  const form = document.getElementById('activityForm');
  const imgInput = document.getElementById('imageInput');
  const imgPreview = document.getElementById('imgPreview');
  const imgPlaceholder = document.getElementById('imgPlaceholder');
  const previewGrid = document.getElementById('previewGrid');
  const resetBtn = document.getElementById('resetBtn');

  const adminSection = document.getElementById('adminSection');
  const activityList = document.getElementById('activityList');
  const allPostsSection = document.getElementById('allPostsSection');
  const allActivityList = document.getElementById('allActivityList');
  const showAllBtn = document.getElementById('showAllBtn');

  const sidebarYearFilter = document.getElementById('sidebarYearFilter');
  // Always start with empty value for year input
  if (sidebarYearFilter) sidebarYearFilter.value = '';
  const addYearBtn = document.getElementById('addYearBtn');
  const yearFormField = document.getElementById('year');
  const yearNotice = document.getElementById('yearNotice');

  const selectedYearDisplay = document.getElementById('selectedYearDisplay');
  const selectedYearText = document.getElementById('selectedYearText');

  const yearDropdown = document.getElementById('yearDropdown');
  const defaultYearBtn = document.getElementById('defaultYearBtn');
  const deleteYearBtn = document.getElementById('deleteYearBtn');
  const defaultYearInfo = document.getElementById('defaultYearInfo');
  const defaultYearTextInfo = document.getElementById('defaultYearTextInfo');

  const BASELINE_YEAR = '2025';
  const ACTIVITY_API_BASE = '/api/admin/activities';
  let currentSelectedYear = null;
  let entriedYears = JSON.parse(localStorage.getItem('entriedYears')) || [];
  let showAllExpanded = false;
  const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
  const normalizedRole = String(storedUser.role || '').toLowerCase().replace(/[^a-z]/g, '');
  const isSuperAdminRole = normalizedRole === 'superadmin';
  const userPermissions = new Set(storedUser.permissions || []);
  // Read-only if user does not have 'Activities' permission and is not superadmin
  const hasActivitiesPermission = userPermissions.has('Activities');
  const canWriteActivities = isSuperAdminRole || hasActivitiesPermission;
  const shouldShowSuperPostsOnly = !canWriteActivities;
  const token = localStorage.getItem('token');
  const readOnlyAlert = document.createElement('p');
  readOnlyAlert.className = 'read-only-note';
  readOnlyAlert.textContent = 'You have view-only access for Activities.';
  const activityFormSection = document.getElementById('activityFormSection');
  let selectedImageFiles = [];
  let existingActivityImages = [];
  let previewObjectUrls = [];
  let coverImageIndex = 0;

  function revokePreviewUrls() {
    previewObjectUrls.forEach((url) => URL.revokeObjectURL(url));
    previewObjectUrls = [];
  }

  function clampCoverImageIndex(index, length) {
    if (!length) return 0;
    return Math.min(Math.max(Number(index) || 0, 0), length - 1);
  }

  function getActivityImageGallery(activity) {
    if (Array.isArray(activity?.images) && activity.images.length) {
      return activity.images.filter((item) => item?.url);
    }
    if (activity?.image?.url) {
      return [activity.image];
    }
    return [];
  }

  function renderPreviewGrid() {
    if (!previewGrid || !imgPlaceholder) return;

    const previewItems = selectedImageFiles.length
      ? selectedImageFiles.map((file, index) => ({
          url: previewObjectUrls[index],
          label: file.name || `Photo ${index + 1}`
        }))
      : existingActivityImages.map((image, index) => ({
          url: image.url,
          label: `Photo ${index + 1}`
        }));

    if (!previewItems.length) {
      imgPlaceholder.style.display = 'flex';
      previewGrid.innerHTML = '';
      coverImageIndex = 0;
      return;
    }

    coverImageIndex = clampCoverImageIndex(coverImageIndex, previewItems.length);
    imgPlaceholder.style.display = 'none';
    previewGrid.innerHTML = previewItems.map((item, index) => `
      <label class="preview-card${index === coverImageIndex ? ' is-cover' : ''}">
        <img src="${item.url}" alt="${item.label}">
        <span class="preview-card-meta">
          <span class="preview-card-label">${item.label}</span>
          <span class="preview-card-cover">
            <input type="radio" name="coverPhoto" value="${index}" ${index === coverImageIndex ? 'checked' : ''}>
            <span>Cover photo</span>
          </span>
        </span>
      </label>
    `).join('');
  }

  function termLabel(year) {
    return `${year}-${parseInt(year, 10) + 1}`;
  }

  function getAcademicStartYear() {
    const d = new Date();
    const y = d.getFullYear();
    return d.getMonth() >= 6 ? String(y) : String(y - 1);
  }

  function toggleFormVisibility(show) {
    const visible = show && canWriteActivities;
    form.style.display = visible ? 'block' : 'none';
    if (activityFormSection) {
      activityFormSection.style.display = visible ? 'block' : 'none';
    }
    if (resetBtn) {
      resetBtn.style.display = visible ? '' : 'none';
    }
  }

  function markYearAsActive(year) {
    if (!year) return;
    currentSelectedYear = year;
    yearFormField.value = year;
    if (yearDropdown) yearDropdown.value = year;
    selectedYearText.textContent = termLabel(year);
    selectedYearDisplay.style.display = 'block';
    if (sidebarYearFilter) sidebarYearFilter.value = '';
    toggleFormVisibility(true);
    adminSection.style.display = 'block';
    yearNotice.style.display = 'none';
    showAllExpanded = false;
    syncShowAllButton();
  }

  function availableYearsFromActivities(activities) {
    if (!activities || !activities.length) return [];
    return Array.from(
      new Set(
        activities
          .map((activity) => (activity?.year ? String(activity.year) : null))
          .filter(Boolean)
      )
    );
  }

  function pickLatestYearFromActivities(activities) {
    const years = availableYearsFromActivities(activities);
    if (!years.length) return null;
    return years.sort((a, b) => Number(b) - Number(a))[0];
  }

  async function loadServerDefaultYear() {
    if (!token) return null;
    try {
      const res = await fetch('/api/admin/default-year', {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data.year) {
        localStorage.setItem('defaultYear', data.year);
        return data.year;
      }
      return null;
    } catch {
      return null;
    }
  }

  async function loadServerYears() {
    try {
      const res = await fetch('/api/admin/activity-years');
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data.years) ? data.years.map((year) => String(year)) : [];
    } catch {
      return [];
    }
  }

  async function persistYear(year) {
    if (!token || !year) return false;
    try {
      const res = await fetch('/api/admin/activity-years', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ year })
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async function removeServerYear(year) {
    if (!token || !year) return false;
    try {
      const res = await fetch(`/api/admin/activity-years/${encodeURIComponent(year)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async function persistDefaultYear(year) {
    if (!token) return false;
    try {
      const res = await fetch('/api/admin/default-year', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ year })
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  function ensureInitialTermState() {
    const savedDefaultYear = localStorage.getItem('defaultYear');
    const academicYear = getAcademicStartYear();

    entriedYears = [
      ...new Set(
        [BASELINE_YEAR, academicYear, savedDefaultYear, ...entriedYears]
          .filter(Boolean)
          .map((y) => String(y))
      ),
    ];

    const chosenDefault =
      savedDefaultYear && entriedYears.includes(savedDefaultYear)
        ? savedDefaultYear
        : (entriedYears.includes(BASELINE_YEAR) ? BASELINE_YEAR : entriedYears[0]);

    if (chosenDefault) {
      localStorage.setItem('defaultYear', chosenDefault);
      if (sidebarYearFilter) sidebarYearFilter.value = '';
    }
  }

  function syncShowAllButton(totalCount = 0) {
    if (!showAllBtn) return;
    showAllBtn.textContent = showAllExpanded ? 'Hide All' : 'Show All';
    showAllBtn.classList.toggle('is-active', showAllExpanded);
    showAllBtn.title = showAllExpanded
      ? 'Hide older posts section'
      : `Show remaining posts (${Math.max(totalCount - 5, 0)})`;
  }

  /* ================= INITIAL STATE ================= */
  // Always show activities section, but hide form if no write permission
  if (!canWriteActivities) {
    form.style.display = 'none';
    if (form.parentNode && !form.parentNode.querySelector('.read-only-note')) {
      form.parentNode.insertBefore(readOnlyAlert, form);
    }
    adminSection.style.display = 'block';
    yearNotice.style.display = 'none';
  } else {
    form.style.display = 'block';
    adminSection.style.display = 'block';
    yearNotice.style.display = 'none';
  }

  /* ================= YEAR DROPDOWN ================= */
  function updateYearDropdown() {
    const sorted = [...new Set(entriedYears)].sort((a, b) => a - b);

    yearDropdown.innerHTML =
      '<option value="">-- Choose --</option>' +
      sorted.map(y => `<option value="${y}">${termLabel(y)}</option>`).join('');

    localStorage.setItem('entriedYears', JSON.stringify(sorted));

    const defaultYear = localStorage.getItem('defaultYear');
    if (defaultYear) {
      defaultYearTextInfo.textContent = termLabel(defaultYear);
      defaultYearInfo.style.display = 'block';
    } else {
      defaultYearInfo.style.display = 'none';
    }
  }

  initSelection();

  async function initSelection() {
    const serverYears = await loadServerYears();
    entriedYears = [...new Set([...entriedYears, ...serverYears].filter(Boolean).map(String))];
    ensureInitialTermState();
    updateYearDropdown();

    const serverYear = await loadServerDefaultYear();
    const storedYear = serverYear || localStorage.getItem('defaultYear');
    const fallbackYear = storedYear || entriedYears[0] || BASELINE_YEAR;
    if (fallbackYear) {
      if (!entriedYears.includes(fallbackYear)) {
        entriedYears.push(fallbackYear);
        updateYearDropdown();
      }
      localStorage.setItem('defaultYear', fallbackYear);
      markYearAsActive(fallbackYear);
    }
    loadAndRenderActivities();
  }

  /* ================= ADD YEAR ================= */
  addYearBtn.addEventListener('click', async () => {
    const input = sidebarYearFilter.value.trim();
    const match = input.match(/^(\d{4})-(\d{4})$/);

    if (!match) {
      alert('Enter valid year (e.g. 2025-2026)');
      return;
    }

    const year = match[1];
    const nextYear = match[2];
    if (parseInt(nextYear, 10) !== parseInt(year, 10) + 1) {
      alert('Use continuous term, e.g. 2025-2026');
      return;
    }

    if (!entriedYears.includes(year)) {
      entriedYears.push(year);
      updateYearDropdown();
    }

    await persistYear(year);

    markYearAsActive(year);
    if (sidebarYearFilter) sidebarYearFilter.value = '';

    loadAndRenderActivities();
    form.scrollIntoView({ behavior: 'smooth' });
  });

  /* ================= YEAR DROPDOWN CHANGE ================= */
  yearDropdown.addEventListener('change', () => {
    if (!yearDropdown.value) {
      currentSelectedYear = null;
      selectedYearDisplay.style.display = 'none';
      yearFormField.value = '';
      showAllExpanded = false;
      syncShowAllButton();
      loadAndRenderActivities();
      return;
    }

    markYearAsActive(yearDropdown.value);

    loadAndRenderActivities();
  });

  // Listen for role dropdown changes (superadmin only)
  if (isSuperAdminRole) {
    const roleDropdown = document.getElementById('roleDropdown');
    if (roleDropdown) {
      roleDropdown.addEventListener('change', function () {
        loadAndRenderActivities();
      });
    }
  }

  /* ================= SET DEFAULT YEAR ================= */
  defaultYearBtn.addEventListener('click', async () => {
    if (!currentSelectedYear) {
      alert('Select a year first');
      return;
    }

    localStorage.setItem('defaultYear', currentSelectedYear);
    await persistYear(currentSelectedYear);
    defaultYearTextInfo.textContent = termLabel(currentSelectedYear);
    defaultYearInfo.style.display = 'block';
    await persistDefaultYear(currentSelectedYear);
    loadAndRenderActivities();
  });

  /* ================= DELETE YEAR ================= */
  if (deleteYearBtn) {
    deleteYearBtn.addEventListener('click', async () => {
      const targetYear = currentSelectedYear || yearDropdown.value || localStorage.getItem('defaultYear');
      if (!targetYear) {
        alert('Select a year first');
        return;
      }

      if (!confirm(`Delete year/term ${termLabel(targetYear)}?`)) return;

      entriedYears = entriedYears.filter((y) => y !== targetYear);
      await removeServerYear(targetYear);

      if (!entriedYears.length) {
        entriedYears = [...new Set([BASELINE_YEAR, getAcademicStartYear()])];
      }

      const savedDefault = localStorage.getItem('defaultYear');
      if (!savedDefault || savedDefault === targetYear || !entriedYears.includes(savedDefault)) {
        const fallback = [...entriedYears].sort((a, b) => a.localeCompare(b))[0];
        localStorage.setItem('defaultYear', fallback);
      }

      const nextSelected = localStorage.getItem('defaultYear') || entriedYears[0] || '';
      currentSelectedYear = nextSelected;

      if (currentSelectedYear) {
        yearFormField.value = currentSelectedYear;
        selectedYearText.textContent = termLabel(currentSelectedYear);
        selectedYearDisplay.style.display = 'block';
        sidebarYearFilter.value = termLabel(currentSelectedYear);
        toggleFormVisibility(true);
        adminSection.style.display = 'block';
        yearNotice.style.display = 'none';
      } else {
        yearFormField.value = '';
        selectedYearDisplay.style.display = 'none';
        toggleFormVisibility(false);
        adminSection.style.display = 'none';
        yearNotice.style.display = 'block';
      }

      updateYearDropdown();
      yearDropdown.value = currentSelectedYear;
      showAllExpanded = false;
      syncShowAllButton();
      loadAndRenderActivities();
    });
  }

  /* ================= SHOW ALL ================= */
  showAllBtn.addEventListener('click', () => {
    showAllExpanded = !showAllExpanded;
    syncShowAllButton();
    loadAndRenderActivities();
  });

  /* ================= IMAGE PREVIEW ================= */
  if (imgInput) {
    imgInput.addEventListener('change', (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) {
        selectedImageFiles = [];
        revokePreviewUrls();
        renderPreviewGrid();
        return;
      }

      if (files.length > 4) {
        alert('You can upload up to 4 photos only.');
      }

      selectedImageFiles = files.slice(0, 4);
      existingActivityImages = [];
      coverImageIndex = 0;
      revokePreviewUrls();
      previewObjectUrls = selectedImageFiles.map((file) => URL.createObjectURL(file));
      renderPreviewGrid();
    });
  }

  if (previewGrid) {
    previewGrid.addEventListener('change', (e) => {
      const radio = e.target.closest('input[name="coverPhoto"]');
      if (!radio) return;
      coverImageIndex = clampCoverImageIndex(Number(radio.value), selectedImageFiles.length || existingActivityImages.length);
      renderPreviewGrid();
    });
  }

  /* ================= RESET ================= */
  resetBtn.addEventListener('click', () => {
    form.reset();
    selectedImageFiles = [];
    existingActivityImages = [];
    coverImageIndex = 0;
    revokePreviewUrls();
    renderPreviewGrid();

    const btn = form.querySelector('button[type="submit"]');
    btn.textContent = 'Save Activity';
    btn.dataset.editId = '';
  });

  /* ================= FETCH ================= */
  async function fetchActivities() {
    try {
      const params = new URLSearchParams();
      // If superadmin, allow filtering by selected role
      const roleDropdown = document.getElementById('roleDropdown');
      if (isSuperAdminRole && roleDropdown && roleDropdown.value) {
        params.set('authorRole', roleDropdown.value);
      } else if (shouldShowSuperPostsOnly) {
        params.set('authorRole', 'SuperAdmin');
      }
      if (currentSelectedYear) {
        // If currentSelectedYear is a label like '2025-2026', extract the first part as the year
        let yearToSend = currentSelectedYear;
        if (typeof yearToSend === 'string' && yearToSend.includes('-')) {
          yearToSend = yearToSend.split('-')[0];
        }
        params.set('year', String(yearToSend));
      }
      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`${ACTIVITY_API_BASE}${query}`);
      if (!res.ok) throw new Error();
      return await res.json();
    } catch {
      return [];
    }
  }

  /* ================= RENDER ================= */
  function formatActivityDate(activity) {
    const rawDate = activity?.date || activity?.createdAt;
    if (!rawDate) return '';

    const parsedDate = new Date(rawDate);
    if (Number.isNaN(parsedDate.getTime())) {
      return String(rawDate);
    }

    return parsedDate.toDateString();
  }

  function renderActivityRows(target, list) {
    target.innerHTML = '';

    list.forEach(a => {
      // Hide activities with missing or empty story
      if (!a.story || typeof a.story !== 'string' || !a.story.trim()) return;
      const row = document.createElement('div');
      row.className = 'activity-row beautiful-card';
      const imageUrl = a.image?.url || '/assets/logo.png';
      const formattedDate = formatActivityDate(a);
      const excerpt = a.story.length > 180 ? `${a.story.slice(0, 180)}...` : a.story;

      const actionsContent = canWriteActivities
        ? `
          <button class="btn" data-id="${a._id}" data-action="edit">Edit</button>
          <button class="btn secondary" data-id="${a._id}" data-action="delete">Delete</button>
        `
        : '<span class="muted">Read-only: No edit/delete</span>';

      row.innerHTML = `
        <div class="activity-inline-image-wrap">
          <img src="${imageUrl}" alt="${a.title || 'Activity image'}">
        </div>
        <div class="activity-meta">
          <div class="activity-header">
            <strong class="activity-title">${a.title}</strong>
          </div>
          <div class="activity-meta-line">
            <div class="muted">PMCF</div>
            <div class="muted">${formattedDate}</div>
          </div>
          <div class="story-preview"></div>
          <div class="activity-footer-row">
            <button class="btn small read-full-btn" data-story="${encodeURIComponent(a.story || '')}" data-title="${encodeURIComponent(a.title || '')}" data-image="${encodeURIComponent(imageUrl)}" data-date="${encodeURIComponent(formattedDate)}">Read Full</button>
            <div class="actions">
              ${actionsContent}
            </div>
          </div>
        </div>
      `;

      const storyPreview = row.querySelector('.story-preview');
      if (storyPreview) {
        storyPreview.textContent = excerpt || '';
      }

      target.appendChild(row);
    });
  }

  function renderActivities(list) {
    activityList.innerHTML = '';
    allActivityList.innerHTML = '';

    // Remove duplicate activities by normalized title, date, and story
    const seen = new Set();
    let filtered = list.filter(a => {
      const normTitle = (a.title || '').trim().toLowerCase();
      const normDate = (a.date || a.createdAt || '').toString().trim();
      const normStory = (a.story || '').trim().toLowerCase();
      const key = `${normTitle}|${normDate}|${normStory}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (currentSelectedYear) {
      filtered = filtered.filter(a => (a.year ? a.year.toString() : '') === currentSelectedYear);
    }

    filtered.sort((a, b) => {
      const aTime = new Date(a.date || a.createdAt || 0).getTime();
      const bTime = new Date(b.date || b.createdAt || 0).getTime();
      return bTime - aTime;
    });

    syncShowAllButton(filtered.length);

    if (!filtered.length) {
      activityList.innerHTML = '<p>No activities found.</p>';
      allPostsSection.style.display = 'none';
      return;
    }

    // Ensure no activity appears in both lists
    const recentTopFive = filtered.slice(0, 5);
    const topFiveKeys = new Set(recentTopFive.map(a => {
      const normTitle = (a.title || '').trim().toLowerCase();
      const normDate = (a.date || a.createdAt || '').toString().trim();
      const normStory = (a.story || '').trim().toLowerCase();
      return `${normTitle}|${normDate}|${normStory}`;
    }));
    const remainingPosts = filtered.slice(5).filter(a => {
      const normTitle = (a.title || '').trim().toLowerCase();
      const normDate = (a.date || a.createdAt || '').toString().trim();
      const normStory = (a.story || '').trim().toLowerCase();
      const key = `${normTitle}|${normDate}|${normStory}`;
      return !topFiveKeys.has(key);
    });

    renderActivityRows(activityList, recentTopFive);

    if (showAllExpanded) {
      allPostsSection.style.display = 'block';
      if (remainingPosts.length) {
        renderActivityRows(allActivityList, remainingPosts);
      } else {
        allActivityList.innerHTML = '<p>No older posts.</p>';
      }
    } else {
      allPostsSection.style.display = 'none';
    }

    // Modal for full story
    let modal = document.getElementById('activityModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'activityModal';
      modal.style.display = 'none';
      modal.innerHTML = `
        <div class="modal-backdrop"></div>
        <div class="modal-content">
          <h2 id="modalTitle"></h2>
          <div id="modalMeta" class="activity-meta-line modal-meta-line"></div>
          <div id="modalImageWrap" class="modal-image-wrap">
            <img id="modalImage" alt="Activity image">
          </div>
          <div id="modalStory"></div>
          <button class="btn secondary" id="closeModalBtn">Close</button>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector('#closeModalBtn').onclick = () => { modal.style.display = 'none'; };
      modal.querySelector('.modal-backdrop').onclick = () => { modal.style.display = 'none'; };
    }
    document.querySelectorAll('.read-full-btn').forEach(btn => {
      btn.onclick = function() {
        modal.querySelector('#modalTitle').textContent = decodeURIComponent(this.dataset.title);
        const decodedDate = decodeURIComponent(this.dataset.date || '');
        const modalMeta = modal.querySelector('#modalMeta');
        if (modalMeta) {
          modalMeta.innerHTML = '';

          const authorTag = document.createElement('div');
          authorTag.className = 'muted';
          authorTag.textContent = 'PMCF';

          const dateTag = document.createElement('div');
          dateTag.className = 'muted';
          dateTag.textContent = decodedDate;

          modalMeta.appendChild(authorTag);
          if (decodedDate) {
            modalMeta.appendChild(dateTag);
          }
        }

        const modalImageWrap = modal.querySelector('#modalImageWrap');
        const modalImage = modal.querySelector('#modalImage');
        const decodedImage = decodeURIComponent(this.dataset.image || '');
        if (modalImageWrap && modalImage) {
          if (decodedImage) {
            modalImage.src = decodedImage;
            modalImageWrap.style.display = 'block';
          } else {
            modalImage.removeAttribute('src');
            modalImageWrap.style.display = 'none';
          }
        }

        modal.querySelector('#modalStory').textContent = decodeURIComponent(this.dataset.story);
        modal.style.display = 'flex';
      };
    });
  }

  /* ================= LOAD ================= */
  async function loadAndRenderActivities() {
    const activities = await fetchActivities();
    const matchesCurrentYear =
      currentSelectedYear &&
      activities.some(
        (activity) => String(activity?.year || '') === String(currentSelectedYear)
      );

    if ((!currentSelectedYear || (activities.length && !matchesCurrentYear)) && activities.length) {
      const fallbackYear = pickLatestYearFromActivities(activities);
      if (fallbackYear) {
        markYearAsActive(fallbackYear);
      }
    }

    renderActivities(activities);
  }

  // Add loading overlay for image upload and activity save
  const loadingOverlay = document.createElement('div');
  loadingOverlay.id = 'loadingOverlay';
  loadingOverlay.style.display = 'none';
  loadingOverlay.innerHTML = '<div class="loading-spinner"></div><span>Uploading...</span>';
  document.body.appendChild(loadingOverlay);

  function showLoading() {
    loadingOverlay.style.display = 'flex';
  }
  function hideLoading() {
    loadingOverlay.style.display = 'none';
  }

  // ================= FORM SUBMIT (CREATE/EDIT) =================
  if (canWriteActivities) {
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      const editId = btn.dataset.editId;
      const title = document.getElementById('headingInput').value.trim();
      const story = document.getElementById('storyInput').value.trim();
      const date = document.getElementById('dateInput').value;
      const year = yearFormField.value;
      if (!title) return alert('Title is required');
      const formData = new FormData();
      formData.append('title', title);
      formData.append('story', story);
      formData.append('date', date);
      formData.append('year', year);
      formData.append('coverImageIndex', String(coverImageIndex));
      selectedImageFiles.forEach((file) => formData.append('images', file));
      let url = ACTIVITY_API_BASE;
      let method = 'POST';
      if (editId) {
        url += `/${editId}`;
        method = 'PUT';
      }
      try {
        showLoading();
        btn.disabled = true;
        const res = await fetch(url, {
          method,
          headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
          body: formData
        });
        const payload = await res.json().catch(() => ({}));
        hideLoading();
        btn.disabled = false;
        if (!res.ok) throw new Error(payload.msg || 'Failed to save activity');
        form.reset();
        selectedImageFiles = [];
        existingActivityImages = [];
        coverImageIndex = 0;
        revokePreviewUrls();
        renderPreviewGrid();
        btn.textContent = 'Save Activity';
        btn.dataset.editId = '';
        loadAndRenderActivities();
        alert('Activity saved successfully!');
      } catch (err) {
        hideLoading();
        btn.disabled = false;
        alert(err.message || 'Failed to save activity');
      }
    });
  } else {
    // Prevent any submit if user is read-only
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      alert('You have read-only access. Posting is disabled.');
    });
  }

  // ================= EDIT/DELETE BUTTONS =================
  activityList.addEventListener('click', async function (e) {
    if (!canWriteActivities) {
      e.preventDefault();
      alert('You have read-only access. Edit/Delete is disabled.');
      return;
    }
    const btn = e.target.closest('button');
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.action;
    if (action === 'edit') {
      // Fetch activity details
      try {
        const res = await fetch(`${ACTIVITY_API_BASE}/${id}`);
        if (!res.ok) throw new Error();
        const a = await res.json();
        document.getElementById('headingInput').value = a.title || '';
        document.getElementById('storyInput').value = a.story || '';
        document.getElementById('dateInput').value = a.date ? a.date.slice(0,10) : '';
        yearFormField.value = a.year || '';
        selectedImageFiles = [];
        revokePreviewUrls();
        existingActivityImages = getActivityImageGallery(a);
        coverImageIndex = clampCoverImageIndex(a.coverImageIndex, existingActivityImages.length);
        if (imgInput) imgInput.value = '';
        renderPreviewGrid();
        const submitBtn = form.querySelector('button[type="submit"]');
        submitBtn.textContent = 'Update Activity';
        submitBtn.dataset.editId = id;
        form.scrollIntoView({ behavior: 'smooth' });
      } catch {
        alert('Failed to load activity for edit');
      }
    } else if (action === 'delete') {
      if (!confirm('Delete this activity?')) return;
      try {
        const res = await fetch(`${ACTIVITY_API_BASE}/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') }
        });
        if (!res.ok) throw new Error();
        loadAndRenderActivities();
      } catch {
        alert('Failed to delete activity');
      }
    }
  });

  allActivityList.addEventListener('click', async function (e) {
    const btn = e.target.closest('button');
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.action;
    if (action === 'edit') {
      try {
        const res = await fetch(`${ACTIVITY_API_BASE}/${id}`);
        if (!res.ok) throw new Error();
        const a = await res.json();
        document.getElementById('headingInput').value = a.title || '';
        document.getElementById('storyInput').value = a.story || '';
        document.getElementById('dateInput').value = a.date ? a.date.slice(0,10) : '';
        yearFormField.value = a.year || '';
        selectedImageFiles = [];
        revokePreviewUrls();
        existingActivityImages = getActivityImageGallery(a);
        coverImageIndex = clampCoverImageIndex(a.coverImageIndex, existingActivityImages.length);
        if (imgInput) imgInput.value = '';
        renderPreviewGrid();
        const submitBtn = form.querySelector('button[type="submit"]');
        submitBtn.textContent = 'Update Activity';
        submitBtn.dataset.editId = id;
        form.scrollIntoView({ behavior: 'smooth' });
      } catch {
        alert('Failed to load activity for edit');
      }
    } else if (action === 'delete') {
      if (!confirm('Delete this activity?')) return;
      try {
        const res = await fetch(`${ACTIVITY_API_BASE}/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') }
        });
        if (!res.ok) throw new Error();
        loadAndRenderActivities();
      } catch {
        alert('Failed to delete activity');
      }
    }
  });

  syncShowAllButton();
  renderPreviewGrid();
})();
