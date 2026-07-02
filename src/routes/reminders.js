const express = require('express');
const { readCollection, writeCollection, readObject } = require('../utils/jsonStore');
const { DEFAULT_SETTINGS } = require('../utils/seed');
const emailService = require('../services/emailService');

const router = express.Router();

router.get('/', (req, res) => {
  let reminders = readCollection('reminders');
  const { status, tenantId, kind } = req.query;
  if (status) reminders = reminders.filter((r) => r.status === status);
  if (tenantId) reminders = reminders.filter((r) => r.tenantId === tenantId);
  if (kind) reminders = reminders.filter((r) => r.kind === kind);

  const tenants = readCollection('tenants');
  const units = readCollection('units');
  const enriched = reminders
    .map((r) => {
      const tenant = tenants.find((t) => t.id === r.tenantId);
      const unit = tenant ? units.find((u) => u.id === tenant.unitId) : null;
      return {
        ...r,
        tenantName: tenant ? tenant.name : 'Unknown',
        tenantPhone: tenant ? (tenant.whatsapp || tenant.phone) : '',
        tenantEmail: tenant ? tenant.email : '',
        unitName: unit ? unit.name : '',
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json(enriched);
});

router.post('/:id/sent', (req, res) => {
  const reminders = readCollection('reminders');
  const idx = reminders.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Reminder not found' });
  reminders[idx].status = 'sent';
  reminders[idx].sentAt = new Date().toISOString();
  writeCollection('reminders', reminders);
  res.json(reminders[idx]);
});

router.post('/:id/send-email', async (req, res) => {
  const reminders = readCollection('reminders');
  const idx = reminders.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Reminder not found' });

  const tenants = readCollection('tenants');
  const tenant = tenants.find((t) => t.id === reminders[idx].tenantId);
  if (!tenant || !tenant.email) return res.status(400).json({ error: 'This tenant has no email address on file' });

  const settings = readObject('settings', DEFAULT_SETTINGS);
  try {
    const subject = reminders[idx].kind === 'rent' ? `Rent Reminder — ${tenant.name}` : `Agreement Renewal — ${tenant.name}`;
    await emailService.sendMail({ to: tenant.email, subject, text: reminders[idx].message, fromName: settings.email?.fromName });
    reminders[idx].emailSent = true;
    reminders[idx].emailSentAt = new Date().toISOString();
    reminders[idx].status = 'sent';
    reminders[idx].sentAt = reminders[idx].sentAt || new Date().toISOString();
    writeCollection('reminders', reminders);
    res.json(reminders[idx]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/stop', (req, res) => {
  const reminders = readCollection('reminders');
  const idx = reminders.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Reminder not found' });
  reminders[idx].status = 'stopped';
  writeCollection('reminders', reminders);
  res.json(reminders[idx]);
});

module.exports = router;
