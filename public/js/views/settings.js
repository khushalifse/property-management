window.views = window.views || {};

window.views.settings = {
  async render(container) {
    const [settings, me, emailStatus] = await Promise.all([
      api.get('/api/settings'),
      api.get('/api/auth/me'),
      api.get('/api/settings/email-status'),
    ]);

    container.innerHTML = `
      <div class="view-header">
        <div><h1>Settings</h1><div class="view-subtitle">Users, reminder schedules, WhatsApp templates, and property defaults</div></div>
      </div>

      <div class="section-title">Users</div>
      <div class="card" id="usersCard">
        <div class="table-wrap" id="usersTableWrap" style="box-shadow:none;border:1px solid var(--border)"></div>
        <div class="form-actions" style="justify-content:flex-start;margin-top:14px">
          <button class="btn btn-primary" id="addUserBtn"><i class="fa-solid fa-user-plus"></i> Add User</button>
          <button class="btn" id="changeMyPasswordBtn"><i class="fa-solid fa-key"></i> Change My Password</button>
        </div>
      </div>

      <div class="section-title">Email Reminders</div>
      <div class="card">
        ${emailStatus.configured ? `
          <div class="flex gap-8" style="align-items:center;margin-bottom:14px;color:var(--good)"><i class="fa-solid fa-circle-check"></i> Gmail is connected and ready to send</div>
        ` : `
          <div class="flex gap-8" style="align-items:center;margin-bottom:14px;color:var(--warning)"><i class="fa-solid fa-triangle-exclamation"></i> Gmail is not connected yet</div>
          <div class="field-hint" style="margin-bottom:14px">Add <code>GMAIL_USER</code> and <code>GMAIL_APP_PASSWORD</code> (a 16-character Google App Password, not your regular password) to the server's .env file, then restart the app.</div>
        `}
        <div class="form-grid">
          <div class="form-row checkbox-row">
            <input type="checkbox" id="s-emailEnabled" ${settings.email?.enabled ? 'checked' : ''} />
            <label style="margin:0">Automatically email rent &amp; agreement reminders</label>
          </div>
          <div class="form-row"><label>From Name</label><input id="s-emailFromName" value="${escapeHtml(settings.email?.fromName || 'PropertyOS Lite')}" /></div>
        </div>
      </div>

      <div class="section-title">Reminder Schedule</div>
      <div class="card">
        <div class="form-grid">
          <div class="form-row"><label>Days before due date (comma-separated)</label><input id="s-beforeDue" value="${settings.reminderOffsets.beforeDue.join(', ')}" /></div>
          <div class="form-row"><label>Repeat overdue reminder every N days</label><input id="s-overdueRepeat" type="number" value="${settings.reminderOffsets.overdueRepeatDays}" /></div>
        </div>
        <div class="form-row"><label>Agreement expiry alerts — days before expiry (comma-separated)</label><input id="s-agreementOffsets" value="${settings.agreementOffsets.join(', ')}" /></div>
      </div>

      <div class="section-title">WhatsApp Templates</div>
      <div class="card">
        ${Object.entries(settings.whatsappTemplates).map(([key, val]) => `
          <div class="form-row">
            <label>${templateLabel(key)} <span class="muted">— use {{name}}, {{amount}}, {{unit}}, {{dueDate}}, {{agreementEnd}}, {{deposit}}, {{moveOutDate}}, {{property}}</span></label>
            <textarea data-template="${key}">${escapeHtml(val)}</textarea>
          </div>
        `).join('')}
      </div>

      <div class="form-actions">
        <button class="btn btn-primary" id="saveBtn"><i class="fa-solid fa-floppy-disk"></i> Save Settings</button>
      </div>
    `;

    await renderUsersTable(container, me);
    document.getElementById('addUserBtn').addEventListener('click', () => openUserModal(null, () => renderUsersTable(container, me)));
    document.getElementById('changeMyPasswordBtn').addEventListener('click', () => {
      window.location.href = '/change-password.html';
    });

    document.getElementById('saveBtn').addEventListener('click', async () => {
      const beforeDue = document.getElementById('s-beforeDue').value.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n));
      const overdueRepeatDays = parseInt(document.getElementById('s-overdueRepeat').value, 10) || 3;
      const agreementOffsets = document.getElementById('s-agreementOffsets').value.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n));
      const whatsappTemplates = {};
      container.querySelectorAll('[data-template]').forEach((el) => {
        whatsappTemplates[el.dataset.template] = el.value;
      });
      try {
        await api.put('/api/settings', {
          reminderOffsets: { beforeDue, overdueRepeatDays },
          agreementOffsets,
          whatsappTemplates,
          email: {
            enabled: document.getElementById('s-emailEnabled').checked,
            fromName: document.getElementById('s-emailFromName').value.trim() || 'PropertyOS Lite',
          },
        });
        toast('Settings saved', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  },
};

async function renderUsersTable(container, me) {
  const users = await api.get('/api/users');
  const wrap = container.querySelector('#usersTableWrap');
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Name</th><th>Email</th><th></th></tr></thead>
      <tbody>
        ${users.map((u) => `
          <tr data-id="${u.id}">
            <td>${escapeHtml(u.name)} ${u.id === me.id ? '<span class="muted">(you)</span>' : ''} ${u.mustChangePassword ? '<span class="badge badge-pending"><i class="fa-solid fa-clock"></i>temp password</span>' : ''}</td>
            <td>${escapeHtml(u.email)}</td>
            <td class="text-right">
              <div class="icon-btn-row" style="justify-content:flex-end">
                <button class="btn btn-sm" data-edit-id="${u.id}"><i class="fa-solid fa-pen"></i></button>
                ${users.length > 1 && u.id !== me.id ? `<button class="btn btn-sm btn-danger" data-delete-id="${u.id}"><i class="fa-solid fa-trash"></i></button>` : ''}
              </div>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
  bindCardActions(wrap, {
    onEdit: (id) => openUserModal(users.find((u) => u.id === id), () => renderUsersTable(container, me)),
    onDelete: async (id) => {
      const u = users.find((usr) => usr.id === id);
      if (!confirmAction(`Delete user ${u.name}? They will no longer be able to sign in.`)) return;
      try {
        await api.del(`/api/users/${id}`);
        toast('User deleted', 'success');
        renderUsersTable(container, me);
      } catch (err) {
        toast(err.message, 'error');
      }
    },
  });
}

function openUserModal(existing, onDone) {
  const isEdit = !!existing;
  const body = `
    <div class="form-row"><label>Name</label><input id="u-name" value="${escapeHtml(existing?.name || '')}" /></div>
    <div class="form-row"><label>Email</label><input id="u-email" type="email" value="${escapeHtml(existing?.email || '')}" /></div>
    <div class="form-row">
      <label>${isEdit ? 'New Password' : 'Password'}</label>
      <input id="u-password" type="password" />
      ${isEdit ? '<div class="field-hint">Leave blank to keep the current password</div>' : '<div class="field-hint">At least 6 characters, or check the box below to set a short temporary one</div>'}
    </div>
    <div class="form-row checkbox-row">
      <input type="checkbox" id="u-forceChange" ${!isEdit ? 'checked' : ''} />
      <label style="margin:0">Require password change on next login</label>
    </div>
    <div class="form-actions">
      <button class="btn" id="cancelBtn">Cancel</button>
      <button class="btn btn-primary" id="saveBtn">${isEdit ? 'Save Changes' : 'Add User'}</button>
    </div>
  `;
  openModal(isEdit ? 'Edit User' : 'Add User', body, (modalBody, close) => {
    modalBody.querySelector('#cancelBtn').addEventListener('click', close);
    modalBody.querySelector('#saveBtn').addEventListener('click', async () => {
      const name = modalBody.querySelector('#u-name').value.trim();
      const email = modalBody.querySelector('#u-email').value.trim();
      const password = modalBody.querySelector('#u-password').value;
      const mustChangePassword = modalBody.querySelector('#u-forceChange').checked;
      if (!name || !email) return toast('Name and email are required', 'error');
      if (!isEdit && !password) return toast('Password is required', 'error');
      if (password && !mustChangePassword && password.length < 6) {
        return toast('Password must be at least 6 characters (or check "Require password change" to set a short temporary one)', 'error');
      }
      try {
        if (isEdit) {
          const payload = { name, email };
          if (password) {
            payload.password = password;
            payload.mustChangePassword = mustChangePassword;
          }
          await api.put(`/api/users/${existing.id}`, payload);
          toast('User updated', 'success');
        } else {
          await api.post('/api/users', { name, email, password, mustChangePassword });
          toast('User added', 'success');
        }
        close();
        onDone && onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

function templateLabel(key) {
  const labels = {
    rentReminderBefore: 'Rent Reminder (Before Due)',
    rentReminderDue: 'Rent Reminder (Due Today)',
    rentReminderOverdue: 'Rent Reminder (Overdue)',
    paymentReceived: 'Payment Received',
    agreementRenewal: 'Agreement Renewal',
    depositRefund: 'Deposit Refund',
    moveOutReminder: 'Move-out Reminder',
    pgWelcome: 'PG Welcome Message',
    maintenanceNotice: 'Maintenance Notice',
  };
  return labels[key] || key;
}
