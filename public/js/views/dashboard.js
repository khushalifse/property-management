window.views = window.views || {};

window.views.dashboard = {
  async render(container) {
    const d = await api.get('/api/dashboard');

    const totalUnits = d.occupancy.occupied + d.occupancy.vacant + d.occupancy.reserved + d.occupancy.maintenance;
    const occupancyPct = totalUnits ? Math.round((d.occupancy.occupied / totalUnits) * 100) : 0;
    const collectionPct = d.rent.monthlyExpected ? Math.min(100, Math.round((d.rent.monthlyReceived / d.rent.monthlyExpected) * 100)) : 0;

    const attentionItems = [];
    if (d.rent.overdueAmount > 0) attentionItems.push(`${formatCurrency(d.rent.overdueAmount)} overdue`);
    if (d.agreements.expiringWithin30 > 0) attentionItems.push(`${d.agreements.expiringWithin30} agreement${d.agreements.expiringWithin30 === 1 ? '' : 's'} expiring soon`);
    if (d.occupancy.maintenance > 0) attentionItems.push(`${d.occupancy.maintenance} unit${d.occupancy.maintenance === 1 ? '' : 's'} in maintenance`);

    container.innerHTML = `
      <div class="view-header">
        <div><h1>Dashboard</h1><div class="view-subtitle">Your portfolio at a glance</div></div>
      </div>

      <div class="grid grid-4">
        <div class="stat-card">
          <div class="label">Occupancy</div>
          <div class="value">${occupancyPct}%</div>
          <div class="progress-track"><div class="progress-fill tone-good" style="width:${occupancyPct}%"></div></div>
          <div class="sub">${d.occupancy.occupied} of ${totalUnits} units occupied</div>
        </div>
        <div class="stat-card">
          <div class="label">Collected this month</div>
          <div class="value">${formatCurrency(d.rent.monthlyReceived)}</div>
          <div class="progress-track"><div class="progress-fill tone-accent" style="width:${collectionPct}%"></div></div>
          <div class="sub">of ${formatCurrency(d.rent.monthlyExpected)} expected</div>
        </div>
        <div class="stat-card">
          <div class="label">Net profit this month</div>
          <div class="value ${d.expenses.monthlyNet >= 0 ? 'net-positive' : 'net-negative'}">${formatCurrency(d.expenses.monthlyNet)}</div>
          <div class="sub">${formatCurrency(d.rent.monthlyReceived)} collected &minus; ${formatCurrency(d.expenses.monthlyTotal)} expenses</div>
        </div>
        <div class="stat-card ${attentionItems.length ? 'tone-warning' : 'tone-good'}">
          <div class="label">Needs attention</div>
          <div class="value">${attentionItems.length}</div>
          <div class="sub">${attentionItems.length ? attentionItems.join(' · ') : 'Nothing needs attention'}</div>
        </div>
      </div>

      <div class="grid grid-2" style="margin-top:var(--sp-6)">
        <div class="card">
          <div class="section-title" style="margin-top:0">Portfolio</div>
          <div class="breakdown-hero">${d.portfolio.totalProperties} <span class="muted" style="font-size:14px;font-weight:500">${d.portfolio.totalProperties === 1 ? 'property' : 'properties'}</span></div>
          <div class="breakdown-line">${d.portfolio.residential} Residential &nbsp;·&nbsp; ${d.portfolio.commercial} Commercial &nbsp;·&nbsp; ${d.portfolio.pg} PG</div>
          <div class="breakdown-line muted">${d.occupancy.totalFlats} flats &nbsp;·&nbsp; ${d.occupancy.totalShops} shops &nbsp;·&nbsp; ${d.occupancy.totalPgRooms} PG rooms &nbsp;·&nbsp; ${d.occupancy.totalPgBeds} PG beds</div>
        </div>
        <div class="card">
          <div class="section-title" style="margin-top:0">Unit Status</div>
          ${stackBar([
            ['Occupied', d.occupancy.occupied, 'good'],
            ['Vacant', d.occupancy.vacant, 'neutral'],
            ['Reserved', d.occupancy.reserved, 'warning'],
            ['Maintenance', d.occupancy.maintenance, 'critical'],
          ])}
        </div>
      </div>

      <div class="section-title">Recent activity</div>
      <div class="table-wrap">
        ${d.recentActivities.length ? `
          <table>
            <tbody>
              ${d.recentActivities.map((a) => `
                <tr><td style="width:130px" class="muted">${formatDate(a.date)}</td><td>${escapeHtml(a.text)}</td></tr>
              `).join('')}
            </tbody>
          </table>
        ` : `<div class="empty-state"><i class="fa-solid fa-inbox"></i>No recent activity yet</div>`}
      </div>
    `;
  },
};

function stackBar(segments) {
  const total = segments.reduce((s, [, v]) => s + v, 0) || 1;
  return `
    <div class="stack-bar">
      ${segments.map(([, v, tone]) => v > 0 ? `<div class="stack-seg tone-${tone}" style="width:${(v / total) * 100}%"></div>` : '').join('')}
    </div>
    <div class="mini-legend">
      ${segments.map(([label, v, tone]) => `
        <div class="mini-legend-item"><span class="legend-dot tone-${tone}"></span>${label} <b>${v}</b></div>
      `).join('')}
    </div>
  `;
}
