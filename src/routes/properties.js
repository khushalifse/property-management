const express = require('express');
const { v4: uuid } = require('uuid');
const { readCollection, writeCollection } = require('../utils/jsonStore');

const router = express.Router();

router.get('/', (req, res) => {
  const properties = readCollection('properties');
  res.json(properties);
});

router.get('/:id', (req, res) => {
  const properties = readCollection('properties');
  const property = properties.find((p) => p.id === req.params.id);
  if (!property) return res.status(404).json({ error: 'Property not found' });
  res.json(property);
});

router.post('/', (req, res) => {
  const { name, address, type, photo, notes } = req.body || {};
  if (!name || !type) return res.status(400).json({ error: 'name and type are required' });
  if (!['residential', 'commercial', 'pg'].includes(type)) {
    return res.status(400).json({ error: 'type must be residential, commercial or pg' });
  }
  const properties = readCollection('properties');
  const property = {
    id: uuid(),
    name,
    address: address || '',
    type,
    photo: photo || '',
    notes: notes || '',
    createdAt: new Date().toISOString(),
  };
  properties.push(property);
  writeCollection('properties', properties);
  res.status(201).json(property);
});

router.put('/:id', (req, res) => {
  const properties = readCollection('properties');
  const idx = properties.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Property not found' });
  const { name, address, photo, notes } = req.body || {};
  properties[idx] = {
    ...properties[idx],
    name: name ?? properties[idx].name,
    address: address ?? properties[idx].address,
    photo: photo ?? properties[idx].photo,
    notes: notes ?? properties[idx].notes,
  };
  writeCollection('properties', properties);
  res.json(properties[idx]);
});

router.delete('/:id', (req, res) => {
  const properties = readCollection('properties');
  const units = readCollection('units');
  if (units.some((u) => u.propertyId === req.params.id)) {
    return res.status(400).json({ error: 'Cannot delete a property that still has units. Remove units first.' });
  }
  const next = properties.filter((p) => p.id !== req.params.id);
  if (next.length === properties.length) return res.status(404).json({ error: 'Property not found' });
  writeCollection('properties', next);
  res.json({ ok: true });
});

module.exports = router;
