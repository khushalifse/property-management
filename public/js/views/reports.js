window.views = window.views || {};

window.views.reports = {
  async render(container) {
    const month = currentMonthKey();
    const [rentReport, vacancyReport] = await Promise.all([
      api.get(`/api/reports/monthly-rent?month=${month}`),
      api.get('/api/reports/vacancy'),
    ]);

    container.innerHTML = `
      <div class="view-header">
        <div><h1>Reports</h1><div class="view-subtitle">Monthly summaries — export to Excel</div></div>
      </div>

      <div class="section-title">Monthly Rent — ${month}</div>
      <div class="grid grid-2">
        <div class="stat-card tone-good"><div class="icon-badge"><i class="fa-solid fa-hand-holding-dollar"></i></div><div class="label">Collected</div><div class="value">${formatCurrency(rentReport.summary.collected)}</div></div>
        <div class="stat-card ${rentReport.summary.pending > 0 ? 'tone-warning' : ''}"><div class="icon-badge"><i class="fa-solid fa-hourglass-half"></i></div><div class="label">Pending</div><div class="value">${formatCurrency(rentReport.summary.pending)}</div></div>
      </div>
      <div class="flex-between" style="margin-top:16px">
        <div></div>
        <button class="btn" id="exportRentBtn"><i class="fa-solid fa-file-excel"></i> Export Rent Report</button>
      </div>
      <div class="table-wrap" style="margin-top:10px">
        ${rentReport.rows.length ? `
          <table>
            <thead><tr><th>Property</th><th>Unit</th><th>Tenant</th><th>Amount</th><th>Status</th><th>Due</th><th>Paid</th></tr></thead>
            <tbody>
              ${rentReport.rows.map((r) => `
                <tr>
                  <td>${escapeHtml(r.property)}</td><td>${escapeHtml(r.unit)}</td><td>${escapeHtml(r.tenant)}</td>
                  <td>${formatCurrency(r.amount)}</td><td>${statusBadge(r.status)}</td>
                  <td>${formatDate(r.dueDate)}</td><td>${r.paidDate ? formatDate(r.paidDate) : '-'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        ` : `<div class="empty-state"><i class="fa-solid fa-file-invoice"></i>No rent records this month</div>`}
      </div>

      <div class="section-title">Occupancy</div>
      <div class="grid grid-3">
        ${occupancyCard('Flats', vacancyReport.flats)}
        ${occupancyCard('Shops', vacancyReport.shops)}
        ${occupancyCard('PG Beds', vacancyReport.beds)}
      </div>
      <div class="flex-between" style="margin-top:16px">
        <div></div>
        <button class="btn" id="exportVacancyBtn"><i class="fa-solid fa-file-excel"></i> Export Vacancy Report</button>
      </div>
    `;

    document.getElementById('exportRentBtn').addEventListener('click', () => {
      const ws = XLSX.utils.json_to_sheet(rentReport.rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Rent');
      XLSX.writeFile(wb, `rent-report-${month}.xlsx`);
    });

    document.getElementById('exportVacancyBtn').addEventListener('click', () => {
      const ws = XLSX.utils.json_to_sheet(vacancyReport.rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Occupancy');
      XLSX.writeFile(wb, `vacancy-report.xlsx`);
    });
  },
};

const OCCUPANCY_ICONS = { Flats: 'fa-door-closed', Shops: 'fa-store', 'PG Beds': 'fa-bed' };

function occupancyCard(label, stats) {
  return `
    <div class="stat-card">
      <div class="icon-badge"><i class="fa-solid ${OCCUPANCY_ICONS[label] || 'fa-chart-pie'}"></i></div>
      <div class="label">${label}</div>
      <div class="value">${stats.occupancyPct}%</div>
      <div class="sub">${stats.occupied} occupied / ${stats.vacant} vacant / ${stats.total} total</div>
    </div>
  `;
}
