window.views = window.views || {};

function currentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthOptions(selected) {
  const opts = [];
  const now = new Date();
  for (let i = -3; i <= 1; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    opts.push(`<option value="${key}" ${key === selected ? 'selected' : ''}>${label}</option>`);
  }
  return opts.join('');
}

window.views.rent = {
  async render(container) {
    let month = currentMonthKey();

    const load = async () => {
      const [records, tenants, units, properties] = await Promise.all([
        api.get(`/api/rent?month=${month}`),
        api.get('/api/tenants'),
        api.get('/api/units'),
        api.get('/api/properties'),
      ]);
      const tenantById = Object.fromEntries(tenants.map((t) => [t.id, t]));
      const unitById = Object.fromEntries(units.map((u) => [u.id, u]));
      const propById = Object.fromEntries(properties.map((p) => [p.id, p]));

      const expected = records.reduce((s, r) => s + Number(r.amount), 0);
      const received = records.filter((r) => r.status === 'paid').reduce((s, r) => s + Number(r.amount), 0);
      const pending = expected - received;

      container.innerHTML = `
        <div class="view-header">
          <div><h1>Rent Tracker</h1><div class="view-subtitle">Monthly rent status and payments</div></div>
          <select id="monthSelect" style="background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border);border-radius:8px;padding:8px 12px">
            ${monthOptions(month)}
          </select>
        </div>
        <div class="grid grid-3">
          ${[
            ['fa-sack-dollar', 'Expected', expected, null],
            ['fa-hand-holding-dollar', 'Received', received, 'good'],
            ['fa-hourglass-half', 'Pending', pending, pending > 0 ? 'warning' : null],
          ].map(([icon, l, val, tone]) => `
            <div class="stat-card ${tone ? `tone-${tone}` : ''}">
              <div class="icon-badge"><i class="fa-solid ${icon}"></i></div>
              <div class="label">${l}</div><div class="value">${formatCurrency(val)}</div>
            </div>
          `).join('')}
        </div>
        <div class="section-title">Rent Records</div>
        <div class="table-wrap" id="tableWrap"></div>
      `;

      document.getElementById('monthSelect').addEventListener('change', (e) => {
        month = e.target.value;
        load();
      });

      const wrap = document.getElementById('tableWrap');
      if (!records.length) {
        wrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-money-bill-wave"></i>No rent records for this month</div>`;
        return;
      }
      wrap.innerHTML = `
        <table>
          <thead><tr><th>Tenant</th><th>Property / Unit</th><th>Amount</th><th>Due Date</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${records.map((r) => {
              const tenant = tenantById[r.tenantId];
              const unit = unitById[r.unitId];
              const prop = unit ? propById[unit.propertyId] : null;
              return `
                <tr>
                  <td>${escapeHtml(tenant ? tenant.name : '-')}</td>
                  <td>${escapeHtml(prop ? prop.name : '')} / ${escapeHtml(unit ? unit.name : '')}</td>
                  <td>${formatCurrency(r.amount)}</td>
                  <td>${formatDate(r.dueDate)}</td>
                  <td>${statusBadge(r.status)}</td>
                  <td class="text-right">
                    ${r.status !== 'paid' ? `<button class="btn btn-sm btn-success" data-pay="${r.id}"><i class="fa-solid fa-check"></i> Mark Paid</button>` : `<span class="muted">Paid ${formatDate(r.paidDate)}</span>`}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
      wrap.querySelectorAll('[data-pay]').forEach((btn) => {
        btn.addEventListener('click', () => openMarkPaidModal(btn.dataset.pay, load));
      });
    };

    await load();
  },
};

function openMarkPaidModal(rentRecordId, onDone) {
  const body = `
    <div class="form-row"><label>Payment Date</label><input type="date" id="p-date" value="${new Date().toISOString().slice(0, 10)}" /></div>
    <div class="form-row"><label>Payment Mode</label>
      <select id="p-mode">
        <option value="Cash">Cash</option>
        <option value="UPI">UPI</option>
        <option value="Bank Transfer">Bank Transfer</option>
        <option value="Cheque">Cheque</option>
        <option value="Other">Other</option>
      </select>
    </div>
    <div class="form-row"><label>Reference Number</label><input id="p-ref" /><div class="field-hint">Optional</div></div>
    <div class="form-actions">
      <button class="btn" id="cancelBtn">Cancel</button>
      <button class="btn btn-primary" id="saveBtn">Mark as Paid</button>
    </div>
  `;
  openModal('Mark Rent as Paid', body, (modalBody, close) => {
    modalBody.querySelector('#cancelBtn').addEventListener('click', close);
    modalBody.querySelector('#saveBtn').addEventListener('click', async () => {
      try {
        await api.patch(`/api/rent/${rentRecordId}/pay`, {
          paymentDate: modalBody.querySelector('#p-date').value,
          paymentMode: modalBody.querySelector('#p-mode').value,
          referenceNumber: modalBody.querySelector('#p-ref').value.trim(),
        });
        toast('Rent marked as paid. Reminders stopped.', 'success');
        close();
        onDone && onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}
