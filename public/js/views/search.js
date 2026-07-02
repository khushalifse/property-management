window.views = window.views || {};

const PROPERTY_ROUTE_BY_TYPE = { residential: 'residential', commercial: 'commercial', pg: 'pg' };

window.views.search = {
  async render(container, params) {
    const q = params.join('/');
    document.getElementById('globalSearch').value = q;
    const results = await api.get(`/api/search?q=${encodeURIComponent(q)}`);
    const properties = await api.get('/api/properties');
    const propById = Object.fromEntries(properties.map((p) => [p.id, p]));

    const total = results.properties.length + results.units.length + results.tenants.length;

    container.innerHTML = `
      <div class="view-header">
        <div><h1>Search Results</h1><div class="view-subtitle">${total} result${total === 1 ? '' : 's'} for "${escapeHtml(q)}"</div></div>
      </div>

      ${section('Properties', results.properties.map((p) => `
        <tr data-nav="/${PROPERTY_ROUTE_BY_TYPE[p.type]}/${p.id}" style="cursor:pointer"><td>${escapeHtml(p.name)}</td><td>${escapeHtml(p.type)}</td><td>${escapeHtml(p.address || '-')}</td></tr>
      `), ['Name', 'Type', 'Address'])}

      ${section('Units', results.units.map((u) => `
        <tr data-nav="/${PROPERTY_ROUTE_BY_TYPE[propById[u.propertyId]?.type || 'residential']}/${u.propertyId}" style="cursor:pointer">
          <td>${escapeHtml(u.name)}</td><td>${escapeHtml(u.propertyName)}</td><td>${escapeHtml(u.tenantName || '-')}</td><td>${statusBadge(u.status)}</td>
        </tr>
      `), ['Unit', 'Property', 'Tenant', 'Status'])}

      ${section('Tenants', results.tenants.map((t) => `
        <tr data-nav="/${PROPERTY_ROUTE_BY_TYPE[propById[t.propertyId]?.type || 'residential']}/${t.propertyId}" style="cursor:pointer">
          <td>${escapeHtml(t.name)}</td><td>${escapeHtml(t.propertyName)}</td><td>${escapeHtml(t.unitName)}</td><td>${escapeHtml(t.phone || '-')}</td>
        </tr>
      `), ['Name', 'Property', 'Unit', 'Phone'])}

      ${total === 0 ? `<div class="empty-state"><i class="fa-solid fa-magnifying-glass"></i>No matches found</div>` : ''}
    `;

    container.querySelectorAll('[data-nav]').forEach((row) => {
      row.addEventListener('click', () => navigate(row.dataset.nav));
    });
  },
};

function section(title, rowsHtml, headers) {
  if (!rowsHtml.length) return '';
  return `
    <div class="section-title">${title}</div>
    <div class="table-wrap">
      <table>
        <thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${rowsHtml.join('')}</tbody>
      </table>
    </div>
  `;
}
