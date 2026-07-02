const express = require('express');
const { readCollection } = require('../utils/jsonStore');

const router = express.Router();

router.get('/', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  if (!q) return res.json({ properties: [], units: [], tenants: [] });

  const properties = readCollection('properties');
  const units = readCollection('units');
  const tenants = readCollection('tenants');

  const matchedProperties = properties.filter((p) =>
    p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q)
  );

  let matchedUnits = units.filter((u) =>
    u.name.toLowerCase().includes(q) || u.roomName.toLowerCase().includes(q) || u.floorName.toLowerCase().includes(q)
  );
  if (q === 'vacant' || q === 'occupied' || q === 'reserved' || q === 'maintenance') {
    matchedUnits = units.filter((u) => u.status === q);
  }

  const matchedTenants = tenants.filter((t) =>
    t.name.toLowerCase().includes(q) || t.phone.includes(q) || (t.email || '').toLowerCase().includes(q)
  );

  const enrichUnit = (u) => {
    const property = properties.find((p) => p.id === u.propertyId);
    const tenant = tenants.find((t) => t.id === u.currentTenantId);
    return { ...u, propertyName: property ? property.name : '', tenantName: tenant ? tenant.name : '' };
  };

  const enrichTenant = (t) => {
    const unit = units.find((u) => u.id === t.unitId);
    const property = properties.find((p) => p.id === t.propertyId);
    return { ...t, unitName: unit ? unit.name : '', propertyName: property ? property.name : '' };
  };

  res.json({
    properties: matchedProperties,
    units: matchedUnits.map(enrichUnit),
    tenants: matchedTenants.map(enrichTenant),
  });
});

module.exports = router;
