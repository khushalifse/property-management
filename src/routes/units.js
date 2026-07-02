const express = require('express');
const { v4: uuid } = require('uuid');
const { readCollection, writeCollection } = require('../utils/jsonStore');

const router = express.Router();

const VALID_STATUS = ['vacant', 'occupied', 'reserved', 'maintenance'];
const VALID_TYPE = ['flat', 'shop', 'bed'];

router.get('/', (req, res) => {
  let units = readCollection('units');
  const { propertyId, status, type } = req.query;
  if (propertyId) units = units.filter((u) => u.propertyId === propertyId);
  if (status) units = units.filter((u) => u.status === status);
  if (type) units = units.filter((u) => u.type === type);
  res.json(units);
});

router.get('/:id', (req, res) => {
  const units = readCollection('units');
  const unit = units.find((u) => u.id === req.params.id);
  if (!unit) return res.status(404).json({ error: 'Unit not found' });
  res.json(unit);
});

router.post('/', (req, res) => {
  const { propertyId, type, name, floorName, roomName, bedType } = req.body || {};
  if (!propertyId || !type || !name) {
    return res.status(400).json({ error: 'propertyId, type and name are required' });
  }
  if (!VALID_TYPE.includes(type)) return res.status(400).json({ error: 'invalid type' });

  const properties = readCollection('properties');
  if (!properties.some((p) => p.id === propertyId)) {
    return res.status(400).json({ error: 'Unknown propertyId' });
  }

  const units = readCollection('units');
  const unit = {
    id: uuid(),
    propertyId,
    type,
    name,
    floorName: floorName || '',
    roomName: roomName || '',
    bedType: type === 'bed' ? (bedType || '') : '',
    status: 'vacant',
    currentTenantId: null,
    createdAt: new Date().toISOString(),
  };
  units.push(unit);
  writeCollection('units', units);
  res.status(201).json(unit);
});

router.put('/:id', (req, res) => {
  const units = readCollection('units');
  const idx = units.findIndex((u) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Unit not found' });
  const { name, floorName, roomName, bedType } = req.body || {};
  units[idx] = {
    ...units[idx],
    name: name ?? units[idx].name,
    floorName: floorName ?? units[idx].floorName,
    roomName: roomName ?? units[idx].roomName,
    bedType: bedType ?? units[idx].bedType,
  };
  writeCollection('units', units);
  res.json(units[idx]);
});

router.patch('/:id/status', (req, res) => {
  const { status } = req.body || {};
  if (!VALID_STATUS.includes(status)) return res.status(400).json({ error: 'invalid status' });

  const units = readCollection('units');
  const idx = units.findIndex((u) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Unit not found' });

  if (status === 'occupied' && !units[idx].currentTenantId) {
    return res.status(400).json({ error: 'Assign a tenant to occupy this unit (use the tenant assignment flow)' });
  }

  units[idx].status = status;
  if (status === 'vacant' || status === 'maintenance') {
    units[idx].currentTenantId = null;
  }
  writeCollection('units', units);
  res.json(units[idx]);
});

router.delete('/:id', (req, res) => {
  const units = readCollection('units');
  const target = units.find((u) => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Unit not found' });
  if (target.status === 'occupied') {
    return res.status(400).json({ error: 'Cannot delete an occupied unit. Vacate it first.' });
  }
  writeCollection('units', units.filter((u) => u.id !== req.params.id));
  res.json({ ok: true });
});

module.exports = router;
