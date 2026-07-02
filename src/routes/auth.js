const express = require('express');
const bcrypt = require('bcryptjs');
const { readCollection } = require('../utils/jsonStore');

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
  res.json({ id: user.id, email: user.email, name: user.name || user.email });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

router.get('/me', (req, res) => {
  if (req.session && req.session.userId) {
    return res.json({ id: req.session.userId, email: req.session.email, name: req.session.name || req.session.email });
  }
  res.status(401).json({ error: 'Not authenticated' });
});

module.exports = router;
