// Shared tenant/unit modal helpers reused by residential, commercial and PG views.

const FLOOR_OPTIONS = ['Ground Floor', '1st Floor', '2nd Floor', '3rd Floor', '4th Floor', '5th Floor'];

// Small hover-revealed Edit/Delete icon pair reused on property/unit/bed cards.
function cardActionsHtml(id) {
  return `
    <div class="card-actions">
      <button class="card-icon-btn" data-edit-id="${id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
      <button class="card-icon-btn danger" data-delete-id="${id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
    </div>
  `;
}

// Wires click handlers for cardActionsHtml() buttons inside `container`, stopping
// propagation so the card's own click handler (navigate/open modal) doesn't fire.
function bindCardActions(container, { onEdit, onDelete }) {
  container.querySelectorAll('[data-edit-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onEdit(btn.dataset.editId);
    });
  });
  container.querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onDelete(btn.dataset.deleteId);
    });
  });
}

function dueDayPickerHtml(dueDay) {
  const day = dueDay ?? 1;
  return `
    <div class="form-row">
      <label>Rent Due Day</label>
      <div class="day-picker">
        <button type="button" class="day-picker-trigger" id="t-dueDayTrigger"><i class="fa-solid fa-calendar-day"></i> <span id="t-dueDayLabel">Day ${day}</span></button>
        <input type="hidden" id="t-dueDay" value="${day}" />
        <div class="day-picker-grid" id="t-dueDayGrid" hidden>
          ${Array.from({ length: 28 }, (_, i) => i + 1).map((d) => `<button type="button" class="day-cell ${d === day ? 'active' : ''}" data-day="${d}">${d}</button>`).join('')}
        </div>
      </div>
    </div>
  `;
}

function bindDueDayPicker(modalBody) {
  const trigger = modalBody.querySelector('#t-dueDayTrigger');
  const grid = modalBody.querySelector('#t-dueDayGrid');
  const hidden = modalBody.querySelector('#t-dueDay');
  const label = modalBody.querySelector('#t-dueDayLabel');
  trigger.addEventListener('click', (e) => {
    e.preventDefault();
    grid.hidden = !grid.hidden;
  });
  grid.querySelectorAll('.day-cell').forEach((cell) => {
    cell.addEventListener('click', () => {
      hidden.value = cell.dataset.day;
      label.textContent = `Day ${cell.dataset.day}`;
      grid.querySelectorAll('.day-cell').forEach((c) => c.classList.remove('active'));
      cell.classList.add('active');
      grid.hidden = true;
    });
  });
  document.addEventListener('click', (e) => {
    if (grid.hidden) return;
    if (!trigger.contains(e.target) && !grid.contains(e.target)) grid.hidden = true;
  });
}

function bindBrokerageFields(modalBody) {
  const typeSel = modalBody.querySelector('#t-brokerageType');
  const valueInput = modalBody.querySelector('#t-brokerageValue');
  const rentInput = modalBody.querySelector('#t-rent');
  const label = modalBody.querySelector('#t-brokerageValueLabel');
  const hint = modalBody.querySelector('#t-brokerageComputed');
  const recompute = () => {
    const rent = Number(rentInput.value || 0);
    const value = Number(valueInput.value || 0);
    const isPct = typeSel.value === 'percentage';
    label.textContent = isPct ? 'Percentage (%)' : 'Fixed Amount (Rs.)';
    const amount = isPct ? Math.round((rent * value) / 100) : value;
    hint.textContent = `Brokerage amount: ${formatCurrency(amount)}`;
  };
  typeSel.addEventListener('change', recompute);
  valueInput.addEventListener('input', recompute);
  rentInput.addEventListener('input', recompute);
  recompute();
}

function tenantFormFields(propertyType, existing) {
  const isCommercial = propertyType === 'commercial';
  const isPg = propertyType === 'pg';
  const e = existing || {};
  return `
    <div class="form-grid">
      <div class="form-row"><label>${isCommercial ? 'Contact Person' : 'Name'}</label><input id="t-name" value="${escapeHtml(e.name || '')}" /></div>
      <div class="form-row"><label>Phone</label><input id="t-phone" value="${escapeHtml(e.phone || '')}" /></div>
      <div class="form-row">
        <label>WhatsApp Number</label>
        <input id="t-whatsapp" value="${escapeHtml(e.whatsapp || '')}" />
        <div class="field-hint">Leave blank to use the phone number above</div>
      </div>
      <div class="form-row"><label>Email</label><input id="t-email" value="${escapeHtml(e.email || '')}" /></div>
      <div class="form-row"><label>Rent Amount (Rs.)</label><input id="t-rent" type="number" value="${e.rent ?? ''}" /></div>
      <div class="form-row">
        <label>Billing Frequency</label>
        <select id="t-rentFrequency">
          <option value="monthly" ${(e.rentFrequency || 'monthly') === 'monthly' ? 'selected' : ''}>Monthly</option>
          <option value="annual" ${e.rentFrequency === 'annual' ? 'selected' : ''}>Annual</option>
        </select>
      </div>
      <div class="form-row"><label>Deposit (Rs.)</label><input id="t-deposit" type="number" value="${e.deposit ?? ''}" /></div>
      ${dueDayPickerHtml(e.dueDay)}
      <div class="form-row"><label>Aadhaar</label><input id="t-aadhaar" value="${escapeHtml(e.aadhaar || '')}" /></div>
      <div class="form-row"><label>Agreement Start</label><input id="t-agreementStart" type="date" value="${e.agreementStart || ''}" /></div>
      <div class="form-row"><label>Agreement End</label><input id="t-agreementEnd" type="date" value="${e.agreementEnd || ''}" /></div>
      <div class="form-row"><label>Emergency Contact</label><input id="t-emergencyContact" value="${escapeHtml(e.emergencyContact || '')}" /></div>
      ${!existing ? `<div class="form-row"><label>Move-in Date</label><input id="t-moveInDate" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>` : ''}
    </div>
    ${isCommercial ? `
      <div class="section-title" style="margin-top:6px">Company Details</div>
      <div class="form-grid">
        <div class="form-row"><label>Company Name</label><input id="t-companyName" value="${escapeHtml(e.companyName || '')}" /></div>
        <div class="form-row"><label>GST Number</label><input id="t-gstNumber" value="${escapeHtml(e.gstNumber || '')}" /></div>
        <div class="form-row"><label>PAN</label><input id="t-pan" value="${escapeHtml(e.pan || '')}" /></div>
        <div class="form-row checkbox-row" style="align-self:end"><input type="checkbox" id="t-gstApplicable" ${e.gstApplicable ? 'checked' : ''} /><label style="margin:0">GST Applicable</label></div>
      </div>
    ` : ''}
    ${isPg ? `
      <div class="section-title" style="margin-top:6px">PG Details</div>
      <div class="form-grid">
        <div class="form-row"><label>Parent Contact</label><input id="t-parentContact" value="${escapeHtml(e.parentContact || '')}" /></div>
        <div class="form-row"><label>College</label><input id="t-college" value="${escapeHtml(e.college || '')}" /></div>
        <div class="form-row"><label>Company / Employer</label><input id="t-employer" value="${escapeHtml(e.employer || '')}" /></div>
      </div>
    ` : ''}
    <div class="section-title" style="margin-top:6px">Brokerage</div>
    <div class="form-grid">
      <div class="form-row">
        <label>Type</label>
        <select id="t-brokerageType">
          <option value="percentage" ${(e.brokerageType || 'percentage') === 'percentage' ? 'selected' : ''}>Percentage of Rent</option>
          <option value="fixed" ${e.brokerageType === 'fixed' ? 'selected' : ''}>Fixed Amount</option>
        </select>
      </div>
      <div class="form-row"><label id="t-brokerageValueLabel">Percentage (%)</label><input id="t-brokerageValue" type="number" min="0" value="${e.brokerageValue ?? ''}" /></div>
    </div>
    <div class="field-hint" id="t-brokerageComputed">Brokerage amount: Rs.0</div>
    <div class="form-row" style="margin-top:13px"><label>Notes</label><textarea id="t-notes">${escapeHtml(e.notes || '')}</textarea></div>
  `;
}

function readTenantForm(modalBody, propertyType) {
  const val = (id) => modalBody.querySelector(id)?.value?.trim();
  const rent = Number(val('#t-rent') || 0);
  const brokerageType = modalBody.querySelector('#t-brokerageType')?.value || 'percentage';
  const brokerageValue = Number(val('#t-brokerageValue') || 0);
  const payload = {
    name: val('#t-name'),
    phone: val('#t-phone'),
    whatsapp: val('#t-whatsapp') || val('#t-phone'),
    email: val('#t-email'),
    rent,
    rentFrequency: modalBody.querySelector('#t-rentFrequency')?.value || 'monthly',
    deposit: Number(val('#t-deposit') || 0),
    dueDay: Number(val('#t-dueDay') || 1),
    aadhaar: val('#t-aadhaar'),
    agreementStart: val('#t-agreementStart'),
    agreementEnd: val('#t-agreementEnd'),
    emergencyContact: val('#t-emergencyContact'),
    brokerageType,
    brokerageValue,
    brokerageAmount: brokerageType === 'percentage' ? Math.round((rent * brokerageValue) / 100) : brokerageValue,
    notes: val('#t-notes'),
  };
  if (modalBody.querySelector('#t-moveInDate')) payload.moveInDate = val('#t-moveInDate');
  if (propertyType === 'commercial') {
    payload.isCompany = true;
    payload.companyName = val('#t-companyName');
    payload.gstNumber = val('#t-gstNumber');
    payload.pan = val('#t-pan');
    payload.gstApplicable = !!modalBody.querySelector('#t-gstApplicable')?.checked;
  }
  if (propertyType === 'pg') {
    payload.parentContact = val('#t-parentContact');
    payload.college = val('#t-college');
    payload.employer = val('#t-employer');
  }
  return payload;
}

function openAssignTenantModal(unit, propertyType, onDone) {
  const body = `
    ${tenantFormFields(propertyType, null)}
    <div class="form-actions">
      <button class="btn" id="cancelBtn">Cancel</button>
      <button class="btn btn-primary" id="saveBtn">Assign & Save</button>
    </div>
  `;
  openModal(`Assign Tenant — ${unit.name}`, body, (modalBody, close) => {
    bindDueDayPicker(modalBody);
    bindBrokerageFields(modalBody);
    modalBody.querySelector('#cancelBtn').addEventListener('click', close);
    modalBody.querySelector('#saveBtn').addEventListener('click', async () => {
      const payload = readTenantForm(modalBody, propertyType);
      if (!payload.name || !payload.rent) return toast('Name and rent are required', 'error');
      try {
        await api.post('/api/tenants', { unitId: unit.id, ...payload });
        toast('Tenant assigned', 'success');
        close();
        onDone && onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

function openEditTenantModal(tenant, propertyType, onDone) {
  const body = `
    ${tenantFormFields(propertyType, tenant)}
    <div class="form-actions">
      <button class="btn" id="cancelBtn">Cancel</button>
      <button class="btn btn-primary" id="saveBtn">Save Changes</button>
    </div>
  `;
  openModal(`Edit — ${tenant.name}`, body, (modalBody, close) => {
    bindDueDayPicker(modalBody);
    bindBrokerageFields(modalBody);
    modalBody.querySelector('#cancelBtn').addEventListener('click', close);
    modalBody.querySelector('#saveBtn').addEventListener('click', async () => {
      const payload = readTenantForm(modalBody, propertyType);
      try {
        await api.put(`/api/tenants/${tenant.id}`, payload);
        toast('Tenant updated', 'success');
        close();
        onDone && onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

async function openTenantDetailModal(tenant, unit, propertyType, onDone) {
  const body = `
    <div class="flex-between" style="margin-bottom:14px">
      ${statusBadge(tenant.status)}
      <div class="flex gap-8">
        <a class="btn btn-sm" href="${waLink(tenant.whatsapp, `Hi ${tenant.name},`)}" target="_blank"><i class="fa-brands fa-whatsapp wa-btn"></i> WhatsApp</a>
        <button class="btn btn-sm" id="editTenantBtn"><i class="fa-solid fa-pen"></i> Edit</button>
      </div>
    </div>
    <div class="form-grid">
      <div><div class="muted" style="font-size:12px">Phone</div><div>${escapeHtml(tenant.phone || '-')}</div></div>
      <div><div class="muted" style="font-size:12px">Email</div><div>${escapeHtml(tenant.email || '-')}</div></div>
      <div><div class="muted" style="font-size:12px">Rent</div><div>${formatCurrency(tenant.rent)} <span class="muted">/ ${tenant.rentFrequency === 'annual' ? 'year' : 'month'}</span></div></div>
      <div><div class="muted" style="font-size:12px">Deposit</div><div>${formatCurrency(tenant.deposit)}</div></div>
      <div><div class="muted" style="font-size:12px">Agreement Start</div><div>${formatDate(tenant.agreementStart)}</div></div>
      <div><div class="muted" style="font-size:12px">Agreement End</div><div>${formatDate(tenant.agreementEnd)}</div></div>
      ${tenant.companyName ? `<div><div class="muted" style="font-size:12px">Company</div><div>${escapeHtml(tenant.companyName)}</div></div>` : ''}
      ${tenant.college ? `<div><div class="muted" style="font-size:12px">College</div><div>${escapeHtml(tenant.college)}</div></div>` : ''}
      <div>
        <div class="muted" style="font-size:12px">Brokerage</div>
        <div class="flex gap-8" style="align-items:center">
          ${formatCurrency(tenant.brokerageAmount || 0)}
          ${statusBadge(tenant.brokerageStatus === 'paid' ? 'paid' : 'pending')}
        </div>
      </div>
    </div>
    ${tenant.notes ? `<div style="margin-top:10px"><div class="muted" style="font-size:12px">Notes</div><div>${escapeHtml(tenant.notes)}</div></div>` : ''}
    <div class="form-actions" style="justify-content:space-between">
      <div class="flex gap-8">
        <button class="btn" id="viewDocsBtn"><i class="fa-solid fa-folder-open"></i> Documents</button>
        ${tenant.brokerageStatus !== 'paid' && (tenant.brokerageAmount || 0) > 0 ? `<button class="btn btn-sm btn-success" id="payBrokerageBtn"><i class="fa-solid fa-check"></i> Mark Brokerage Paid</button>` : ''}
      </div>
      <div class="flex gap-8">
        ${tenant.status === 'active' ? `<button class="btn btn-danger" id="moveOutBtn"><i class="fa-solid fa-door-open"></i> Mark Vacant / Move Out</button>` : ''}
        <button class="btn btn-danger" id="deleteTenantBtn"><i class="fa-solid fa-trash"></i> Delete Permanently</button>
      </div>
    </div>
  `;
  openModal(tenant.name, body, (modalBody, close) => {
    modalBody.querySelector('#editTenantBtn').addEventListener('click', () => {
      close();
      openEditTenantModal(tenant, propertyType, onDone);
    });
    modalBody.querySelector('#viewDocsBtn').addEventListener('click', () => {
      close();
      navigate(`/documents/${tenant.id}`);
    });
    const payBrokerageBtn = modalBody.querySelector('#payBrokerageBtn');
    if (payBrokerageBtn) {
      payBrokerageBtn.addEventListener('click', async () => {
        try {
          await api.patch(`/api/tenants/${tenant.id}/brokerage/pay`, {});
          toast('Brokerage marked as paid', 'success');
          close();
          onDone && onDone();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    }
    const moveOutBtn = modalBody.querySelector('#moveOutBtn');
    if (moveOutBtn) {
      moveOutBtn.addEventListener('click', async () => {
        if (!confirmAction(`Move out ${tenant.name} and vacate ${unit.name}?`)) return;
        try {
          await api.post(`/api/tenants/${tenant.id}/moveout`, {});
          toast('Tenant moved out, unit vacated', 'success');
          close();
          onDone && onDone();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    }
    modalBody.querySelector('#deleteTenantBtn').addEventListener('click', async () => {
      if (!confirmAction(`Permanently delete ${tenant.name}? This also removes their rent history and documents. This cannot be undone.`)) return;
      try {
        await api.del(`/api/tenants/${tenant.id}`);
        toast('Tenant deleted', 'success');
        close();
        onDone && onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

async function handleUnitClick(unit, propertyType, onDone) {
  if (unit.status === 'occupied' && unit.currentTenantId) {
    const tenant = await api.get(`/api/tenants/${unit.currentTenantId}`);
    openTenantDetailModal(tenant, unit, propertyType, onDone);
  } else {
    openUnitStatusModal(unit, propertyType, onDone);
  }
}

function openUnitStatusModal(unit, propertyType, onDone) {
  const body = `
    <div class="form-row"><label>Current Status</label><div>${statusBadge(unit.status)}</div></div>
    <div class="form-row">
      <label>Change Status</label>
      <select id="statusSelect">
        <option value="vacant" ${unit.status === 'vacant' ? 'selected' : ''}>Vacant</option>
        <option value="reserved" ${unit.status === 'reserved' ? 'selected' : ''}>Reserved</option>
        <option value="maintenance" ${unit.status === 'maintenance' ? 'selected' : ''}>Maintenance</option>
      </select>
    </div>
    <div class="form-actions" style="justify-content:space-between">
      <button class="btn btn-primary" id="assignBtn"><i class="fa-solid fa-user-plus"></i> Assign Tenant</button>
      <div class="flex gap-8">
        <button class="btn" id="editUnitBtn"><i class="fa-solid fa-pen"></i> Edit</button>
        <button class="btn" id="cancelBtn">Cancel</button>
        <button class="btn" id="saveStatusBtn">Update Status</button>
      </div>
    </div>
  `;
  openModal(unit.name, body, (modalBody, close) => {
    modalBody.querySelector('#cancelBtn').addEventListener('click', close);
    modalBody.querySelector('#editUnitBtn').addEventListener('click', () => {
      close();
      openEditUnitModal(unit, propertyType, onDone);
    });
    modalBody.querySelector('#assignBtn').addEventListener('click', () => {
      close();
      openAssignTenantModal(unit, propertyType, onDone);
    });
    modalBody.querySelector('#saveStatusBtn').addEventListener('click', async () => {
      const status = modalBody.querySelector('#statusSelect').value;
      try {
        await api.patch(`/api/units/${unit.id}/status`, { status });
        toast('Status updated', 'success');
        close();
        onDone && onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

// Plain fixed Floor dropdown — no free-text option, so there's nothing to
// mistype or leave blank. Pass optional=true for residential (a flat may not
// have a floor on record); PG beds always require one.
function floorSelectHtml(current, optional) {
  return `
    <div class="form-row">
      <label>Floor${optional ? ' <span class="muted">(optional)</span>' : ''}</label>
      <select id="u-floor-select">
        ${optional ? `<option value="" ${!current ? 'selected' : ''}>No floor</option>` : ''}
        ${FLOOR_OPTIONS.map((f) => `<option value="${escapeHtml(f)}" ${f === current ? 'selected' : ''}>${escapeHtml(f)}</option>`).join('')}
      </select>
    </div>
  `;
}

// Room dropdown-with-add-new, scoped to whichever floor is currently selected
// (existing rooms on that floor become dropdown options; "+ Add New Room"
// reveals a text input). Used for PG beds only — residential has no room concept.
function roomFieldHtml(existingBeds, currentFloor, currentRoom) {
  const roomsForFloor = [...new Set(existingBeds.filter((b) => b.floorName === currentFloor && b.roomName).map((b) => b.roomName))].sort();
  const roomKnown = currentRoom && roomsForFloor.includes(currentRoom);
  const roomOptions = roomsForFloor.map((r) => `<option value="${escapeHtml(r)}" ${r === currentRoom ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('');
  return `
    <div class="form-row">
      <label>Room</label>
      <select id="u-room-select">
        ${roomOptions}
        <option value="__new__" ${!roomKnown ? 'selected' : ''}>+ Add New Room</option>
      </select>
      <input id="u-room-new" style="margin-top:8px;${!roomKnown ? '' : 'display:none'}" value="${!roomKnown ? escapeHtml(currentRoom || '') : ''}" />
    </div>
  `;
}

function bindRoomField(modalBody, existingBeds) {
  const floorSelect = modalBody.querySelector('#u-floor-select');
  const roomSelect = modalBody.querySelector('#u-room-select');
  const roomNew = modalBody.querySelector('#u-room-new');

  floorSelect.addEventListener('change', () => {
    const rooms = [...new Set(existingBeds.filter((b) => b.floorName === floorSelect.value && b.roomName).map((b) => b.roomName))].sort();
    roomSelect.innerHTML = `
      ${rooms.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('')}
      <option value="__new__" selected>+ Add New Room</option>
    `;
    roomNew.style.display = '';
    roomNew.value = '';
  });

  roomSelect.addEventListener('change', () => {
    const isNew = roomSelect.value === '__new__';
    roomNew.style.display = isNew ? '' : 'none';
    if (isNew) roomNew.focus();
  });
}

function readRoomField(modalBody) {
  const roomSelect = modalBody.querySelector('#u-room-select');
  return roomSelect.value === '__new__' ? modalBody.querySelector('#u-room-new').value.trim() : roomSelect.value;
}

async function openUnitModal(propertyId, propertyType, onDone) {
  const isPg = propertyType === 'pg';
  const isResidential = propertyType === 'residential';
  const existingUnits = (isPg || isResidential)
    ? await api.get(`/api/units?propertyId=${propertyId}&type=${isPg ? 'bed' : 'flat'}`)
    : [];

  const body = `
    ${isPg ? `
      ${floorSelectHtml(FLOOR_OPTIONS[0], false)}
      ${roomFieldHtml(existingUnits, FLOOR_OPTIONS[0], null)}
    ` : isResidential ? `
      ${floorSelectHtml('', true)}
      <div class="form-row"><label>Flat Number</label><input id="u-name" /></div>
    ` : `
      <div class="form-row"><label>Shop Name</label><input id="u-name" /></div>
    `}
    <div class="form-actions">
      <button class="btn" id="cancelBtn">Cancel</button>
      <button class="btn btn-primary" id="saveBtn">Add</button>
    </div>
  `;
  openModal(isPg ? 'Add Bed' : (propertyType === 'commercial' ? 'Add Shop' : 'Add Flat'), body, (modalBody, close) => {
    if (isPg) bindRoomField(modalBody, existingUnits);
    modalBody.querySelector('#cancelBtn').addEventListener('click', close);
    modalBody.querySelector('#saveBtn').addEventListener('click', async () => {
      const payload = { propertyId, type: isPg ? 'bed' : (propertyType === 'commercial' ? 'shop' : 'flat') };
      if (isPg) {
        const floorName = modalBody.querySelector('#u-floor-select').value;
        const roomName = readRoomField(modalBody);
        if (!roomName) return toast('Room is required', 'error');
        const bedsInRoom = existingUnits.filter((u) => u.floorName === floorName && u.roomName === roomName).length;
        payload.floorName = floorName;
        payload.roomName = roomName;
        payload.name = `Bed ${bedsInRoom + 1}`;
      } else if (isResidential) {
        const name = modalBody.querySelector('#u-name').value.trim();
        if (!name) return toast('Flat number is required', 'error');
        payload.name = name;
        payload.floorName = modalBody.querySelector('#u-floor-select').value;
      } else {
        const name = modalBody.querySelector('#u-name').value.trim();
        if (!name) return toast('Name is required', 'error');
        payload.name = name;
      }
      try {
        await api.post('/api/units', payload);
        toast('Added', 'success');
        close();
        onDone && onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

async function openEditUnitModal(unit, propertyType, onDone) {
  const isPg = propertyType === 'pg';
  const isResidential = propertyType === 'residential';
  const existingUnits = (isPg || isResidential)
    ? (await api.get(`/api/units?propertyId=${unit.propertyId}&type=${isPg ? 'bed' : 'flat'}`)).filter((b) => b.id !== unit.id)
    : [];

  const body = `
    ${isPg ? `
      ${floorSelectHtml(unit.floorName, false)}
      ${roomFieldHtml(existingUnits, unit.floorName, unit.roomName)}
    ` : isResidential ? `
      ${floorSelectHtml(unit.floorName, true)}
      <div class="form-row"><label>Flat Number</label><input id="u-name" value="${escapeHtml(unit.name)}" /></div>
    ` : `
      <div class="form-row"><label>Shop Name</label><input id="u-name" value="${escapeHtml(unit.name)}" /></div>
    `}
    <div class="form-actions" style="justify-content:space-between">
      <button class="btn btn-danger" id="deleteBtn"><i class="fa-solid fa-trash"></i> Delete</button>
      <div class="flex gap-8">
        <button class="btn" id="cancelBtn">Cancel</button>
        <button class="btn btn-primary" id="saveBtn">Save Changes</button>
      </div>
    </div>
  `;
  openModal(`Edit ${unit.name}`, body, (modalBody, close) => {
    if (isPg) bindRoomField(modalBody, existingUnits);
    modalBody.querySelector('#cancelBtn').addEventListener('click', close);
    modalBody.querySelector('#saveBtn').addEventListener('click', async () => {
      const payload = {};
      if (isPg) {
        const roomName = readRoomField(modalBody);
        if (!roomName) return toast('Room is required', 'error');
        payload.floorName = modalBody.querySelector('#u-floor-select').value;
        payload.roomName = roomName;
      } else if (isResidential) {
        const name = modalBody.querySelector('#u-name').value.trim();
        if (!name) return toast('Flat number is required', 'error');
        payload.name = name;
        payload.floorName = modalBody.querySelector('#u-floor-select').value;
      } else {
        const name = modalBody.querySelector('#u-name').value.trim();
        if (!name) return toast('Name is required', 'error');
        payload.name = name;
      }
      try {
        await api.put(`/api/units/${unit.id}`, payload);
        toast('Updated', 'success');
        close();
        onDone && onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
    modalBody.querySelector('#deleteBtn').addEventListener('click', async () => {
      if (!confirmAction(`Delete ${unit.name}? This cannot be undone.`)) return;
      try {
        await api.del(`/api/units/${unit.id}`);
        toast('Deleted', 'success');
        close();
        onDone && onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}
