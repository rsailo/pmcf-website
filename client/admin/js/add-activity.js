// Add Activity page behavior: image preview, year select, and submit to server
(function () {
  const form = document.getElementById('activityForm');
  const imgInput = document.getElementById('imageInput');
  const imgPreview = document.getElementById('imgPreview');
  const resetBtn = document.getElementById('resetBtn');

  const adminSection = document.getElementById('adminSection');
  const activityList = document.getElementById('activityList');
  const allPostsSection = document.getElementById('allPostsSection');
  const allActivityList = document.getElementById('allActivityList');
  const showAllBtn = document.getElementById('showAllBtn');

  const sidebarYearFilter = document.getElementById('sidebarYearFilter');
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
  const onlyReadOnlyMode =
    userPermissions.has('Read Only') && userPermissions.size === 1;
  const hasActivitiesPermission = userPermissions.has('Activities');
  const canWriteActivities = isSuperAdminRole || (hasActivitiesPermission && !onlyReadOnlyMode);
  const shouldShowSuperPostsOnly = !canWriteActivities;
  const token = localStorage.getItem('token');
  const readOnlyAlert = document.createElement('p');
  readOnlyAlert.className = 'read-only-note';
  readOnlyAlert.textContent = 'You have view-only access for Activities.';
  const activityFormSection = document.getElementById('activityFormSection');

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
    sidebarYearFilter.value = termLabel(year);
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
      sidebarYearFilter.value = termLabel(chosenDefault);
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
  form.style.display = 'none';
  adminSection.style.display = 'none';
  yearNotice.style.display = 'block';

  if (!canWriteActivities) {
    form.parentNode.insertBefore(readOnlyAlert, form);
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

  ensureInitialTermState();
  updateYearDropdown();
  initSelection();

  async function initSelection() {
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
  addYearBtn.addEventListener('click', () => {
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

    markYearAsActive(year);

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

  /* ================= SET DEFAULT YEAR ================= */
  defaultYearBtn.addEventListener('click', async () => {
    if (!currentSelectedYear) {
      alert('Select a year first');
      return;
    }

    localStorage.setItem('defaultYear', currentSelectedYear);
    defaultYearTextInfo.textContent = termLabel(currentSelectedYear);
    defaultYearInfo.style.display = 'block';
    await persistDefaultYear(currentSelectedYear);
    loadAndRenderActivities();
  });

  /* ================= DELETE YEAR ================= */
  if (deleteYearBtn) {
    deleteYearBtn.addEventListener('click', () => {
      const targetYear = currentSelectedYear || yearDropdown.value || localStorage.getItem('defaultYear');
      if (!targetYear) {
        alert('Select a year first');
        return;
      }

      if (!confirm(`Delete year/term ${termLabel(targetYear)}?`)) return;

      entriedYears = entriedYears.filter((y) => y !== targetYear);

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
  imgInput.addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = ev => {
      // Always show the file input below the preview
      imgPreview.innerHTML = '';
      const img = document.createElement('img');
      img.src = ev.target.result;
      imgPreview.appendChild(img);
      imgPreview.appendChild(imgInput); // Ensure the file input is always present
    };
    reader.readAsDataURL(file);
  });

  /* ================= RESET ================= */
  resetBtn.addEventListener('click', () => {
    form.reset();
    imgPreview.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180">' +
      '<rect width="100%" height="100%" fill="#eef2ff"/>' +
      '<text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" ' +
      'fill="#0b69ff" font-size="18">Image Preview</text></svg>';

    const btn = form.querySelector('button[type="submit"]');
    btn.textContent = 'Save Activity';
    btn.dataset.editId = '';
  });

  /* ================= FETCH ================= */
  async function fetchActivities() {
    try {
      const params = new URLSearchParams();
      if (shouldShowSuperPostsOnly) {
        params.set('authorRole', 'SuperAdmin');
      }
      if (currentSelectedYear) {
        params.set('year', String(currentSelectedYear));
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
  function renderActivityRows(target, list) {
    target.innerHTML = '';

    list.forEach(a => {
      const row = document.createElement('div');
      row.className = 'activity-row beautiful-card';

      const actionsContent = canWriteActivities
        ? `
          <button class="btn" data-id="${a._id}" data-action="edit">Edit</button>
          <button class="btn secondary" data-id="${a._id}" data-action="delete">Delete</button>
        `
        : '<span class="muted">Viewing only</span>';

      row.innerHTML = `
        <div class="activity-img-wrap">
          <img src="${a.image?.url || '/assets/logo.png'}">
        </div>
        <div class="activity-meta">
          <strong class="activity-title">${a.title}</strong>
          <div class="muted">PMCF · ${a.date ? new Date(a.date).toDateString() : (a.createdAt ? new Date(a.createdAt).toDateString() : '')}</div>
          <div class="story-preview">${a.story ? a.story.slice(0, 80) : ''}...</div>
          <button class="btn small read-full-btn" data-story="${encodeURIComponent(a.story || '')}" data-title="${encodeURIComponent(a.title || '')}">Read Full</button>
        </div>
        <div class="actions">
          ${actionsContent}
        </div>
      `;

      target.appendChild(row);
    });
  }

  function renderActivities(list) {
    activityList.innerHTML = '';
    allActivityList.innerHTML = '';

    let filtered = list;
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

    const recentTopFive = filtered.slice(0, 5);
    const remainingPosts = filtered.slice(5);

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
    const imageFile = imgInput.files[0];
    if (!title) return alert('Title is required');
    const formData = new FormData();
    formData.append('title', title);
    formData.append('story', story);
    formData.append('date', date);
    formData.append('year', year);
    if (imageFile) formData.append('image', imageFile);
    let url = ACTIVITY_API_BASE;
    let method = 'POST';
    if (editId) {
      url += `/${editId}`;
      method = 'PUT';
      // If no new image is selected, do not append 'image' to formData
      if (!imageFile) {
        formData.delete('image');
      }
    }
    try {
      showLoading();
      btn.disabled = true;
      const res = await fetch(url, {
        method,
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') },
        body: formData
      });
      hideLoading();
      btn.disabled = false;
      if (!res.ok) throw new Error('Failed to save activity');
      form.reset();
      imgPreview.innerHTML = '<div class="img-placeholder">Image Preview</div>';
      imgPreview.appendChild(imgInput); // Re-append the file input after reset
      btn.textContent = 'Save Activity';
      btn.dataset.editId = '';
      loadAndRenderActivities();
      alert('Activity saved successfully!');
    } catch (err) {
      hideLoading();
      btn.disabled = false;
      alert('Failed to save activity');
    }
    });
  }

  // ================= EDIT/DELETE BUTTONS =================
  activityList.addEventListener('click', async function (e) {
    if (!canWriteActivities) return;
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
        imgPreview.innerHTML = a.image && a.image.url ? `<img src="${a.image.url}" />` : '<div class="img-placeholder">Image Preview</div>';
        imgPreview.appendChild(imgInput); // Ensure the file input is always present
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
        imgPreview.innerHTML = a.image && a.image.url ? `<img src="${a.image.url}" />` : '<div class="img-placeholder">Image Preview</div>';
        imgPreview.appendChild(imgInput);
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
})();
