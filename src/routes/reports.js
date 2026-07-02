const express = require('express');
const { readCollection } = require('../utils/jsonStore');
const rentEngine = require('../services/rentEngine');

const router = express.Router();

router.get('/monthly-rent', (req, res) => {
  const month = req.query.month || rentEngine.currentMonthKey();
  const rentRecords = readCollection('rentRecords').filter((r) => r.month === month);
  const tenants = readCollection('tenants');
  const units = readCollection('units');
  const properties = readCollection('properties');

  const rows = rentRecords.map((r) => {
    const tenant = tenants.find((t) => t.id === r.tenantId);
    const unit = units.find((u) => u.id === r.unitId);
    const property = unit ? properties.find((p) => p.id === unit.propertyId) : null;
    return {
      month: r.month,
      property: property ? property.name : '',
      unit: unit ? unit.name : '',
      tenant: tenant ? tenant.name : '',
      amount: r.amount,
      status: r.status,
      dueDate: r.dueDate,
      paidDate: r.paidDate,
      paymentMode: r.paymentMode,
    };
  });

  const summary = {
    collected: rows.filter((r) => r.status === 'paid').reduce((s, r) => s + Number(r.amount), 0),
    pending: rows.filter((r) => r.status !== 'paid').reduce((s, r) => s + Number(r.amount), 0),
  };

  res.json({ month, rows, summary });
});

router.get('/vacancy', (req, res) => {
  const units = readCollection('units');
  const properties = readCollection('properties');
  const byType = (type) => units.filter((u) => u.type === type);
  const pct = (occupied, total) => (total ? Math.round((occupied / total) * 1000) / 10 : 0);

  const summarize = (list) => ({
    total: list.length,
    vacant: list.filter((u) => u.status === 'vacant').length,
    occupied: list.filter((u) => u.status === 'occupied').length,
    reserved: list.filter((u) => u.status === 'reserved').length,
    maintenance: list.filter((u) => u.status === 'maintenance').length,
    occupancyPct: pct(list.filter((u) => u.status === 'occupied').length, list.length),
  });

  const rows = units.map((u) => {
    const property = properties.find((p) => p.id === u.propertyId);
    return {
      property: property ? property.name : '',
      unit: u.name,
      type: u.type,
      floor: u.floorName,
      room: u.roomName,
      status: u.status,
    };
  });

  res.json({
    flats: summarize(byType('flat')),
    shops: summarize(byType('shop')),
    beds: summarize(byType('bed')),
    rows,
  });
});

module.exports = router;
