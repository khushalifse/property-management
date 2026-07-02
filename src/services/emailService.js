const nodemailer = require('nodemailer');

let transporter = null;

function isConfigured() {
  return !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

function getTransporter() {
  if (!isConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
    });
  }
  return transporter;
}

async function sendMail({ to, subject, text, fromName }) {
  if (!to) throw new Error('Recipient has no email address on file');
  const t = getTransporter();
  if (!t) throw new Error('Email is not configured. Add GMAIL_USER and GMAIL_APP_PASSWORD to .env');
  await t.sendMail({
    from: `"${fromName || 'PropertyOS Lite'}" <${process.env.GMAIL_USER}>`,
    to,
    subject,
    text,
  });
}

module.exports = { isConfigured, sendMail };
