const { makeToken, cookieHeader, samePassword } = require('../../lib/auth');
const rate = require('../../lib/rate');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false });
  }

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const r = rate.hit(ip);
  if (!r.allowed) {
    return res.status(429).json({ ok: false, error: 'محاولات كثيرة، جرب بعد ربع ساعة' });
  }

  const password = (req.body || {}).password;
  if (!samePassword(password)) {
    return res.status(401).json({ ok: false, error: 'كلمة المرور غلط', left: r.left });
  }

  rate.clear(ip);
  res.setHeader('Set-Cookie', cookieHeader(makeToken()));
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok: true });
};