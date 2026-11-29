const crypto = require('node:crypto');

const SECRET = process.env.ADMIN_SECRET || '';
const TTL = 1000 * 60 * 60 * 12;

function sign(exp) {
  return crypto.createHmac('sha256', SECRET).update(String(exp)).digest('hex');
}

function makeToken() {
  const exp = Date.now() + TTL;
  return `${exp}.${sign(exp)}`;
}

function verifyToken(token) {
  if (!SECRET || !token) return false;
  const i = token.indexOf('.');
  if (i < 1) return false;
  const exp = token.slice(0, i);
  const sig = token.slice(i + 1);
  if (!/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  const want = Buffer.from(sign(exp));
  const got = Buffer.from(sig);
  if (want.length !== got.length) return false;
  return crypto.timingSafeEqual(want, got);
}

function cookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

const isAuthed = (req) => verifyToken(cookies(req).admin_session);

function cookieHeader(token) {
  const base = `admin_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Strict`;
  return token ? `${base}; Max-Age=${TTL / 1000}` : `${base}; Max-Age=0`;
}

function samePassword(input) {
  if (!SECRET || typeof input !== 'string') return false;
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(SECRET).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = { isAuthed, makeToken, cookieHeader, samePassword, cookies };  