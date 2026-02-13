document.addEventListener('DOMContentLoaded', function(){
  const layout = document.querySelector('.admin-layout');
  const toggle = document.getElementById('sidebarToggle');
  if (!layout || !toggle) return;

  toggle.addEventListener('click', function(e){
    e.stopPropagation();
    layout.classList.toggle('sidebar-open');
  });

  // close when clicking outside the sidebar
  document.addEventListener('click', function(e){
    if (!layout.classList.contains('sidebar-open')) return;
    const sidebar = layout.querySelector('.sidebar');
    if (!sidebar.contains(e.target) && !toggle.contains(e.target)){
      layout.classList.remove('sidebar-open');
    }
  });

  // close on escape
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') layout.classList.remove('sidebar-open');
  });
});
