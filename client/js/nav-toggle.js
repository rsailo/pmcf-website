// Toggle mobile navigation dropdown
document.addEventListener('DOMContentLoaded', function () {
  const navbar = document.querySelector('.navbar');
  if (!navbar) return;

  // create toggle if not present in markup
  let toggle = navbar.querySelector('.nav-toggle');
  if (!toggle) {
    toggle = document.createElement('button');
    toggle.className = 'nav-toggle';
    toggle.setAttribute('aria-label', 'Toggle navigation');
    toggle.innerHTML = '<span class="bar"></span>';
    navbar.insertBefore(toggle, navbar.children[1]);
  }

  function closeNavOutside(e) {
    if (!navbar.contains(e.target)) {
      navbar.classList.remove('open');
    }
  }

  toggle.addEventListener('click', function (e) {
    e.stopPropagation();
    navbar.classList.toggle('open');
  });

  // close when clicking outside
  document.addEventListener('click', closeNavOutside);

  // close on escape
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') navbar.classList.remove('open');
  });
});
