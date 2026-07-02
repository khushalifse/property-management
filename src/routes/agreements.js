const express = require('express');
const { readCollection } = require('../utils/jsonStore');

const router = express.Router();

function daysBetween(fromISO, toISO) {
  const from = new Date(fromISO + 'T00:00:00');
  const to = new Date(toISO + 'T00:00:00');
  return Math.round((to - from) / (1000 * 60 * 60 * 24));
}

router.get('/', (req, res) => {
  const tenants = readCollection('tenants');
  const units = readCollection('units');
  const properties = readCollection('properties');
  const today = new Date().toISOString().slice(0, 10);

  const list = tenants
    .filter((t) => t.status === 'active' && t.agreementEnd)
    .map((t) => {
      const unit = units.find((u) => u.id === t.unitId);
      const property = properties.find((p) => p.id === t.propertyId);
      return {
        tenantId: t.id,
        tenantName: t.name,
        unitName: unit ? unit.name : '',
        propertyName: property ? property.name : '',
        agreementStart: t.agreementStart,
        agreementEnd: t.agreementEnd,
        rent: t.rent,
        deposit: t.deposit,
        daysToExpiry: daysBetween(today, t.agreementEnd),
      };
    })
    .sort((a, b) => a.daysToExpiry - b.daysToExpiry);

  const { expiringWithin } = req.query;
  const filtered = expiringWithin
    ? list.filter((a) => a.daysToExpiry <= Number(expiringWithin) && a.daysToExpiry >= 0)
    : list;

  res.json(filtered);
});

module.exports = router;
