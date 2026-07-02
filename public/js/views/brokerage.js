window.views = window.views || {};

window.views.brokerage = {
  async render(container) {
    let filter = 'pending';

    const load = async () => {
      const [tenants, units, properties] = await Promise.all([
        api.get('/api/tenants?status=active'),
        api.get('/api/units'),
        api.get('/api/properties'),
      ]);
      const unitById = Object.fromEntries(units.map((u) => [u.id, u]));
      const propById = Object.fromEntries(properties.map((p) => [p.id, p]));

      const rows = tenants
        .map((t) => ({ ...t, brokerageAmount: t.brokerageAmount || 0, brokerageStatus: t.brokerageStatus || 'pending' }))
        .filter((t) => t.brokerageAmount > 0)
        .filter((t) => filter === 'all' || t.brokerageStatus === filter);

      const totalPending = tenants.filter((t) => (t.brokerageStatus || 'pending') !== 'paid').reduce((s, t) => s + Number(t.brokerageAmount || 0), 0);
      const totalPaid = tenants.filter((t) => t.brokerageStatus === 'paid').reduce((s, t) => s + Number(t.brokerageAmount || 0), 0);

      container.innerHTML = `
        <div class="view-header">
          <div><h1>Brokerage</h1><div class="view-subtitle">Commission calculator and payment tracker, per tenant</div></div>
        </div>

        <div class="grid grid-2">
          <div class="stat-card tone-warning">
            <div class="icon-badge"><i class="fa-solid fa-hourglass-half"></i></div>
            <div class="label">Pending</div><div class="value">${formatCurrency(totalPending)}</div>
          </div>
          <div class="stat-card tone-good">
            <div class="icon-badge"><i class="fa-solid fa-circle-check"></i></div>
            <div class="label">Paid</div><div class="value">${formatCurrency(totalPaid)}</div>
          </div>
        </div>

        <div class="tabs">
          <div class="tab ${filter === 'pending' ? 'active' : ''}" data-f="pending">Pending</div>
          <div class="tab ${filter === 'paid' ? 'active' : ''}" data-f="paid">Paid</div>
          <div class="tab ${filter === 'all' ? 'active' : ''}" data-f="all">All</div>
        </div>
        <div class="table-wrap" id="tableWrap"></div>
      `;

      container.querySelectorAll('.tab').forEach((tab) => {
        tab.addEventListener('click', () => { filter = tab.dataset.f; load(); });
      });

      const wrap = document.getElementById('tableWrap');
      if (!rows.length) {
        wrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-hand-holding-dollar"></i>No brokerage entries here</div>`;
        return;
      }
      wrap.innerHTML = `
        <table>
          <thead><tr><th>Tenant</th><th>Property / Unit</th><th>Rent</th><th>Type</th><th>Amount</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${rows.map((t) => {
              const unit = unitById[t.unitId];
              const prop = unit ? propById[unit.propertyId] : null;
              return `
                <tr>
                  <td>${escapeHtml(t.companyName || t.name)}</td>
                  <td>${escapeHtml(prop ? prop.name : '-')} / ${escapeHtml(unit ? unit.name : '-')}</td>
                  <td>${formatCurrency(t.rent)} <span class="muted">/ ${t.rentFrequency === 'annual' ? 'yr' : 'mo'}</span></td>
                  <td>${t.brokerageType === 'fixed' ? 'Fixed' : `${t.brokerageValue}% of rent`}</td>
                  <td>${formatCurrency(t.brokerageAmount)}</td>
                  <td>${statusBadge(t.brokerageStatus === 'paid' ? 'paid' : 'pending')}</td>
                  <td class="text-right">
                    ${t.brokerageStatus !== 'paid' ? `<button class="btn btn-sm btn-success" data-pay="${t.id}"><i class="fa-solid fa-check"></i> Mark Paid</button>` : `<span class="muted">Paid ${formatDate(t.brokeragePaidDate)}</span>`}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;
      wrap.querySelectorAll('[data-pay]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api.patch(`/api/tenants/${btn.dataset.pay}/brokerage/pay`, {});
            toast('Brokerage marked as paid', 'success');
            load();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      });
    };

    await load();
  },
};
