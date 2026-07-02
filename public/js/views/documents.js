window.views = window.views || {};

window.views.documents = {
  async render(container, params) {
    if (params[0]) return renderTenantDocs(container, params[0]);
    return renderTenantPicker(container);
  },
};

async function renderTenantPicker(container) {
  const tenants = (await api.get('/api/tenants')).filter((t) => t.status === 'active');
  container.innerHTML = `
    <div class="view-header">
      <div><h1>Documents</h1><div class="view-subtitle">Select a tenant to view or upload documents</div></div>
    </div>
    <div class="table-wrap" id="tableWrap"></div>
  `;
  const wrap = document.getElementById('tableWrap');
  if (!tenants.length) {
    wrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-folder-open"></i>No active tenants yet</div>`;
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Name</th><th>Phone</th></tr></thead>
      <tbody>
        ${tenants.map((t) => `<tr data-id="${t.id}" style="cursor:pointer"><td>${escapeHtml(t.name)}</td><td>${escapeHtml(t.phone || '-')}</td></tr>`).join('')}
      </tbody>
    </table>
  `;
  wrap.querySelectorAll('tr[data-id]').forEach((row) => {
    row.addEventListener('click', () => navigate(`/documents/${row.dataset.id}`));
  });
}

const DOC_CATEGORIES = ['Agreement', 'Aadhaar', 'PAN', 'GST', 'Police Verification', 'Photo', 'Other'];

async function renderTenantDocs(container, tenantId) {
  const [tenant, documents] = await Promise.all([
    api.get(`/api/tenants/${tenantId}`),
    api.get(`/api/documents?tenantId=${tenantId}`),
  ]);

  const refresh = () => renderTenantDocs(container, tenantId);

  container.innerHTML = `
    <div class="breadcrumb"><a href="#/documents">Documents</a> / ${escapeHtml(tenant.name)}</div>
    <div class="view-header">
      <div><h1>${escapeHtml(tenant.name)}</h1><div class="view-subtitle">Documents</div></div>
    </div>
    <div class="card" style="margin-bottom:20px">
      <div class="form-grid">
        <div class="form-row"><label>Category</label>
          <select id="d-category">${DOC_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}</select>
        </div>
        <div class="form-row"><label>File</label><input type="file" id="d-file" /></div>
      </div>
      <div class="form-actions" style="margin-top:0">
        <button class="btn btn-primary" id="uploadBtn"><i class="fa-solid fa-upload"></i> Upload</button>
      </div>
    </div>
    <div class="table-wrap" id="tableWrap"></div>
  `;

  document.getElementById('uploadBtn').addEventListener('click', async () => {
    const fileInput = document.getElementById('d-file');
    if (!fileInput.files.length) return toast('Choose a file first', 'error');
    const form = new FormData();
    form.append('tenantId', tenantId);
    form.append('category', document.getElementById('d-category').value);
    form.append('file', fileInput.files[0]);
    try {
      await api.post('/api/documents', form, true);
      toast('Document uploaded', 'success');
      refresh();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  const wrap = document.getElementById('tableWrap');
  if (!documents.length) {
    wrap.innerHTML = `<div class="empty-state"><i class="fa-solid fa-folder-open"></i>No documents uploaded yet</div>`;
    return;
  }
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Category</th><th>File</th><th>Uploaded</th><th></th></tr></thead>
      <tbody>
        ${documents.map((d) => `
          <tr>
            <td>${escapeHtml(d.category)}</td>
            <td>${escapeHtml(d.fileName)}</td>
            <td>${formatDate(d.uploadedAt.slice(0, 10))}</td>
            <td class="text-right">
              <a class="btn btn-sm" href="/api/documents/${d.id}/download"><i class="fa-solid fa-download"></i></a>
              <button class="btn btn-sm btn-danger" data-del="${d.id}"><i class="fa-solid fa-trash"></i></button>
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
  wrap.querySelectorAll('[data-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirmAction('Delete this document?')) return;
      try {
        await api.del(`/api/documents/${btn.dataset.del}`);
        refresh();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}
