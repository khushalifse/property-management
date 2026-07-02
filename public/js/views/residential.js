window.views = window.views || {};

(function () {
  window.views.residential = {
    async render(container, params) {
      if (params[0]) return renderPropertyDetail(container, params[0]);
      return renderList(container);
    },
  };

  async function renderList(container) {
    const properties = (await api.get('/api/properties')).filter((p) => p.type === 'residential');
    container.innerHTML = `
      <div class="view-header">
        <div><h1>Residential Properties</h1><div class="view-subtitle">Flats and tenants</div></div>
        <button class="btn btn-primary" id="addBtn"><i class="fa-solid fa-plus"></i> Add Property</button>
      </div>
      <div class="grid grid-3" id="grid"></div>
    `;
    document.getElementById('addBtn').addEventListener('click', () => openResidentialPropertyModal());
    const grid = document.getElementById('grid');
    if (!properties.length) {
      grid.innerHTML = `<div class="empty-state"><i class="fa-solid fa-house"></i>No residential properties yet.</div>`;
      return;
    }
    grid.innerHTML = properties.map((p) => `
      <div class="card property-card" data-id="${p.id}">
        ${cardActionsHtml(p.id)}
        <div class="pname"><i class="fa-solid fa-house"></i> ${escapeHtml(p.name)}</div>
        <div class="paddr">${escapeHtml(p.address || 'No address')}</div>
      </div>
    `).join('');
    grid.querySelectorAll('.property-card').forEach((el) => {
      el.addEventListener('click', () => navigate(`/residential/${el.dataset.id}`));
    });
    bindCardActions(grid, {
      onEdit: (id) => openPropertyModal(properties.find((p) => p.id === id)),
      onDelete: async (id) => {
        const p = properties.find((pr) => pr.id === id);
        if (!confirmAction(`Delete ${p.name}? This cannot be undone.`)) return;
        try {
          await api.del(`/api/properties/${id}`);
          toast('Property deleted', 'success');
          renderRoute();
        } catch (err) {
          toast(err.message, 'error');
        }
      },
    });
  }

  function openResidentialPropertyModal() {
    const body = `
      <div class="form-row"><label>Property Name</label><input id="f-name" /></div>
      <div class="form-row"><label>Address</label><input id="f-address" /></div>
      <div class="form-actions">
        <button class="btn" id="cancelBtn">Cancel</button>
        <button class="btn btn-primary" id="saveBtn">Create</button>
      </div>
    `;
    openModal('Add Residential Property', body, (modalBody, close) => {
      modalBody.querySelector('#cancelBtn').addEventListener('click', close);
      modalBody.querySelector('#saveBtn').addEventListener('click', async () => {
        const name = modalBody.querySelector('#f-name').value.trim();
        const address = modalBody.querySelector('#f-address').value.trim();
        if (!name) return toast('Name is required', 'error');
        try {
          await api.post('/api/properties', { name, address, type: 'residential' });
          close();
          renderRoute();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  }

  async function renderPropertyDetail(container, propertyId) {
    const [property, units] = await Promise.all([
      api.get(`/api/properties/${propertyId}`),
      api.get(`/api/units?propertyId=${propertyId}`),
    ]);

    const refresh = () => renderPropertyDetail(container, propertyId);

    container.innerHTML = `
      <div class="breadcrumb"><a href="#/residential">Residential</a> / ${escapeHtml(property.name)}</div>
      <div class="view-header">
        <div><h1>${escapeHtml(property.name)}</h1><div class="view-subtitle">${escapeHtml(property.address || '')}</div></div>
        <button class="btn btn-primary" id="addUnitBtn"><i class="fa-solid fa-plus"></i> Add Flat</button>
      </div>
      <div class="legend">
        ${legendItem('bed-occupied', 'Occupied')}
        ${legendItem('bed-vacant', 'Vacant')}
        ${legendItem('bed-reserved', 'Reserved')}
        ${legendItem('bed-maintenance', 'Maintenance')}
      </div>
      <div class="grid grid-4" id="unitGrid"></div>
    `;

    document.getElementById('addUnitBtn').addEventListener('click', () => openUnitModal(propertyId, 'residential', refresh));

    const grid = document.getElementById('unitGrid');
    if (!units.length) {
      grid.innerHTML = `<div class="empty-state"><i class="fa-solid fa-door-closed"></i>No flats yet. Add one to get started.</div>`;
      return;
    }
    grid.innerHTML = units.map((u) => unitCardHtml(u)).join('');
    grid.querySelectorAll('.unit-card').forEach((el) => {
      el.addEventListener('click', () => {
        const unit = units.find((u) => u.id === el.dataset.id);
        handleUnitClick(unit, 'residential', refresh);
      });
    });
    bindCardActions(grid, {
      onEdit: (id) => openEditUnitModal(units.find((u) => u.id === id), 'residential', refresh),
      onDelete: async (id) => {
        const u = units.find((un) => un.id === id);
        if (!confirmAction(`Delete ${u.name}? This cannot be undone.`)) return;
        try {
          await api.del(`/api/units/${id}`);
          toast('Deleted', 'success');
          refresh();
        } catch (err) {
          toast(err.message, 'error');
        }
      },
    });
    units.filter((u) => u.currentTenantId).forEach(async (u) => {
      const t = await api.get(`/api/tenants/${u.currentTenantId}`);
      const el = grid.querySelector(`[data-tenant-for="${u.id}"]`);
      if (el) el.textContent = t.name;
    });
  }

  function unitCardHtml(u) {
    return `
      <div class="unit-card" data-id="${u.id}">
        ${cardActionsHtml(u.id)}
        <div class="flex-between">
          <div class="uname">Flat ${escapeHtml(u.name)}</div>
          ${statusBadge(u.status)}
        </div>
        ${u.floorName ? `<div class="muted" style="font-size:12px">${escapeHtml(u.floorName)}</div>` : ''}
        <div class="utenant" data-tenant-for="${u.id}">${u.currentTenantId ? 'Loading tenant...' : 'No tenant assigned'}</div>
      </div>
    `;
  }

  function legendItem(cls, label) {
    return `<div class="legend-item"><span class="legend-dot ${cls}"></span>${label}</div>`;
  }
})();
