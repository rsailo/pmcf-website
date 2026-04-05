document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('activityGrid');
  const yearBadge = document.getElementById('defaultYearBadge');
  if (!grid) return;

  function encodeAttr(value) {
    return encodeURIComponent(String(value || ''));
  }

  try {
    let activities = [];
    const endpoints = ['/api/admin/activities', 'http://localhost:5000/api/admin/activities'];

    for (const url of endpoints) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        activities = await res.json();
        if (Array.isArray(activities) && activities.length >= 0) break;
      } catch (err) {
        // Try next endpoint
      }
    }

    if (!Array.isArray(activities)) activities = [];
    if (!activities.length) throw new Error('Failed to fetch activities');

    // Filter activities by default year from localStorage
    const defaultYear = localStorage.getItem('defaultYear');
    let filtered = activities;
    if (defaultYear) {
      filtered = activities.filter(a => {
        if (!a.year) return false;
        // Strict string comparison, trim whitespace
        return String(a.year).trim() === String(defaultYear).trim();
      });
      if (yearBadge) {
        yearBadge.innerHTML = `<span style=\"background:#eef2ff;color:#0b69ff;padding:4px 12px;border-radius:16px;font-weight:600;\">Year: ${defaultYear}-${Number(defaultYear)+1}</span>`;
      }
    } else if (yearBadge) {
      yearBadge.innerHTML = '';
    }

    if (!filtered || filtered.length === 0) {
      grid.innerHTML = '<p class="no-activities">No activities for this year.</p>';
      return;
    }

    // Sort activities by date - newest first (default post)
    filtered.sort((a, b) => {
      const aDate = new Date(a.date || a.createdAt || 0);
      const bDate = new Date(b.date || b.createdAt || 0);
      return bDate - aDate;
    });

    function getOrdinal(n) {
      const s = ["th", "st", "nd", "rd"], v = n % 100;
      return n + (s[(v - 20) % 10] || s[v] || s[0]);
    }
    function formatDate(dateStr) {
      const d = new Date(dateStr);
      const day = getOrdinal(d.getDate());
      const month = d.toLocaleString('en-US', { month: 'short' });
      const year = d.getFullYear();
      return `${day} ${month}, ${year}`;
    }

    // Only show up to 5 latest activities
    const latest = filtered.slice(0, 5);

    grid.innerHTML = latest.map((a, index) => {
      const imageUrl = a.image && a.image.url ? a.image.url : '/assets/logo.png';
      const img = `<img src="${imageUrl}" alt="${a.title}" />`;
      const excerpt = a.story ? (a.story.length > 150 ? a.story.slice(0, 150) + '...' : a.story) : '';
      const createdDate = formatDate(a.date || a.createdAt);
      const badge = index === 0 ? '<span class="activity-badge">Latest</span>' : '';
      const activityId = a._id || index;

      const author = 'Admin';

      return `
        <article class="activity-list-item ${index === 0 ? 'featured' : ''}">
          <div class="activity-list-image">
            ${img}
            ${badge}
          </div>
          <div class="activity-list-content">
            <div class="activity-header">
              <h3>${a.title}</h3>
            </div>
            <div class="activity-meta-row">
              <img src="/assets/logo.png" alt="PMCF" class="date-logo">
              <b class="activity-author">${author}</b>
              <span class="activity-date">${createdDate}</span>
            </div>
            <p>${excerpt}</p>
            <a href="#" class="read-more" data-id="${activityId}" data-title="${encodeAttr(a.title || '')}" data-story="${encodeAttr(a.story || '')}" data-image="${encodeAttr(imageUrl)}" data-date="${encodeAttr(createdDate)}">Read More →</a>
          </div>
        </article>
      `;
    }).join('');

    // Show All button logic
    let showAllBtn = document.getElementById('showAllBtn');
    if (showAllBtn) showAllBtn.remove();
    if (filtered.length >= 5) {
      showAllBtn = document.createElement('a');
      showAllBtn.href = 'activities.html';
      showAllBtn.className = 'show-all-btn';
      showAllBtn.id = 'showAllBtn';
      showAllBtn.textContent = 'Show All';
      grid.parentNode.appendChild(showAllBtn);
    }

    // Add click handlers to Read More buttons
    document.querySelectorAll('.read-more').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const title = decodeURIComponent(btn.dataset.title || '');
        const story = decodeURIComponent(btn.dataset.story || '');
        const image = decodeURIComponent(btn.dataset.image || '');
        const date = decodeURIComponent(btn.dataset.date || '');
        showActivityModal(title, story, image, date);
      });
    });

  } catch (err) {
    console.error(err);
    grid.innerHTML = '<p class="error-message">Failed to load activities.</p>';
  }
});

// Modal functions
function showActivityModal(title, story, imageUrl = '', dateText = '') {
  let modal = document.getElementById('activityModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'activityModal';
    modal.className = 'activity-modal';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="modal-content">
      <button class="modal-close" onclick="document.getElementById('activityModal').style.display='none'">&times;</button>
      <h2>${title}</h2>
      <div class="activity-meta-row modal-activity-meta-row">
        <img src="/assets/logo.png" alt="PMCF" class="date-logo">
        <b class="activity-author">Admin</b>
        <span class="activity-date">${dateText}</span>
      </div>
      <div class="activity-list-image inline-activity-image modal-inline-activity-image">
        <img src="${imageUrl || '/assets/logo.png'}" alt="${title}">
      </div>
      <div class="modal-activity-story"></div>
    </div>
  `;
  modal.querySelector('.modal-activity-story').textContent = story;
  modal.style.display = 'flex';

  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.style.display = 'none';
    }
  });
}
