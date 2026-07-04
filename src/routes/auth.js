const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { readCollection, writeCollection } = require('../utils/jsonStore');
const emailService = require('../services/emailService');

const router = express.Router();

// How long a password-reset link stays valid.
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const users = readCollection('users');
  const user = users.find((u) => u.email.toLowerCase() === String(email).toLowerCase());
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) return res.status(401).json({ error: 'Invalid credentials' });

  req.session.userId = user.id;
  req.session.email = user.email;
  req.session.name = user.name || user.email;
  req.session.mustChangePassword = !!user.mustChangePassword;
  res.json({ id: user.id, email: user.email, name: user.name || user.email, mustChangePassword: !!user.mustChangePassword });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

router.get('/me', (req, res) => {
  if (req.session && req.session.userId) {
    return res.json({
      id: req.session.userId,
      email: req.session.email,
      name: req.session.name || req.session.email,
      mustChangePassword: !!req.session.mustChangePassword,
    });
  }
  res.status(401).json({ error: 'Not authenticated' });
});

// Self-service password change — used both for the normal "change my password"
// case and to satisfy a forced mustChangePassword after an admin-set temporary one.
router.post('/change-password', async (req, res) => {
  if (!req.session || !req.session.userId) return res.status(401).json({ error: 'Not authenticated' });

  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Current and new password are required' });
  if (newPassword.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters' });

  const users = readCollection('users');
  const idx = users.findIndex((u) => u.id === req.session.userId);
  if (idx === -1) return res.status(401).json({ error: 'Not authenticated' });

  const match = await bcrypt.compare(currentPassword, users[idx].passwordHash);
  if (!match) return res.status(400).json({ error: 'Current password is incorrect' });

  users[idx].passwordHash = await bcrypt.hash(newPassword, 10);
  users[idx].mustChangePassword = false;
  writeCollection('users', users);

  req.session.mustChangePassword = false;
  res.json({ ok: true });
});

// Step 1 of forgot-password: user submits their email, we email a reset link.
// The response is intentionally generic so it never reveals whether an email
// is registered (avoids account enumeration).
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: 'Email is required' });

  const genericMsg = 'If that email is registered, a password reset link has been sent to it.';

  if (!emailService.isConfigured()) {
    return res.status(503).json({ error: 'Password reset email is not set up. Please contact the administrator.' });
  }

  const users = readCollection('users');
  const idx = users.findIndex((u) => u.email.toLowerCase() === String(email).toLowerCase());

  if (idx === -1) {
    // Don't disclose that the account is unknown.
    return res.json({ ok: true, message: genericMsg });
  }

  const token = crypto.randomBytes(32).toString('hex');
  users[idx].resetTokenHash = hashToken(token);
  users[idx].resetTokenExpires = Date.now() + RESET_TOKEN_TTL_MS;
  writeCollection('users', users);

  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const resetUrl = `${baseUrl}/reset-password.html?token=${token}`;

  try {
    await emailService.sendMail({
      to: users[idx].email,
      subject: 'Reset your PropertyOS Lite password',
      text:
        `Hi ${users[idx].name || ''},\n\n` +
        `We received a request to reset your PropertyOS Lite password.\n\n` +
        `Click the link below to choose a new password. This link expires in 1 hour:\n\n` +
        `${resetUrl}\n\n` +
        `If you didn't request this, you can safely ignore this email — your password won't change.`,
    });
  } catch (err) {
    console.error('Failed to send password reset email:', err.message);
    return res.status(500).json({ error: 'Could not send the reset email. Please try again later.' });
  }

  res.json({ ok: true, message: genericMsg });
});

// Step 2 of forgot-password: user follows the emailed link and sets a new password.
router.post('/reset-password', async (req, res) => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword) return res.status(400).json({ error: 'Token and new password are required' });
  if (newPassword.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters' });

  const users = readCollection('users');
  const tokenHash = hashToken(token);
  const idx = users.findIndex((u) => u.resetTokenHash === tokenHash);
  if (idx === -1) return res.status(400).json({ error: 'This reset link is invalid. Please request a new one.' });
  if (!users[idx].resetTokenExpires || users[idx].resetTokenExpires < Date.now()) {
    return res.status(400).json({ error: 'This reset link has expired. Please request a new one.' });
  }

  users[idx].passwordHash = await bcrypt.hash(newPassword, 10);
  users[idx].mustChangePassword = false;
  delete users[idx].resetTokenHash;
  delete users[idx].resetTokenExpires;
  writeCollection('users', users);

  res.json({ ok: true });
});

module.exports = router;
