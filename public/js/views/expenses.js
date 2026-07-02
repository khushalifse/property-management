window.views = window.views || {};

window.views.expenses = {
  async render(container) {
    const properties = await api.get('/api/properties');
    const categories = await api.get('/api/expenses/categories');

    let propertyId = '';
    let month = currentMonthKey();

    const load = async () => {
      const [expenses, summary] = await Promise.all([
        api.get(`/api/expenses?month=${month}${propertyId ? `&propertyId=${propertyId}` : ''}`),
        api.get(`/api/expenses/summary?month=${month}${propertyId ? `&propertyId=${propertyId}` : ''}`),
      ]);
      const propById = Object.fromEntries(properties.map((p) => [p.id, p]));

      container.innerHTML = `
        <div class="view-header">
          <div><h1>Expenses</h1><div class="view-subtitle">Track costs against rent collected, per property</div></div>
          <div class="flex gap-8">
            <select id="propertyFilter" style="background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border);border-radius:8px;padding:8px 12px">
              <option value="">All Properties</option>
              ${properties.map((p) => `<option value="${p.id}" ${p.id === propertyId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}
            </select>
            <select id="monthSelect" style="background:var(--bg-surface);color:var(--text-primary);border:1px solid var(--border);border-radius:8px;padding:8px 12px">
              ${monthOptions(month)}
            </select>
            <button class="btn btn-primary" id="addExpenseBtn"><i class="fa-solid fa-plus"></i> Add Expense</button>
          </div>
        </div>

        <div class="grid grid-3">
          <div class="stat-card tone-good">
            <div class="icon-badge"><i class="fa-solid fa-hand-holding-dollar"></i></div>
            <div class="label">Rent Collected</div><div class="value">${formatCurrency(summary.rentCollected)}</div>
          </div>
          <div class="stat-card tone-critical">
            <div class="icon-badge"><i class="fa-solid fa-receipt"></i></div>
            <div class="label">Total Expenses</div><div class="value">${formatCurrency(summary.totalExpenses)}</div>
          </div>
          <div class="stat-card">
            <div class="icon-badge"><i class="fa-solid fa-scale-balanced"></i></div>
            <div class="label">Net (${escapeHtml(summary.propertyName)})</div>
            <div class="value ${summary.net >= 0 ? 'net-positive' : 'net-negative'}">${formatCurrency(summary.net)}</div>
          </div>
        </div>

        ${summary.byCategory.length ? `
          <div class="section-title">By Category</div>
          <div class="card">
            ${summary.byCategory.map((c) => `
              <div class="flex-between" style="padding:6px 0">
                <span>${escapeHtml(c.category)}</span>
                <span style="font-variant-numeric:tabular-nums">${formatCurrency(c.amount)}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="section-title">Expense Log</div>
        <div class="table-wrap" id="tableWrap"></div>
      `;

      document.getElementById('propertyFilter').addEventListener('change', (e) => {
        propertyId = e.target.value;
        load();
      });
      document.getElementById('monthSelect').addEventListener('change', (e) => {
        month = e.target.value;
        load();
      });
      document.getElementById('addExpenseBtn').addEventListener('click', () => {
        if (!properties.length) return toast('Add a property first, then come back to log expenses against it', 'error');
        openExpenseModal(null, { properties, categories, defaultPropertyId: propertyId }, load);
      });

      const wrap = document.getElementById('tableWrap');
      if (!expenses.length) {
        wrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-receipt"></i>No expenses logged for this month</div>`;
        return;
      }
      wrap.innerHTML = `
        <table>
          <thead><tr><th>Date</th><th>Property</th><th>Category</th><th>Amount</th><th>Notes</th><th></th></tr></thead>
          <tbody>
            ${expenses.map((e) => `
              <tr>
                <td>${formatDate(e.date)}</td>
                <td>${escapeHtml(propById[e.propertyId] ? propById[e.propertyId].name : '-')}</td>
                <td>${escapeHtml(e.category)}</td>
                <td>${formatCurrency(e.amount)}</td>
                <td>${escapeHtml(e.notes || '-')}</td>
                <td class="text-right">
                  <div class="icon-btn-row" style="justify-content:flex-end">
                    <button class="btn btn-sm" data-edit-id="${e.id}"><i class="fa-solid fa-pen"></i></button>
                    <button class="btn btn-sm btn-danger" data-delete-id="${e.id}"><i class="fa-solid fa-trash"></i></button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
      bindCardActions(wrap, {
        onEdit: (id) => openExpenseModal(expenses.find((e) => e.id === id), { properties, categories }, load),
        onDelete: async (id) => {
          if (!confirmAction('Delete this expense?')) return;
          try {
            await api.del(`/api/expenses/${id}`);
            toast('Expense deleted', 'success');
            load();
          } catch (err) {
            toast(err.message, 'error');
          }
        },
      });
    };

    await load();
  },
};

function openExpenseModal(existing, { properties, categories, defaultPropertyId }, onDone) {
  const isEdit = !!existing;
  const e = existing || {};
  const body = `
    <div class="form-row">
      <label>Property</label>
      <select id="x-property" ${isEdit ? 'disabled' : ''}>
        ${properties.map((p) => `<option value="${p.id}" ${p.id === (e.propertyId || defaultPropertyId) ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}
      </select>
    </div>
    <div class="form-grid">
      <div class="form-row">
        <label>Category</label>
        <select id="x-category">
          ${categories.map((c) => `<option value="${escapeHtml(c)}" ${c === e.category ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
        </select>
      </div>
      <div class="form-row"><label>Amount (Rs.)</label><input id="x-amount" type="number" min="0" value="${e.amount ?? ''}" /></div>
    </div>
    <div class="form-row"><label>Date</label><input id="x-date" type="date" value="${e.date || new Date().toISOString().slice(0, 10)}" /></div>
    <div class="form-row"><label>Notes</label><textarea id="x-notes">${escapeHtml(e.notes || '')}</textarea></div>
    <div class="form-actions">
      <button class="btn" id="cancelBtn">Cancel</button>
      <button class="btn btn-primary" id="saveBtn">${isEdit ? 'Save Changes' : 'Add Expense'}</button>
    </div>
  `;
  openModal(isEdit ? 'Edit Expense' : 'Add Expense', body, (modalBody, close) => {
    modalBody.querySelector('#cancelBtn').addEventListener('click', close);
    modalBody.querySelector('#saveBtn').addEventListener('click', async () => {
      const payload = {
        propertyId: modalBody.querySelector('#x-property').value,
        category: modalBody.querySelector('#x-category').value,
        amount: Number(modalBody.querySelector('#x-amount').value || 0),
        date: modalBody.querySelector('#x-date').value,
        notes: modalBody.querySelector('#x-notes').value.trim(),
      };
      if (!payload.amount || payload.amount <= 0) return toast('Amount must be greater than 0', 'error');
      if (!payload.date) return toast('Date is required', 'error');
      try {
        if (isEdit) {
          await api.put(`/api/expenses/${existing.id}`, payload);
          toast('Expense updated', 'success');
        } else {
          await api.post('/api/expenses', payload);
          toast('Expense added', 'success');
        }
        close();
        onDone && onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}
