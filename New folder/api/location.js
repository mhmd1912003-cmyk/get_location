const { isAuthed } = require('../lib/auth');

const KEY = 'visits';
const memory = (globalThis.__locMem ||= []);

const R_URL = process.env.UPSTASH_REDIS_REST_URL;
const R_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(...parts) {
  const url = R_URL + '/' + parts.map(encodeURIComponent).join('/');
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${R_TOKEN}` },
    cache: 'no-store'
  });
  if (!res.ok) throw new Error('redis ' + res.status);
  return (await res.json()).result;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isAuthed(req)) return res.status(401).json({ ok: false, error: 'غير مصرح' });

  try {
    let rows = [];
    if (R_URL && R_TOKEN) {
      const raw = await redis('LRANGE', KEY, 0, 999);
      rows = (raw || []).map((s) => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean);
    } else {
      rows = memory.slice(0, 1000);
    }
    res.status(200).json({ ok: true, count: rows.length, rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'فشل القراءة' });
  }
};