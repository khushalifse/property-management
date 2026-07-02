const express = require('express');
const { readObject, writeObject } = require('../utils/jsonStore');
const { DEFAULT_SETTINGS } = require('../utils/seed');
const emailService = require('../services/emailService');

const router = express.Router();

router.get('/', (req, res) => {
  res.json(readObject('settings', DEFAULT_SETTINGS));
});

router.get('/email-status', (req, res) => {
  res.json({ configured: emailService.isConfigured() });
});

router.put('/', (req, res) => {
  const current = readObject('settings', DEFAULT_SETTINGS);
  const updated = {
    ...current,
    ...req.body,
    reminderOffsets: { ...current.reminderOffsets, ...(req.body.reminderOffsets || {}) },
    whatsappTemplates: { ...current.whatsappTemplates, ...(req.body.whatsappTemplates || {}) },
    propertyDefaults: { ...current.propertyDefaults, ...(req.body.propertyDefaults || {}) },
    email: { enabled: false, fromName: 'PropertyOS Lite', ...current.email, ...(req.body.email || {}) },
  };
  writeObject('settings', updated);
  res.json(updated);
});

module.exports = router;
