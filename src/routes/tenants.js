const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuid } = require('uuid');
const { readCollection, writeCollection, UPLOAD_DIR } = require('../utils/jsonStore');

const router = express.Router();

router.get('/', (req, res) => {
  let tenants = readCollection('tenants');
  const { unitId, propertyId, status } = req.query;
  if (unitId) tenants = tenants.filter((t) => t.unitId === unitId);
  if (propertyId) tenants = tenants.filter((t) => t.propertyId === propertyId);
  if (status) tenants = tenants.filter((t) => t.status === status);
  res.json(tenants);
});

router.get('/:id', (req, res) => {
  const tenants = readCollection('tenants');
  const tenant = tenants.find((t) => t.id === req.params.id);
  if (!tenant) return res.status(404).json({ error: 'Tenant not found' });
  res.json(tenant);
});

// Assign a new tenant/resident to a vacant or reserved unit.
router.post('/', (req, res) => {
  const body = req.body || {};
  const { unitId, name, rent } = body;
  if (!unitId || !name || rent === undefined) {
    return res.status(400).json({ error: 'unitId, name and rent are required' });
  }

  const units = readCollection('units');
  const unitIdx = units.findIndex((u) => u.id === unitId);
  if (unitIdx === -1) return res.status(400).json({ error: 'Unknown unitId' });
  if (units[unitIdx].status === 'occupied') {
    return res.status(400).json({ error: 'Unit is already occupied' });
  }

  const tenant = {
    id: uuid(),
    unitId,
    propertyId: units[unitIdx].propertyId,
    name,
    phone: body.phone || '',
    whatsapp: body.whatsapp || body.phone || '',
    email: body.email || '',
    photo: body.photo || '',
    aadhaar: body.aadhaar || '',
    emergencyContact: body.emergencyContact || '',
    isCompany: !!body.isCompany,
    companyName: body.companyName || '',
    gstNumber: body.gstNumber || '',
    pan: body.pan || '',
    contactPerson: body.contactPerson || '',
    gstApplicable: !!body.gstApplicable,
    parentContact: body.parentContact || '',
    college: body.college || '',
    employer: body.employer || '',
    notes: body.notes || '',
    rent: Number(rent),
    rentFrequency: body.rentFrequency === 'annual' ? 'annual' : 'monthly',
    deposit: Number(body.deposit || 0),
    dueDay: Number(body.dueDay || 1),
    agreementStart: body.agreementStart || '',
    agreementEnd: body.agreementEnd || '',
    moveInDate: body.moveInDate || new Date().toISOString().slice(0, 10),
    moveOutDate: '',
    status: 'active',
    brokerageType: body.brokerageType === 'fixed' ? 'fixed' : 'percentage',
    brokerageValue: Number(body.brokerageValue || 0),
    brokerageAmount: Number(body.brokerageAmount || 0),
    brokerageStatus: 'pending',
    brokeragePaidDate: '',
    createdAt: new Date().toISOString(),
  };

  const tenants = readCollection('tenants');
  tenants.push(tenant);
  writeCollection('tenants', tenants);

  units[unitIdx].status = 'occupied';
  units[unitIdx].currentTenantId = tenant.id;
  writeCollection('units', units);

  res.status(201).json(tenant);
});

router.put('/:id', (req, res) => {
  const tenants = readCollection('tenants');
  const idx = tenants.findIndex((t) => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Tenant not found' });

  const editable = [
    'name', 'phone', 'whatsapp', 'email', 'photo', 'aadhaar', 'emergencyContact',
    'isCompany', 'companyName', 'gstNumber', 'pan', 'contactPerson', 'gstApplicable',
    'parentContact', 'college', 'employer', 'notes', 'rent', 'rentFrequency', 'deposit', 'dueDay',
    'agreementStart', 'agreementEnd', 'brokerageType', 'brokerageValue', 'brokerageAmount',
  ];
  const body = req.body || {};
  editable.forEach((field) => {
    if (body[field] !== undefined) tenants[idx][field] = body[field];
  });
  writeCollection('tenants', tenants);
  res.json(tenants[idx]);
});

router.patch('/:id/brokerage/pay', (req, res) => {
  const tenants = readCollection('tenants');
  const idx = tenants.findIndex((t) => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Tenant not found' });

  tenants[idx].brokerageStatus = 'paid';
  tenants[idx].brokeragePaidDate = (req.body && req.body.paidDate) || new Date().toISOString().slice(0, 10);
  writeCollection('tenants', tenants);
  res.json(tenants[idx]);
});

// Move a tenant out: frees the unit and marks the tenant inactive.
router.post('/:id/moveout', (req, res) => {
  const tenants = readCollection('tenants');
  const idx = tenants.findIndex((t) => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Tenant not found' });

  tenants[idx].status = 'movedOut';
  tenants[idx].moveOutDate = (req.body && req.body.moveOutDate) || new Date().toISOString().slice(0, 10);
  writeCollection('tenants', tenants);

  const units = readCollection('units');
  const unitIdx = units.findIndex((u) => u.id === tenants[idx].unitId);
  if (unitIdx !== -1) {
    units[unitIdx].status = 'vacant';
    units[unitIdx].currentTenantId = null;
    writeCollection('units', units);
  }

  res.json(tenants[idx]);
});

// Permanently remove a tenant record and everything tied to it (rent history,
// documents, reminders). Frees the unit first if the tenant currently occupies it.
router.delete('/:id', (req, res) => {
  const tenants = readCollection('tenants');
  const tenant = tenants.find((t) => t.id === req.params.id);
  if (!tenant) return res.status(404).json({ error: 'Tenant not found' });

  const units = readCollection('units');
  const unitIdx = units.findIndex((u) => u.id === tenant.unitId);
  if (unitIdx !== -1 && units[unitIdx].currentTenantId === tenant.id) {
    units[unitIdx].status = 'vacant';
    units[unitIdx].currentTenantId = null;
    writeCollection('units', units);
  }

  const documents = readCollection('documents');
  documents.filter((d) => d.tenantId === tenant.id).forEach((d) => {
    const filePath = path.join(UPLOAD_DIR, d.storedPath);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  });
  writeCollection('documents', documents.filter((d) => d.tenantId !== tenant.id));

  writeCollection('rentRecords', readCollection('rentRecords').filter((r) => r.tenantId !== tenant.id));
  writeCollection('reminders', readCollection('reminders').filter((r) => r.tenantId !== tenant.id));
  writeCollection('tenants', tenants.filter((t) => t.id !== tenant.id));

  res.json({ ok: true });
});

module.exports = router;
