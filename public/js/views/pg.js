window.views = window.views || {};

(function () {
window.views.pg = {
  async render(container, params) {
    if (params[0]) return renderPropertyDetail(container, params[0]);
    return renderList(container);
  },
};

async function renderList(container) {
  const properties = (await api.get('/api/properties')).filter((p) => p.type === 'pg');
  container.innerHTML = `
    <div class="view-header">
      <div><h1>PG Properties</h1><div class="view-subtitle">Floors, rooms, beds, and residents</div></div>
      <button class="btn btn-primary" id="addBtn"><i class="fa-solid fa-plus"></i> Add PG Property</button>
    </div>
    <div class="grid grid-3" id="grid"></div>
  `;
  document.getElementById('addBtn').addEventListener('click', () => openPgPropertyModal());
  const grid = document.getElementById('grid');
  if (!properties.length) {
    grid.innerHTML = `<div class="empty-state"><i class="fa-solid fa-bed"></i>No PG properties yet.</div>`;
    return;
  }
  grid.innerHTML = properties.map((p) => `
    <div class="card property-card" data-id="${p.id}">
      ${cardActionsHtml(p.id)}
      <div class="pname"><i class="fa-solid fa-bed"></i> ${escapeHtml(p.name)}</div>
      <div class="paddr">${escapeHtml(p.address || 'No address')}</div>
    </div>
  `).join('');
  grid.querySelectorAll('.property-card').forEach((el) => {
    el.addEventListener('click', () => navigate(`/pg/${el.dataset.id}`));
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

function openPgPropertyModal() {
  const body = `
    <div class="form-row"><label>Property Name</label><input id="f-name" /></div>
    <div class="form-row"><label>Address</label><input id="f-address" /></div>
    <div class="form-actions">
      <button class="btn" id="cancelBtn">Cancel</button>
      <button class="btn btn-primary" id="saveBtn">Create</button>
    </div>
  `;
  openModal('Add PG Property', body, (modalBody, close) => {
    modalBody.querySelector('#cancelBtn').addEventListener('click', close);
    modalBody.querySelector('#saveBtn').addEventListener('click', async () => {
      const name = modalBody.querySelector('#f-name').value.trim();
      const address = modalBody.querySelector('#f-address').value.trim();
      if (!name) return toast('Name is required', 'error');
      try {
        await api.post('/api/properties', { name, address, type: 'pg' });
        close();
        renderRoute();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

async function renderPropertyDetail(container, propertyId) {
  const [property, beds] = await Promise.all([
    api.get(`/api/properties/${propertyId}`),
    api.get(`/api/units?propertyId=${propertyId}&type=bed`),
  ]);

  const refresh = () => renderPropertyDetail(container, propertyId);

  container.innerHTML = `
    <div class="breadcrumb"><a href="#/pg">PG</a> / ${escapeHtml(property.name)}</div>
    <div class="view-header">
      <div><h1>${escapeHtml(property.name)}</h1><div class="view-subtitle">${escapeHtml(property.address || '')}</div></div>
      <button class="btn btn-primary" id="addBedBtn"><i class="fa-solid fa-plus"></i> Add Bed</button>
    </div>
    <div class="legend">
      <div class="legend-item"><span class="legend-dot bed-occupied"></span>Occupied</div>
      <div class="legend-item"><span class="legend-dot bed-vacant"></span>Vacant</div>
      <div class="legend-item"><span class="legend-dot bed-reserved"></span>Reserved</div>
      <div class="legend-item"><span class="legend-dot bed-maintenance"></span>Maintenance</div>
    </div>
    <div id="roomsContainer"></div>
  `;

  document.getElementById('addBedBtn').addEventListener('click', () => openUnitModal(propertyId, 'pg', refresh));

  const roomsContainer = document.getElementById('roomsContainer');
  if (!beds.length) {
    roomsContainer.innerHTML = `<div class="empty-state"><i class="fa-solid fa-bed"></i>No beds yet. Add floors/rooms/beds to get started.</div>`;
    return;
  }

  // Group beds by floor -> room
  const floors = new Map();
  beds.forEach((b) => {
    const floorKey = b.floorName || 'Unassigned Floor';
    if (!floors.has(floorKey)) floors.set(floorKey, new Map());
    const rooms = floors.get(floorKey);
    const roomKey = b.roomName || 'Unassigned Room';
    if (!rooms.has(roomKey)) rooms.set(roomKey, []);
    rooms.get(roomKey).push(b);
  });

  let html = '';
  for (const [floorName, rooms] of floors) {
    html += `<div class="section-title">${escapeHtml(floorName)}</div>`;
    for (const [roomName, roomBeds] of rooms) {
      html += `<div class="room-block"><h3>${escapeHtml(roomName)}</h3><div class="bed-grid">`;
      roomBeds.forEach((b) => {
        html += `
          <div class="bed-chip bed-${b.status}" data-id="${b.id}">
            ${cardActionsHtml(b.id)}
            <div class="bname">${escapeHtml(b.name)}</div>
            <div class="bsub" data-tenant-for="${b.id}">${b.currentTenantId ? '...' : (b.status === 'reserved' ? 'Reserved' : (b.status === 'maintenance' ? 'Maintenance' : 'Vacant'))}</div>
            ${b.bedType ? `<div class="bsub2">${escapeHtml(b.bedType)}</div>` : ''}
          </div>
        `;
      });
      html += `</div></div>`;
    }
  }
  roomsContainer.innerHTML = html;

  roomsContainer.querySelectorAll('.bed-chip').forEach((el) => {
    el.addEventListener('click', () => {
      const bed = beds.find((b) => b.id === el.dataset.id);
      handleUnitClick(bed, 'pg', refresh);
    });
  });
  bindCardActions(roomsContainer, {
    onEdit: (id) => openEditUnitModal(beds.find((b) => b.id === id), 'pg', refresh),
    onDelete: async (id) => {
      const b = beds.find((bd) => bd.id === id);
      if (!confirmAction(`Delete ${b.name}? This cannot be undone.`)) return;
      try {
        await api.del(`/api/units/${id}`);
        toast('Deleted', 'success');
        refresh();
      } catch (err) {
        toast(err.message, 'error');
      }
    },
  });

  beds.filter((b) => b.currentTenantId).forEach(async (b) => {
    const t = await api.get(`/api/tenants/${b.currentTenantId}`);
    const el = roomsContainer.querySelector(`[data-tenant-for="${b.id}"]`);
    if (el) el.textContent = t.name;
  });
}
})();
