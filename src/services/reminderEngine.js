const { v4: uuid } = require('uuid');
const { readCollection, writeCollection, readObject } = require('../utils/jsonStore');
const { DEFAULT_SETTINGS } = require('../utils/seed');
const emailService = require('./emailService');

// Fire-and-forget: emails a freshly-created reminder if auto-email is enabled,
// the tenant has an address on file, and Gmail credentials are configured.
// Runs after the sync reminders write so a slow/failing send never blocks runDaily().
function maybeAutoEmail(tenant, reminderEntry, settings) {
  if (!settings.email || !settings.email.enabled) return;
  if (!emailService.isConfigured()) return;
  if (!tenant.email) return;

  const subject = reminderEntry.kind === 'rent' ? `Rent Reminder — ${tenant.name}` : `Agreement Renewal — ${tenant.name}`;
  emailService
    .sendMail({ to: tenant.email, subject, text: reminderEntry.message, fromName: settings.email.fromName })
    .then(() => {
      const reminders = readCollection('reminders');
      const idx = reminders.findIndex((r) => r.id === reminderEntry.id);
      if (idx !== -1) {
        reminders[idx].emailSent = true;
        reminders[idx].emailSentAt = new Date().toISOString();
        writeCollection('reminders', reminders);
      }
    })
    .catch((err) => console.error('Auto-email reminder failed:', err.message));
}

function daysBetween(fromISO, toISO) {
  const from = new Date(fromISO + 'T00:00:00');
  const to = new Date(toISO + 'T00:00:00');
  return Math.round((to - from) / (1000 * 60 * 60 * 24));
}

function fillTemplate(template, values) {
  return template.replace(/{{(\w+)}}/g, (_, key) => (values[key] !== undefined ? values[key] : ''));
}

function addReminderIfMissing(reminders, entry) {
  const exists = reminders.some(
    (r) => r.tenantId === entry.tenantId && r.kind === entry.kind && r.stage === entry.stage &&
      (entry.rentRecordId ? r.rentRecordId === entry.rentRecordId : true)
  );
  if (!exists) reminders.push(entry);
  return !exists;
}

function runDaily(now = new Date()) {
  const settings = readObject('settings', DEFAULT_SETTINGS);
  const tenants = readCollection('tenants');
  const units = readCollection('units');
  const properties = readCollection('properties');
  const rentRecords = readCollection('rentRecords');
  const reminders = readCollection('reminders');
  const today = now.toISOString().slice(0, 10);
  let changed = false;

  const templateValues = (tenant, unit, extra = {}) => ({
    name: tenant.name,
    unit: unit ? unit.name : '',
    amount: extra.amount ?? tenant.rent,
    dueDate: extra.dueDate ?? '',
    deposit: tenant.deposit,
    agreementEnd: tenant.agreementEnd,
    moveOutDate: tenant.moveOutDate,
    property: extra.property ?? '',
    ...extra,
  });

  // Rent reminders
  rentRecords.filter((r) => r.status === 'pending' || r.status === 'overdue').forEach((record) => {
    const tenant = tenants.find((t) => t.id === record.tenantId);
    if (!tenant || tenant.status !== 'active') return;
    const unit = units.find((u) => u.id === record.unitId);
    const daysUntilDue = daysBetween(today, record.dueDate); // positive = due in future

    let stage = null;
    let templateKey = null;
    if (daysUntilDue > 0 && settings.reminderOffsets.beforeDue.includes(daysUntilDue)) {
      stage = `before-${daysUntilDue}`;
      templateKey = 'rentReminderBefore';
    } else if (daysUntilDue === 0) {
      stage = 'due';
      templateKey = 'rentReminderDue';
    } else if (daysUntilDue < 0) {
      const daysOverdue = -daysUntilDue;
      const repeat = settings.reminderOffsets.overdueRepeatDays || 3;
      if (daysOverdue === 2 || daysOverdue === 5 || (daysOverdue > 5 && (daysOverdue - 5) % repeat === 0)) {
        stage = `overdue-${daysOverdue}`;
        templateKey = 'rentReminderOverdue';
      }
    }

    if (stage) {
      const message = fillTemplate(settings.whatsappTemplates[templateKey], templateValues(tenant, unit, {
        amount: record.amount,
        dueDate: record.dueDate,
      }));
      const entry = {
        id: uuid(),
        tenantId: tenant.id,
        rentRecordId: record.id,
        kind: 'rent',
        stage,
        message,
        dueDate: record.dueDate,
        status: 'pending',
        emailSent: false,
        createdAt: new Date().toISOString(),
      };
      const added = addReminderIfMissing(reminders, entry);
      if (added) {
        changed = true;
        maybeAutoEmail(tenant, entry, settings);
      }
    }
  });

  // Agreement expiry reminders
  tenants.filter((t) => t.status === 'active' && t.agreementEnd).forEach((tenant) => {
    const daysUntilExpiry = daysBetween(today, tenant.agreementEnd);
    if (settings.agreementOffsets.includes(daysUntilExpiry)) {
      const unit = units.find((u) => u.id === tenant.unitId);
      const property = properties.find((p) => p.id === tenant.propertyId);
      const stage = `expiry-${daysUntilExpiry}`;
      const message = fillTemplate(settings.whatsappTemplates.agreementRenewal, templateValues(tenant, unit, {
        property: property ? property.name : '',
      }));
      const entry = {
        id: uuid(),
        tenantId: tenant.id,
        rentRecordId: null,
        kind: 'agreement',
        stage,
        message,
        dueDate: tenant.agreementEnd,
        status: 'pending',
        emailSent: false,
        createdAt: new Date().toISOString(),
      };
      const added = addReminderIfMissing(reminders, entry);
      if (added) {
        changed = true;
        maybeAutoEmail(tenant, entry, settings);
      }
    }
  });

  if (changed) writeCollection('reminders', reminders);
  return changed;
}

function stopRemindersForRentRecord(rentRecordId) {
  const reminders = readCollection('reminders');
  let changed = false;
  reminders.forEach((r) => {
    if (r.rentRecordId === rentRecordId && r.status === 'pending') {
      r.status = 'stopped';
      changed = true;
    }
  });
  if (changed) writeCollection('reminders', reminders);
  return changed;
}

module.exports = { runDaily, stopRemindersForRentRecord, fillTemplate };
