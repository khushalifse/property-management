const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuid } = require('uuid');
const { readCollection, writeCollection, UPLOAD_DIR } = require('../utils/jsonStore');

const router = express.Router();

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuid()}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 15 * 1024 * 1024 } });

router.get('/', (req, res) => {
  let documents = readCollection('documents');
  const { tenantId } = req.query;
  if (tenantId) documents = documents.filter((d) => d.tenantId === tenantId);
  res.json(documents);
});

router.post('/', upload.single('file'), (req, res) => {
  const { tenantId, category } = req.body || {};
  if (!tenantId || !req.file) return res.status(400).json({ error: 'tenantId and file are required' });

  const documents = readCollection('documents');
  const doc = {
    id: uuid(),
    tenantId,
    category: category || 'Other',
    fileName: req.file.originalname,
    storedPath: req.file.filename,
    uploadedAt: new Date().toISOString(),
  };
  documents.push(doc);
  writeCollection('documents', documents);
  res.status(201).json(doc);
});

router.get('/:id/download', (req, res) => {
  const documents = readCollection('documents');
  const doc = documents.find((d) => d.id === req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  res.download(path.join(UPLOAD_DIR, doc.storedPath), doc.fileName);
});

router.delete('/:id', (req, res) => {
  const documents = readCollection('documents');
  const doc = documents.find((d) => d.id === req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  const filePath = path.join(UPLOAD_DIR, doc.storedPath);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  writeCollection('documents', documents.filter((d) => d.id !== req.params.id));
  res.json({ ok: true });
});

module.exports = router;
