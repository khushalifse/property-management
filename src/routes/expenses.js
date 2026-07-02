const express = require('express');
const { v4: uuid } = require('uuid');
const { readCollection, writeCollection } = require('../utils/jsonStore');

const router = express.Router();

const EXPENSE_CATEGORIES = [
  'Maintenance',
  'AC Maintenance',
  'Property Tax',
  'Water Bill',
  'Electricity Bill',
  'Deep Cleaning',
  'Appliance - Washing Machine',
  'Appliance - Refrigerator',
  'Appliance - AC',
  'Pest Control',
  'Repairs',
  'Other',
];

router.get('/categories', (req, res) => {
  res.json(EXPENSE_CATEGORIES);
});

router.get('/', (req, res) => {
  let expenses = readCollection('expenses');
  const { propertyId, month } = req.query;
  if (propertyId) expenses = expenses.filter((e) => e.propertyId === propertyId);
  if (month) expenses = expenses.filter((e) => (e.date || '').slice(0, 7) === month);
  res.json(expenses.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
});

router.get('/summary', (req, res) => {
  const { propertyId, month } = req.query;
  if (!month) return res.status(400).json({ error: 'month is required (YYYY-MM)' });

  const properties = readCollection('properties');
  const units = readCollection('units');
  const rentRecords = readCollection('rentRecords');
  let expenses = readCollection('expenses').filter((e) => (e.date || '').slice(0, 7) === month);

  const unitIdsForProperty = propertyId
    ? new Set(units.filter((u) => u.propertyId === propertyId).map((u) => u.id))
    : null;

  if (propertyId) expenses = expenses.filter((e) => e.propertyId === propertyId);

  const rentCollected = rentRecords
    .filter((r) => r.month === month && r.status === 'paid' && (!unitIdsForProperty || unitIdsForProperty.has(r.unitId)))
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);

  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const byCategory = {};
  expenses.forEach((e) => {
    byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount || 0);
  });

  res.json({
    month,
    propertyId: propertyId || null,
    propertyName: propertyId ? (properties.find((p) => p.id === propertyId)?.name || '') : 'All Properties',
    rentCollected,
    totalExpenses,
    net: rentCollected - totalExpenses,
    byCategory: Object.entries(byCategory).map(([category, amount]) => ({ category, amount })),
  });
});

router.get('/:id', (req, res) => {
  const expense = readCollection('expenses').find((e) => e.id === req.params.id);
  if (!expense) return res.status(404).json({ error: 'Expense not found' });
  res.json(expense);
});

router.post('/', (req, res) => {
  const { propertyId, category, amount, date, notes } = req.body || {};
  if (!propertyId || !category || amount === undefined || !date) {
    return res.status(400).json({ error: 'propertyId, category, amount and date are required' });
  }
  if (!EXPENSE_CATEGORIES.includes(category)) return res.status(400).json({ error: 'invalid category' });
  if (Number(amount) <= 0) return res.status(400).json({ error: 'amount must be greater than 0' });

  const properties = readCollection('properties');
  if (!properties.some((p) => p.id === propertyId)) return res.status(400).json({ error: 'Unknown propertyId' });

  const expenses = readCollection('expenses');
  const expense = {
    id: uuid(),
    propertyId,
    category,
    amount: Number(amount),
    date,
    notes: notes || '',
    createdAt: new Date().toISOString(),
  };
  expenses.push(expense);
  writeCollection('expenses', expenses);
  res.status(201).json(expense);
});

router.put('/:id', (req, res) => {
  const expenses = readCollection('expenses');
  const idx = expenses.findIndex((e) => e.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Expense not found' });

  const { category, amount, date, notes } = req.body || {};
  if (category !== undefined && !EXPENSE_CATEGORIES.includes(category)) {
    return res.status(400).json({ error: 'invalid category' });
  }
  if (amount !== undefined && Number(amount) <= 0) {
    return res.status(400).json({ error: 'amount must be greater than 0' });
  }
  expenses[idx] = {
    ...expenses[idx],
    category: category ?? expenses[idx].category,
    amount: amount !== undefined ? Number(amount) : expenses[idx].amount,
    date: date ?? expenses[idx].date,
    notes: notes ?? expenses[idx].notes,
  };
  writeCollection('expenses', expenses);
  res.json(expenses[idx]);
});

router.delete('/:id', (req, res) => {
  const expenses = readCollection('expenses');
  const next = expenses.filter((e) => e.id !== req.params.id);
  if (next.length === expenses.length) return res.status(404).json({ error: 'Expense not found' });
  writeCollection('expenses', next);
  res.json({ ok: true });
});

module.exports = router;
