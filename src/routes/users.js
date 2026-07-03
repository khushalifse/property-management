const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuid } = require('uuid');
const { readCollection, writeCollection } = require('../utils/jsonStore');

const router = express.Router();

const toSafe = (u) => ({ id: u.id, name: u.name || u.email, email: u.email, mustChangePassword: !!u.mustChangePassword });

router.get('/', (req, res) => {
  res.json(readCollection('users').map(toSafe));
});

router.post('/', async (req, res) => {
  const { name, email, password, mustChangePassword } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'name, email and password are required' });
  }
  // A temporary password the user will be forced to replace on first login
  // doesn't need to meet the normal strength bar.
  if (!mustChangePassword && password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const users = readCollection('users');
  if (users.some((u) => u.email.toLowerCase() === String(email).toLowerCase())) {
    return res.status(400).json({ error: 'A user with this email already exists' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = { id: uuid(), name, email, passwordHash, mustChangePassword: !!mustChangePassword };
  users.push(user);
  writeCollection('users', users);
  res.status(201).json(toSafe(user));
});

router.put('/:id', async (req, res) => {
  const users = readCollection('users');
  const idx = users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'User not found' });

  const { name, email, password, mustChangePassword } = req.body || {};
  if (email) {
    const clash = users.some((u) => u.id !== req.params.id && u.email.toLowerCase() === String(email).toLowerCase());
    if (clash) return res.status(400).json({ error: 'A user with this email already exists' });
    users[idx].email = email;
  }
  if (name) users[idx].name = name;
  if (password) {
    if (!mustChangePassword && password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    users[idx].passwordHash = await bcrypt.hash(password, 10);
    users[idx].mustChangePassword = !!mustChangePassword;
  }
  writeCollection('users', users);
  res.json(toSafe(users[idx]));
});

router.delete('/:id', (req, res) => {
  const users = readCollection('users');
  if (users.length <= 1) return res.status(400).json({ error: 'Cannot delete the only remaining user' });
  if (req.session.userId === req.params.id) {
    return res.status(400).json({ error: 'Cannot delete the account you are currently signed in as' });
  }
  const next = users.filter((u) => u.id !== req.params.id);
  if (next.length === users.length) return res.status(404).json({ error: 'User not found' });
  writeCollection('users', next);
  res.json({ ok: true });
});

module.exports = router;
