const express = require('express');
const { readCollection, writeCollection } = require('../utils/jsonStore');
const { stopRemindersForRentRecord } = require('../services/reminderEngine');

const router = express.Router();

router.get('/', (req, res) => {
  let records = readCollection('rentRecords');
  const { tenantId, unitId, month, status } = req.query;
  if (tenantId) records = records.filter((r) => r.tenantId === tenantId);
  if (unitId) records = records.filter((r) => r.unitId === unitId);
  if (month) records = records.filter((r) => r.month === month);
  if (status) records = records.filter((r) => r.status === status);
  res.json(records);
});

router.get('/:id', (req, res) => {
  const records = readCollection('rentRecords');
  const record = records.find((r) => r.id === req.params.id);
  if (!record) return res.status(404).json({ error: 'Rent record not found' });
  res.json(record);
});

router.patch('/:id/pay', (req, res) => {
  const { paymentDate, paymentMode, referenceNumber } = req.body || {};
  const records = readCollection('rentRecords');
  const idx = records.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Rent record not found' });

  records[idx].status = 'paid';
  records[idx].paidDate = paymentDate || new Date().toISOString().slice(0, 10);
  records[idx].paymentMode = paymentMode || '';
  records[idx].referenceNumber = referenceNumber || '';
  writeCollection('rentRecords', records);

  stopRemindersForRentRecord(records[idx].id);

  res.json(records[idx]);
});

module.exports = router;
