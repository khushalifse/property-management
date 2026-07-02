const express = require('express');
const { readCollection } = require('../utils/jsonStore');
const rentEngine = require('../services/rentEngine');

const router = express.Router();

router.get('/', (req, res) => {
  const properties = readCollection('properties');
  const units = readCollection('units');
  const tenants = readCollection('tenants');
  const rentRecords = readCollection('rentRecords');
  const reminders = readCollection('reminders');
  const expenses = readCollection('expenses');
  const today = new Date().toISOString().slice(0, 10);
  const monthKey = rentEngine.currentMonthKey();

  const byType = (type) => units.filter((u) => u.type === type);
  const flats = byType('flat');
  const shops = byType('shop');
  const beds = byType('bed');
  const pgRooms = new Set(beds.map((b) => `${b.propertyId}::${b.floorName}::${b.roomName}`)).size;

  const countStatus = (list, status) => list.filter((u) => u.status === status).length;

  const monthRecords = rentRecords.filter((r) => r.month === monthKey);
  const expected = monthRecords.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const received = monthRecords.filter((r) => r.status === 'paid').reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const outstanding = monthRecords.filter((r) => r.status !== 'paid').reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const todaysCollection = rentRecords.filter((r) => r.paidDate === today).reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const overdueAmount = rentRecords.filter((r) => r.status === 'overdue').reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const monthlyExpenses = expenses.filter((e) => (e.date || '').slice(0, 7) === monthKey).reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const daysBetween = (fromISO, toISO) => Math.round((new Date(toISO) - new Date(fromISO)) / (1000 * 60 * 60 * 24));
  const expiringWithin30 = tenants.filter(
    (t) => t.status === 'active' && t.agreementEnd && daysBetween(today, t.agreementEnd) >= 0 && daysBetween(today, t.agreementEnd) <= 30
  ).length;

  const activities = [];
  rentRecords.filter((r) => r.status === 'paid').forEach((r) => {
    const tenant = tenants.find((t) => t.id === r.tenantId);
    const unit = units.find((u) => u.id === r.unitId);
    activities.push({ date: r.paidDate, text: `Rent received from ${unit ? unit.name : 'unit'} (${tenant ? tenant.name : ''})` });
  });
  reminders.filter((r) => r.status === 'sent').forEach((r) => {
    const tenant = tenants.find((t) => t.id === r.tenantId);
    activities.push({ date: (r.sentAt || r.createdAt || '').slice(0, 10), text: `Reminder sent to ${tenant ? tenant.name : 'tenant'}` });
  });
  tenants.filter((t) => t.status === 'movedOut' && t.moveOutDate).forEach((t) => {
    activities.push({ date: t.moveOutDate, text: `${t.name} moved out` });
  });
  activities.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  res.json({
    portfolio: {
      totalProperties: properties.length,
      residential: properties.filter((p) => p.type === 'residential').length,
      commercial: properties.filter((p) => p.type === 'commercial').length,
      pg: properties.filter((p) => p.type === 'pg').length,
    },
    occupancy: {
      totalFlats: flats.length,
      totalShops: shops.length,
      totalPgRooms: pgRooms,
      totalPgBeds: beds.length,
      occupied: countStatus(units, 'occupied'),
      vacant: countStatus(units, 'vacant'),
      reserved: countStatus(units, 'reserved'),
      maintenance: countStatus(units, 'maintenance'),
    },
    rent: {
      monthlyExpected: expected,
      monthlyReceived: received,
      outstanding,
      todaysCollection,
      overdueAmount,
    },
    expenses: {
      monthlyTotal: monthlyExpenses,
      monthlyNet: received - monthlyExpenses,
    },
    agreements: { expiringWithin30 },
    pg: {
      vacantBeds: countStatus(beds, 'vacant'),
      occupiedBeds: countStatus(beds, 'occupied'),
      reservedBeds: countStatus(beds, 'reserved'),
    },
    recentActivities: activities.slice(0, 10),
  });
});

module.exports = router;
