window.views = window.views || {};

const PROPERTY_TYPE_ROUTE = { residential: 'residential', commercial: 'commercial', pg: 'pg' };
const PROPERTY_TYPE_LABEL = { residential: 'Residential', commercial: 'Commercial', pg: 'PG' };
const PROPERTY_TYPE_ICON = { residential: 'fa-house', commercial: 'fa-shop', pg: 'fa-bed' };

async function unitCountsForProperty(propertyId) {
  const units = await api.get(`/api/units?propertyId=${propertyId}`);
  return {
    total: units.length,
    occupied: units.filter((u) => u.status === 'occupied').length,
    vacant: units.filter((u) => u.status === 'vacant').length,
  };
}

window.views.properties = {
  async render(container) {
    const properties = await api.get('/api/properties');

    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1>Properties</h1>
          <div class="view-subtitle">${properties.length} propert${properties.length === 1 ? 'y' : 'ies'} in your portfolio</div>
        </div>
        <button class="btn btn-primary" id="addPropertyBtn"><i class="fa-solid fa-plus"></i> Add Property</button>
      </div>
      <div class="grid grid-3" id="propertyGrid"></div>
    `;

    document.getElementById('addPropertyBtn').addEventListener('click', () => openPropertyModal());

    const grid = document.getElementById('propertyGrid');
    if (!properties.length) {
      grid.innerHTML = `<div class="empty-state"><i class="fa-solid fa-city"></i>No properties yet. Add your first property to get started.</div>`;
      return;
    }

    grid.innerHTML = properties.map((p) => `
      <div class="card property-card" data-id="${p.id}" data-type="${p.type}">
        ${cardActionsHtml(p.id)}
        <div class="flex-between">
          <div class="pname"><i class="fa-solid ${PROPERTY_TYPE_ICON[p.type]}"></i> ${escapeHtml(p.name)}</div>
          <span class="badge" style="background:var(--accent-soft);color:var(--accent-strong)">${PROPERTY_TYPE_LABEL[p.type]}</span>
        </div>
        <div class="paddr">${escapeHtml(p.address || 'No address')}</div>
        <div class="pmeta" data-meta="${p.id}"><span class="muted">Loading units...</span></div>
      </div>
    `).join('');

    grid.querySelectorAll('.property-card').forEach((el) => {
      el.addEventListener('click', () => {
        navigate(`/${PROPERTY_TYPE_ROUTE[el.dataset.type]}/${el.dataset.id}`);
      });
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

    properties.forEach(async (p) => {
      const counts = await unitCountsForProperty(p.id);
      const metaEl = grid.querySelector(`[data-meta="${p.id}"]`);
      if (metaEl) {
        metaEl.innerHTML = `<span><i class="fa-solid fa-door-closed"></i> ${counts.total} units</span><span><i class="fa-solid fa-circle-check"></i> ${counts.occupied} occupied</span><span><i class="fa-solid fa-circle"></i> ${counts.vacant} vacant</span>`;
      }
    });
  },
};

function openPropertyModal(existing) {
  const isEdit = !!existing;
  const body = `
    <div class="form-row">
      <label>Property Name</label>
      <input id="f-name" value="${escapeHtml(existing?.name || '')}" />
    </div>
    <div class="form-row">
      <label>Type</label>
      <select id="f-type" ${isEdit ? 'disabled' : ''}>
        <option value="residential" ${existing?.type === 'residential' ? 'selected' : ''}>Residential</option>
        <option value="commercial" ${existing?.type === 'commercial' ? 'selected' : ''}>Commercial</option>
        <option value="pg" ${existing?.type === 'pg' ? 'selected' : ''}>PG</option>
      </select>
    </div>
    <div class="form-row">
      <label>Address</label>
      <input id="f-address" value="${escapeHtml(existing?.address || '')}" />
    </div>
    <div class="form-row">
      <label>Notes</label>
      <textarea id="f-notes">${escapeHtml(existing?.notes || '')}</textarea>
    </div>
    <div class="form-actions">
      <button class="btn" id="cancelBtn">Cancel</button>
      <button class="btn btn-primary" id="saveBtn">${isEdit ? 'Save Changes' : 'Create Property'}</button>
    </div>
  `;

  openModal(isEdit ? 'Edit Property' : 'Add Property', body, (modalBody, close) => {
    modalBody.querySelector('#cancelBtn').addEventListener('click', close);
    modalBody.querySelector('#saveBtn').addEventListener('click', async () => {
      const name = modalBody.querySelector('#f-name').value.trim();
      const type = modalBody.querySelector('#f-type').value;
      const address = modalBody.querySelector('#f-address').value.trim();
      const notes = modalBody.querySelector('#f-notes').value.trim();
      if (!name) return toast('Property name is required', 'error');
      try {
        if (isEdit) {
          await api.put(`/api/properties/${existing.id}`, { name, address, notes });
          toast('Property updated', 'success');
        } else {
          await api.post('/api/properties', { name, type, address, notes });
          toast('Property created', 'success');
        }
        close();
        renderRoute();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}
