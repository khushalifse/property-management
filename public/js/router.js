const PAGE_TITLES = {
  dashboard: 'Dashboard',
  properties: 'Properties',
  residential: 'Residential',
  commercial: 'Commercial',
  pg: 'PG',
  tenants: 'Tenants / Residents',
  rent: 'Rent Tracker',
  expenses: 'Expenses',
  brokerage: 'Brokerage',
  agreements: 'Agreements',
  reminders: 'Reminders',
  documents: 'Documents',
  reports: 'Reports',
  settings: 'Settings',
  search: 'Search Results',
};

function parseHash() {
  const raw = window.location.hash.startsWith('#/') ? window.location.hash.slice(2) : '';
  const parts = raw.split('/').filter((p) => p.length > 0).map(decodeURIComponent);
  return { route: parts[0] || 'dashboard', params: parts.slice(1) };
}

function navigate(hash) {
  window.location.hash = hash;
}

async function renderRoute() {
  const { route, params } = parseHash();
  const container = document.getElementById('app');
  const navBase = route in PAGE_TITLES ? route : 'dashboard';

  document.querySelectorAll('.nav-item').forEach((el) => {
    el.classList.toggle('active', el.dataset.route === navBase);
  });
  document.getElementById('pageTitle').textContent = PAGE_TITLES[navBase] || 'PropertyOS Lite';

  const view = window.views && window.views[route];
  if (!view) {
    container.innerHTML = '<div class="empty-state"><i class="fa-solid fa-circle-question"></i>Page not found</div>';
    return;
  }
  container.innerHTML = '<div class="empty-state"><i class="fa-solid fa-spinner fa-spin"></i>Loading...</div>';
  try {
    await view.render(container, params);
    container.classList.remove('view-fade');
    void container.offsetWidth;
    container.classList.add('view-fade');
  } catch (err) {
    console.error(err);
    container.innerHTML = `<div class="empty-state"><i class="fa-solid fa-triangle-exclamation"></i>${escapeHtml(err.message)}</div>`;
  }
}

window.addEventListener('hashchange', renderRoute);
