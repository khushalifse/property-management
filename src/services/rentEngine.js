const { v4: uuid } = require('uuid');
const { readCollection, writeCollection } = require('../utils/jsonStore');

function currentMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function dueDateFor(dueDay, date = new Date()) {
  const day = Math.min(Math.max(Number(dueDay) || 1, 1), 28);
  const d = new Date(date.getFullYear(), date.getMonth(), day);
  return d.toISOString().slice(0, 10);
}

// Ensures every active, occupied tenant has a rent record for the current month,
// and flips any pending record whose due date has passed to overdue.
function runDaily(now = new Date()) {
  const tenants = readCollection('tenants');
  const units = readCollection('units');
  const rentRecords = readCollection('rentRecords');
  const monthKey = currentMonthKey(now);
  const today = now.toISOString().slice(0, 10);
  let changed = false;

  tenants.filter((t) => t.status === 'active').forEach((tenant) => {
    const unit = units.find((u) => u.id === tenant.unitId);
    if (!unit || unit.status !== 'occupied') return;

    const hasRecord = rentRecords.some((r) => r.tenantId === tenant.id && r.month === monthKey);
    if (!hasRecord) {
      rentRecords.push({
        id: uuid(),
        tenantId: tenant.id,
        unitId: tenant.unitId,
        month: monthKey,
        amount: Number(tenant.rent) || 0,
        dueDate: dueDateFor(tenant.dueDay, now),
        status: 'pending',
        paidDate: '',
        paymentMode: '',
        referenceNumber: '',
        createdAt: new Date().toISOString(),
      });
      changed = true;
    }
  });

  rentRecords.forEach((r) => {
    if (r.status === 'pending' && r.dueDate < today) {
      r.status = 'overdue';
      changed = true;
    }
  });

  if (changed) writeCollection('rentRecords', rentRecords);
  return changed;
}

module.exports = { runDaily, currentMonthKey, dueDateFor };
