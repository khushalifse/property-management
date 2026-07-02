const api = {
  async request(method, url, body, isForm) {
    const opts = { method, headers: {} };
    if (body !== undefined) {
      if (isForm) {
        opts.body = body;
      } else {
        opts.headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(body);
      }
    }
    const res = await fetch(url, opts);
    if (res.status === 401) {
      window.location.href = '/login.html';
      throw new Error('Not authenticated');
    }
    let data = null;
    try { data = await res.json(); } catch (e) { /* no body */ }
    if (!res.ok) {
      throw new Error((data && data.error) || `Request failed (${res.status})`);
    }
    return data;
  },
  get(url) { return this.request('GET', url); },
  post(url, body, isForm) { return this.request('POST', url, body, isForm); },
  put(url, body) { return this.request('PUT', url, body); },
  patch(url, body) { return this.request('PATCH', url, body); },
  del(url) { return this.request('DELETE', url); },
};

function toast(message, type) {
  const stack = document.getElementById('toastStack');
  const el = document.createElement('div');
  el.className = `toast ${type || ''}`.trim();
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function formatCurrency(n) {
  const num = Number(n) || 0;
  return '₹' + num.toLocaleString('en-IN');
}

function formatDate(iso) {
  if (!iso) return '-';
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''));
  if (isNaN(d)) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

const STATUS_ICONS = {
  occupied: 'fa-circle-check',
  vacant: 'fa-circle',
  reserved: 'fa-clock',
  maintenance: 'fa-wrench',
  paid: 'fa-circle-check',
  pending: 'fa-clock',
  overdue: 'fa-triangle-exclamation',
  active: 'fa-circle-check',
  movedOut: 'fa-right-from-bracket',
};

function statusBadge(status) {
  const icon = STATUS_ICONS[status] || 'fa-circle';
  return `<span class="badge badge-${status}"><i class="fa-solid ${icon}"></i>${escapeHtml(status)}</span>`;
}

function waLink(phone, message) {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(message || '')}`;
}

function fillTemplate(template, values) {
  return String(template || '').replace(/{{(\w+)}}/g, (_, key) => (values[key] !== undefined ? values[key] : ''));
}

function openModal(title, bodyHtml, onMount) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <button class="modal-close"><i class="fa-solid fa-xmark"></i></button>
      <h2>${escapeHtml(title)}</h2>
      <div class="modal-body">${bodyHtml}</div>
    </div>
  `;
  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('.modal-close').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  if (onMount) onMount(overlay.querySelector('.modal-body'), close);
  return close;
}

function confirmAction(message) {
  return window.confirm(message);
}
