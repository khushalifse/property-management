window.views = window.views || {};

window.views.dashboard = {
  async render(container) {
    const d = await api.get('/api/dashboard');

    container.innerHTML = `
      <div class="section-title">Portfolio</div>
      <div class="grid grid-4">
        ${statCard('fa-city', 'Total properties', d.portfolio.totalProperties)}
        ${statCard('fa-house', 'Residential', d.portfolio.residential)}
        ${statCard('fa-shop', 'Commercial', d.portfolio.commercial)}
        ${statCard('fa-bed', 'PG', d.portfolio.pg)}
      </div>

      <div class="section-title">Occupancy</div>
      <div class="grid grid-4">
        ${statCard('fa-door-closed', 'Total flats', d.occupancy.totalFlats)}
        ${statCard('fa-store', 'Total shops', d.occupancy.totalShops)}
        ${statCard('fa-layer-group', 'Total PG rooms', d.occupancy.totalPgRooms)}
        ${statCard('fa-bed', 'Total PG beds', d.occupancy.totalPgBeds)}
      </div>
      <div class="grid grid-4" style="margin-top:14px">
        ${statCard('fa-circle-check', 'Occupied', d.occupancy.occupied, null, 'good')}
        ${statCard('fa-circle', 'Vacant', d.occupancy.vacant)}
        ${statCard('fa-clock', 'Reserved', d.occupancy.reserved, null, 'warning')}
        ${statCard('fa-wrench', 'Maintenance', d.occupancy.maintenance, null, 'critical')}
      </div>

      <div class="section-title">Rent</div>
      <div class="grid grid-4">
        ${statCard('fa-sack-dollar', 'Monthly rent expected', formatCurrency(d.rent.monthlyExpected))}
        ${statCard('fa-hand-holding-dollar', 'Monthly rent received', formatCurrency(d.rent.monthlyReceived), null, 'good')}
        ${statCard('fa-hourglass-half', 'Outstanding rent', formatCurrency(d.rent.outstanding), null, d.rent.outstanding > 0 ? 'warning' : null)}
        ${statCard('fa-calendar-day', "Today's collection", formatCurrency(d.rent.todaysCollection), null, 'good')}
      </div>
      <div class="grid grid-4" style="margin-top:14px">
        ${statCard('fa-triangle-exclamation', 'Overdue amount', formatCurrency(d.rent.overdueAmount), null, d.rent.overdueAmount > 0 ? 'critical' : null)}
        ${statCard('fa-file-signature', 'Agreements expiring (30d)', d.agreements.expiringWithin30, null, d.agreements.expiringWithin30 > 0 ? 'warning' : null)}
        ${statCard('fa-bed', 'Vacant beds', d.pg.vacantBeds)}
        ${statCard('fa-user-check', 'Occupied beds', d.pg.occupiedBeds, null, 'good')}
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

function statCard(icon, label, value, _unused, tone) {
  const toneClass = tone ? `tone-${tone}` : '';
  return `
    <div class="stat-card ${toneClass}">
      <div class="icon-badge"><i class="fa-solid ${icon}"></i></div>
      <div class="label">${escapeHtml(label)}</div>
      <div class="value">${value}</div>
    </div>
  `;
}
