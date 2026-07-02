window.views = window.views || {};

window.views.agreements = {
  async render(container) {
    const agreements = await api.get('/api/agreements');

    container.innerHTML = `
      <div class="view-header">
        <div><h1>Agreements</h1><div class="view-subtitle">Active agreements sorted by expiry</div></div>
      </div>
      <div class="table-wrap" id="tableWrap"></div>
    `;

    const wrap = document.getElementById('tableWrap');
    if (!agreements.length) {
      wrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-file-signature"></i>No active agreements</div>`;
      return;
    }
    wrap.innerHTML = `
      <table>
        <thead><tr><th>Tenant</th><th>Property / Unit</th><th>Start</th><th>End</th><th>Rent</th><th>Deposit</th><th>Status</th></tr></thead>
        <tbody>
          ${agreements.map((a) => `
            <tr>
              <td>${escapeHtml(a.tenantName)}</td>
              <td>${escapeHtml(a.propertyName)} / ${escapeHtml(a.unitName)}</td>
              <td>${formatDate(a.agreementStart)}</td>
              <td>${formatDate(a.agreementEnd)}</td>
              <td>${formatCurrency(a.rent)}</td>
              <td>${formatCurrency(a.deposit)}</td>
              <td>${expiryBadge(a.daysToExpiry)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  },
};

function expiryBadge(days) {
  if (days < 0) return `<span class="badge badge-overdue">Expired</span>`;
  if (days <= 30) return `<span class="badge badge-overdue">${days}d left</span>`;
  if (days <= 90) return `<span class="badge badge-pending">${days}d left</span>`;
  return `<span class="badge badge-active">${days}d left</span>`;
}
