// Toggle mobile navigation dropdown
document.addEventListener('DOMContentLoaded', function () {
  const navbar = document.querySelector('.navbar');
  if (!navbar) return;
  const nav = navbar.querySelector('nav');
  if (!nav) return;

  // create toggle if not present in markup
  let toggle = navbar.querySelector('.nav-toggle');
  if (!toggle) {
    toggle = document.createElement('button');
    toggle.className = 'nav-toggle';
    toggle.type = 'button';
    toggle.setAttribute('aria-label', 'Toggle navigation');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.innerHTML = '<span class="bar"></span>';
    navbar.insertBefore(toggle, navbar.children[1]);
  } else {
    toggle.setAttribute('aria-expanded', 'false');
  }

  function setOpenState(isOpen) {
    navbar.classList.toggle('open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
  }

  function closeNavOutside(e) {
    if (!navbar.contains(e.target)) {
      setOpenState(false);
    }
  }

  toggle.addEventListener('click', function (e) {
    e.stopPropagation();
    setOpenState(!navbar.classList.contains('open'));
  });

  nav.addEventListener('click', function (e) {
    if (e.target.closest('a')) {
      setOpenState(false);
    }
  });

  // close when clicking outside
  document.addEventListener('click', closeNavOutside);

  // close on escape
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setOpenState(false);
  });

  window.addEventListener('resize', function () {
    if (window.innerWidth > 900) {
      setOpenState(false);
    }
  });
});
