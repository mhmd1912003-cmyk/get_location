const express = require('express');
const fs = require('fs');
const app = express();

app.use(express.json());
app.use(express.static('public'));

app.post('/api/location', (req, res) => {
  const { lat, lng, accuracy, ua } = req.body || {};
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ ok: false, error: 'إحداثيات غير صالحة' });
  }
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '')
    .split(',')[0].trim();

  const rec = { lat, lng, accuracy, ip, ua, ts: new Date().toISOString() };
  fs.appendFileSync('locations.jsonl', JSON.stringify(rec) + '\n');
  console.log('new location:', rec);

  res.json({ ok: true });
});

app.get('/api/locations', (req, res) => {
  const raw = fs.existsSync('locations.jsonl')
    ? fs.readFileSync('locations.jsonl', 'utf8').trim()
    : '';
  res.json(raw ? raw.split('\n').map(JSON.parse) : []);
});

app.listen(3000, () => console.log('http://localhost:3000'));
module.exports = app;