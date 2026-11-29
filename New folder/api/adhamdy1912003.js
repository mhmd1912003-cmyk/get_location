const { isAuthed, cookies } = require('../lib/auth');

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const base = (title, body) => `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${esc(title)}</title>
<style>
  :root{--bg:#0e0f12;--fg:#f2f3f5;--acc:#ff5a1f;--muted:#9aa0aa;--line:#1e2126}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.6 system-ui,"Segoe UI",Tahoma,sans-serif}
  header{display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between;
         padding:14px 18px;border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--bg);z-index:5}
  h1{font-size:16px;margin:0}
  .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  input,button{font-family:inherit;font-size:13px;padding:9px 12px;border-radius:9px;
                border:1px solid var(--line);background:#15171b;color:var(--fg)}
  button{cursor:pointer;background:var(--acc);border-color:var(--acc);color:#fff;font-weight:700}
  button.ghost{background:transparent;border-color:var(--line);color:var(--fg);font-weight:400}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th,td{padding:9px 10px;border-bottom:1px solid var(--line);text-align:right;vertical-align:top}
  th{color:var(--muted);font-weight:600;position:sticky;top:57px;background:var(--bg)}
  tbody tr:hover{background:#15171b}
  .mono{font-variant-numeric:tabular-nums;font-family:ui-monospace,monospace;direction:ltr;text-align:left}
  .ua{max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted)}
  .tag{font-size:11px;padding:2px 7px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}
  .bad{color:#ff6b6b;border-color:#5a2626}
  .good{color:#4ade80;border-color:#1f5136}
  a{color:var(--acc)}
  .wrap{padding:0 0 40px}
  .login{max-width:360px;margin:12vh auto;padding:26px;background:#15171b;
         border:1px solid #262a31;border-radius:16px;text-align:center}
  .login h1{margin-bottom:14px}
  .login input{width:100%;margin-bottom:10px}
  .login button{width:100%}
  .msg{margin:10px 0 0;font-size:12px;color:#ff6b6b;min-height:16px}
  .empty{padding:40px;text-align:center;color:var(--muted)}
</style></head><body>${body}</body></html>`;

function loginPage(error = '') {
  return base('دخول الأدمن', `
  <form class="login" id="f">
    <h1>لوحة الموقع</h1>
    <input type="password" id="p" placeholder="كلمة المرور" autocomplete="current-password" autofocus required>
    <button type="submit">دخول</button>
    <p class="msg" id="m">${esc(error)}</p>
  </form>
  <script>
    const f = document.getElementById('f'), p = document.getElementById('p'), m = document.getElementById('m');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      m.textContent = '';
      const r = await fetch('/api/admin/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: p.value })
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) return location.reload();
      m.textContent = d.error || 'فشل الدخول';
      p.select();
    });
  </script>`);
}

function dashPage() {
  return base('السجلات', `
  <header>
    <div class="row"><h1>الزيارات</h1><span class="tag" id="count">...</span></div>
    <div class="row">
      <input id="q" placeholder="بحث بالمدينة أو IP" style="width:170px">
      <button class="ghost" id="csv">تصدير CSV</button>
      <button class="ghost" id="out">خروج</button>
    </div>
  </header>
  <div class="wrap">
    <table>
      <thead><tr>
        <th>الوقت</th><th>الإحداثيات</th><th>الدقة</th><th>IP</th>
        <th>IP-geo</th><th>مطابقة</th><th>المتصفح</th><th>خريطة</th>
      </tr></thead>
      <tbody id="tb"><tr><td colspan="8" class="empty">جاري التحميل...</td></tr></tbody>
    </table>
  </div>
  <script>
    const tb = document.getElementById('tb'), q = document.getElementById('q'), count = document.getElementById('count');
    let rows = [], timer = null;

    const km = (a,b,c,d) => { const R=6371, r=x=>x*Math.PI/180;
      const dLat=r(c-a), dLng=r(d-b);
      const h=Math.sin(dLat/2)**2 + Math.cos(r(a))*Math.cos(r(c))*Math.sin(dLng/2)**2;
      return 2*R*Math.asin(Math.sqrt(h)); };

    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c =>
      ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

    function render() {
      const term = q.value.trim().toLowerCase();
      const list = rows.filter(r => !term ||
        (r.ip || '').toLowerCase().includes(term) ||
        (r.ipGeo?.city || '').toLowerCase().includes(term) ||
        (r.ipGeo?.country || '').toLowerCase().includes(term));

      count.textContent = list.length + ' / ' + rows.length;
      if (!list.length) { tb.innerHTML = '<tr><td colspan="8" class="empty">لا نتائج</td></tr>'; return; }

      tb.innerHTML = list.map(r => {
        const acc = Number(r.accuracy) || 0;
        const accCls = acc <= 30 ? 'good' : acc > 500 ? 'bad' : '';
        let match = '—';
        if (r.ipGeo?.lat && r.ipGeo?.lng) {
          const d = km(r.lat, r.lng, +r.ipGeo.lat, +r.ipGeo.lng);
          match = d > 100
            ? '<span class="tag bad">بعيد ' + Math.round(d) + 'كم</span>'
            : '<span class="tag good">متطابق</span>';
        }
        const t = new Date(r.ts).toLocaleString('ar-SA-u-ca-gregory-nu-latn');
        return '<tr>' +
          '<td class="mono">' + esc(t) + '</td>' +
          '<td class="mono">' + Number(r.lat).toFixed(6) + ', ' + Number(r.lng).toFixed(6) + '</td>' +
          '<td><span class="tag ' + accCls + '">±' + Math.round(acc) + 'م</span></td>' +
          '<td class="mono">' + esc(r.ip) + '</td>' +
          '<td>' + esc([r.ipGeo?.city, r.ipGeo?.country].filter(Boolean).join(' / ') || '—') + '</td>' +
          '<td>' + match + '</td>' +
          '<td class="ua" title="' + esc(r.ua) + '">' + esc(r.ua) + '</td>' +
          '<td><a target="_blank" rel="noopener" href="https://www.google.com/maps?q=' +
            Number(r.lat) + ',' + Number(r.lng) + '">فتح</a></td>' +
        '</tr>';
      }).join('');
    }

    async function load() {
      try {
        const res = await fetch('/api/locations', { cache: 'no-store' });
        if (res.status === 401) return location.reload();
        const data = await res.json();
        rows = data.rows || [];
        render();
      } catch (e) { console.warn(e); }
    }

    document.getElementById('csv').addEventListener('click', () => {
      const head = 'time,lat,lng,accuracy,ip,city,country,ua\\n';
      const body = rows.map(r => [r.ts, r.lat, r.lng, r.accuracy, r.ip,
        r.ipGeo?.city || '', r.ipGeo?.country || '', '"' + (r.ua || '').replace(/"/g, '""') + '"'].join(',')).join('\\n');
      const url = URL.createObjectURL(new Blob([head + body], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url; a.download = 'visits.csv'; a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('out').addEventListener('click', async () => {
      await fetch('/api/admin/logout', { method: 'POST' });
      location.reload();
    });

    q.addEventListener('input', render);

    load();
    timer = setInterval(() => { if (!document.hidden) load(); }, 20000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  </script>`);
}

module.exports = (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  if (!process.env.ADMIN_SECRET) {
    return res.status(500).send(loginPage('ADMIN_SECRET غير مضبوط في متغيرات البيئة'));
  }

  res.status(200).send(isAuthed(req) ? dashPage() : loginPage());
};