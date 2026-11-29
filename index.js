const express = require('express');
const app = express();

app.use(express.json());

app.post('/api/location', (req, res) => {
  const { lat, lng, accuracy, ua } = req.body || {};

  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({
      ok: false,
      error: 'إحداثيات غير صالحة'
    });
  }

  const ip = (req.headers['x-forwarded-for'] ||
    req.socket.remoteAddress || '')
    .split(',')[0].trim();

  const rec = {
    lat,
    lng,
    accuracy,
    ip,
    ua,
    ts: new Date().toISOString()
  };

  console.log('new location:', rec);

  res.json({ ok: true });
});

app.get('/api/locations', (req, res) => {
  res.json([]);
});

module.exports = app;