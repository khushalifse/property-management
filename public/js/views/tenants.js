window.views = window.views || {};

window.views.tenants = {
  async render(container) {
    const [tenants, units, properties] = await Promise.all([
      api.get('/api/tenants'),
      api.get('/api/units'),
      api.get('/api/properties'),
    ]);

    const unitById = Object.fromEntries(units.map((u) => [u.id, u]));
    const propById = Object.fromEntries(properties.map((p) => [p.id, p]));

    container.innerHTML = `
      <div class="view-header">
        <div><h1>Tenants / Residents</h1><div class="view-subtitle">Master list of all occupants</div></div>
      </div>
      <div class="tabs">
        <div class="tab active" data-filter="active">Active</div>
        <div class="tab" data-filter="movedOut">Moved Out</div>
        <div class="tab" data-filter="all">All</div>
      </div>
      <div class="table-wrap" id="tableWrap"></div>
    `;

    const renderTable = (filter) => {
      const rows = tenants.filter((t) => filter === 'all' || t.status === filter);
      const wrap = document.getElementById('tableWrap');
      if (!rows.length) {
        wrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-users"></i>No tenants found</div>`;
        return;
      }
      wrap.innerHTML = `
        <table>
          <thead><tr><th>Name</th><th>Property</th><th>Unit</th><th>Phone</th><th>Rent</th><th>Status</th></tr></thead>
          <tbody>
            ${rows.map((t) => {
              const unit = unitById[t.unitId];
              const prop = propById[t.propertyId];
              return `
                <tr data-id="${t.id}" style="cursor:pointer">
                  <td>${escapeHtml(t.companyName || t.name)}</td>
                  <td>${escapeHtml(prop ? prop.name : '-')}</td>
                  <td>${escapeHtml(unit ? unit.name : '-')}</td>
                  <td>${escapeHtml(t.phone || '-')}</td>
                  <td>${formatCurrency(t.rent)} <span class="muted">/${t.rentFrequency === 'annual' ? 'yr' : 'mo'}</span></td>
                  <td>${statusBadge(t.status)}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
      wrap.querySelectorAll('tr[data-id]').forEach((row) => {
        row.addEventListener('click', () => {
          const tenant = rows.find((t) => t.id === row.dataset.id);
          const prop = propById[tenant.propertyId];
          const unit = unitById[tenant.unitId];
          openTenantDetailModal(tenant, unit, prop ? prop.type : 'residential', () => window.views.tenants.render(container));
        });
      });
    };

    container.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        container.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        renderTable(tab.dataset.filter);
      });
    });

    renderTable('active');
  },
};
