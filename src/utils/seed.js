const bcrypt = require('bcryptjs');
const { readCollection, writeCollection, readObject } = require('./jsonStore');
const { v4: uuid } = require('uuid');

const DEFAULT_SETTINGS = {
  reminderOffsets: { beforeDue: [5, 2], overdueRepeatDays: 3 },
  agreementOffsets: [90, 60, 30, 15, 7],
  whatsappTemplates: {
    rentReminderBefore: 'Hi {{name}}, this is a reminder that your rent of Rs.{{amount}} for {{unit}} is due on {{dueDate}}.',
    rentReminderDue: 'Hi {{name}}, your rent of Rs.{{amount}} for {{unit}} is due today ({{dueDate}}).',
    rentReminderOverdue: 'Hi {{name}}, your rent of Rs.{{amount}} for {{unit}} was due on {{dueDate}} and is still pending. Please clear it at the earliest.',
    paymentReceived: 'Hi {{name}}, we have received your rent payment of Rs.{{amount}} for {{unit}}. Thank you!',
    agreementRenewal: 'Hi {{name}}, your rental agreement for {{unit}} is set to expire on {{agreementEnd}}. Please let us know about renewal.',
    depositRefund: 'Hi {{name}}, your security deposit of Rs.{{deposit}} for {{unit}} is being processed for refund.',
    moveOutReminder: 'Hi {{name}}, this is a reminder regarding your upcoming move-out from {{unit}} on {{moveOutDate}}.',
    pgWelcome: 'Welcome to {{property}}, {{name}}! You have been assigned {{unit}}. We are glad to have you with us.',
    maintenanceNotice: 'Hi {{name}}, please note: {{message}}'
  },
  propertyDefaults: { currency: 'INR' },
  email: { enabled: false, fromName: 'PropertyOS Lite' }
};

const DEFAULT_USERS = [
  { name: 'Arjun', email: 'arjunshah1@hotmail.com' },
  { name: 'Sunil', email: 'sunilkshah@hotmail.com' },
];

async function seed() {
  const users = readCollection('users');
  if (users.length === 0) {
    const seeded = [];
    for (const u of DEFAULT_USERS) {
      const passwordHash = await bcrypt.hash('123', 10);
      seeded.push({ id: uuid(), name: u.name, email: u.email, passwordHash, mustChangePassword: true });
    }
    writeCollection('users', seeded);
    console.log(`Seeded users: ${seeded.map((u) => u.email).join(', ')} — temporary password "123", must change on first login`);
  }
  readObject('settings', DEFAULT_SETTINGS);
  ['properties', 'units', 'tenants', 'rentRecords', 'documents', 'reminders', 'expenses'].forEach((c) => readCollection(c));
}

module.exports = { seed, DEFAULT_SETTINGS };
