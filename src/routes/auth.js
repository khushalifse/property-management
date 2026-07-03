const express = require('express');
const bcrypt = require('bcryptjs');
const { readCollection, writeCollection } = require('../utils/jsonStore');

const router = express.Router();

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

module.exports = router;
