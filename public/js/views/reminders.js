window.views = window.views || {};

window.views.reminders = {
  async render(container) {
    let filter = 'pending';

    const load = async () => {
      const reminders = await api.get(`/api/reminders${filter === 'all' ? '' : `?status=${filter}`}`);

      container.innerHTML = `
        <div class="view-header">
          <div><h1>Reminders</h1><div class="view-subtitle">Automatically computed — send via WhatsApp or Email</div></div>
        </div>
        <div class="tabs">
          <div class="tab ${filter === 'pending' ? 'active' : ''}" data-f="pending">Pending</div>
          <div class="tab ${filter === 'sent' ? 'active' : ''}" data-f="sent">Sent</div>
          <div class="tab ${filter === 'stopped' ? 'active' : ''}" data-f="stopped">Stopped</div>
          <div class="tab ${filter === 'all' ? 'active' : ''}" data-f="all">All</div>
        </div>
        <div class="table-wrap" id="tableWrap"></div>
      `;

      container.querySelectorAll('.tab').forEach((tab) => {
        tab.addEventListener('click', () => { filter = tab.dataset.f; load(); });
      });

      const wrap = document.getElementById('tableWrap');
      if (!reminders.length) {
        wrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-bell-slash"></i>No reminders here</div>`;
        return;
      }
      wrap.innerHTML = `
        <table>
          <thead><tr><th>Tenant</th><th>Unit</th><th>Type</th><th>Message</th><th>Due</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${reminders.map((r) => `
              <tr>
                <td>${escapeHtml(r.tenantName)}</td>
                <td>${escapeHtml(r.unitName)}</td>
                <td>${r.kind === 'rent' ? 'Rent' : 'Agreement'} <span class="muted">(${escapeHtml(r.stage)})</span></td>
                <td style="max-width:320px">${escapeHtml(r.message)}</td>
                <td>${formatDate(r.dueDate)}</td>
                <td>${statusBadge(r.status)}</td>
                <td class="text-right">
                  ${r.status === 'pending' ? `
                    <a class="btn btn-sm" href="${waLink(r.tenantPhone, r.message)}" target="_blank" data-mark-sent="${r.id}"><i class="fa-brands fa-whatsapp wa-btn"></i> Send</a>
                    ${r.tenantEmail ? `<button class="btn btn-sm" data-email="${r.id}"><i class="fa-solid fa-envelope"></i> Email</button>` : ''}
                    <button class="btn btn-sm" data-stop="${r.id}">Stop</button>
                  ` : (r.emailSent ? `<span class="muted"><i class="fa-solid fa-envelope-circle-check"></i> Emailed</span>` : '')}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
      wrap.querySelectorAll('[data-mark-sent]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api.post(`/api/reminders/${btn.dataset.markSent}/sent`);
            setTimeout(load, 300);
          } catch (err) { toast(err.message, 'error'); }
        });
      });
      wrap.querySelectorAll('[data-email]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            await api.post(`/api/reminders/${btn.dataset.email}/send-email`);
            toast('Email sent', 'success');
            load();
          } catch (err) {
            toast(err.message, 'error');
            btn.disabled = false;
          }
        });
      });
      wrap.querySelectorAll('[data-stop]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api.post(`/api/reminders/${btn.dataset.stop}/stop`);
            load();
          } catch (err) { toast(err.message, 'error'); }
        });
      });
    };

    await load();
  },
};
