const fs = require('fs');
const path = require('path');

// Overridable via env so a hosting platform's persistent disk (e.g. Render)
// can be pointed at these instead of the repo checkout, which gets wiped on redeploy.
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', '..', 'data');
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'uploads');

function filePath(name) {
  return path.join(DATA_DIR, `${name}.json`);
}

function ensureFile(name, fallbackRaw) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const fp = filePath(name);
  if (!fs.existsSync(fp)) fs.writeFileSync(fp, fallbackRaw, 'utf8');
  return fp;
}

// Reads/writes are synchronous by design: this is a single-admin app with
// small JSON files, and services like rentEngine/reminderEngine must see
// each other's writes immediately (no async write queue to race against).

function readCollection(name) {
  const fp = ensureFile(name, '[]');
  const raw = fs.readFileSync(fp, 'utf8').trim();
  return raw ? JSON.parse(raw) : [];
}

function writeCollection(name, data) {
  const fp = ensureFile(name, '[]');
  fs.writeFileSync(fp, JSON.stringify(data, null, 2), 'utf8');
}

function readObject(name, fallback) {
  const fp = ensureFile(name, JSON.stringify(fallback, null, 2));
  const raw = fs.readFileSync(fp, 'utf8').trim();
  return raw ? JSON.parse(raw) : fallback;
}

function writeObject(name, data) {
  const fp = ensureFile(name, JSON.stringify(data, null, 2));
  fs.writeFileSync(fp, JSON.stringify(data, null, 2), 'utf8');
}

module.exports = { readCollection, writeCollection, readObject, writeObject, DATA_DIR, UPLOAD_DIR };
