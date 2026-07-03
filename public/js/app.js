window.views = window.views || {};

async function boot() {
  let me;
  try {
    me = await api.get('/api/auth/me');
  } catch (err) {
    return; // api.get already redirects to /login.html on 401
  }
  if (me.mustChangePassword) {
    window.location.href = '/change-password.html';
    return;
  }
  document.getElementById('sidebarUser').textContent = me.name || me.email;

  const sidebar = document.getElementById('sidebar');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const closeSidebar = () => {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('open');
  };
  document.getElementById('sidebarToggle').addEventListener('click', () => {
    sidebar.classList.toggle('open');
    sidebarOverlay.classList.toggle('open');
  });
  sidebarOverlay.addEventListener('click', closeSidebar);

  document.querySelectorAll('.nav-item').forEach((el) => {
    el.addEventListener('click', () => {
      navigate(`/${el.dataset.route}`);
      closeSidebar();
    });
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await api.post('/api/auth/logout');
    window.location.href = '/login.html';
  });

  const searchInput = document.getElementById('globalSearch');
  let searchTimer;
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      clearTimeout(searchTimer);
      const q = searchInput.value.trim();
      if (q) navigate(`/search/${encodeURIComponent(q)}`);
    }
  });
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    const q = searchInput.value.trim();
    if (!q) return;
    searchTimer = setTimeout(() => navigate(`/search/${encodeURIComponent(q)}`), 500);
  });

  if (!window.location.hash) window.location.hash = '#/dashboard';
  renderRoute();
}

boot();
