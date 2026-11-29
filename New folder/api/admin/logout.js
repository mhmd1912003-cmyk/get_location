const { cookieHeader } = require('../../lib/auth');

module.exports = (req, res) => {
  res.setHeader('Set-Cookie', cookieHeader(''));
  res.status(200).json({ ok: true });
};