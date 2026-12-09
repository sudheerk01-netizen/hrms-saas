// HRMS SaaS MVP - zero-dependency (Node 22+): http + node:sqlite + crypto
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const SECRET = process.env.HRMS_SECRET || 'dev-secret-change-me';
if (process.env.NODE_ENV === 'production' && !process.env.HRMS_SECRET) { console.error('HRMS_SECRET must be set in production'); process.exit(1); }
const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, 'hrms.db'));
db.exec(`
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS orgs(id INTEGER PRIMARY KEY, name TEXT, plan TEXT DEFAULT 'Starter', max_emp INTEGER DEFAULT 25, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, org_id INTEGER, email TEXT UNIQUE, pass TEXT, role TEXT, emp_id INTEGER);
CREATE TABLE IF NOT EXISTS employees(id INTEGER PRIMARY KEY, org_id INTEGER, code TEXT, name TEXT, email TEXT, department TEXT, designation TEXT, manager_id INTEGER, doj TEXT, annual_ctc REAL DEFAULT 0, status TEXT DEFAULT 'active');
CREATE TABLE IF NOT EXISTS attendance(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, day TEXT, check_in TEXT, check_out TEXT, UNIQUE(emp_id, day));
CREATE TABLE IF NOT EXISTS leaves(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, type TEXT, from_date TEXT, to_date TEXT, days REAL, reason TEXT, status TEXT DEFAULT 'pending', decided_by INTEGER);
CREATE TABLE IF NOT EXISTS payslips(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, month TEXT, data TEXT, UNIQUE(emp_id, month));
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, org_id INTEGER, user_id INTEGER, action TEXT, detail TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP);
`);

// ---------- helpers ----------
const hash = (p, salt = crypto.randomBytes(16).toString('hex')) => salt + ':' + crypto.scryptSync(p, salt, 32).toString('hex');
const verify = (p, h) => { const [s] = h.split(':'); const a = Buffer.from(hash(p, s)), b = Buffer.from(h); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const sign = (obj) => { const b = Buffer.from(JSON.stringify({ ...obj, exp: Date.now() + 12 * 3600e3 })).toString('base64url'); return b + '.' + crypto.createHmac('sha256', SECRET).update(b).digest('base64url'); };
const unsign = (t) => { try { const [b, s] = t.split('.'); const e = crypto.createHmac('sha256', SECRET).update(b).digest('base64url'); if (s.length !== e.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(e))) return null; const o = JSON.parse(Buffer.from(b, 'base64url')); return o.exp > Date.now() ? o : null; } catch { return null; } };
const q = (sql, ...a) => db.prepare(sql).all(...a);
const one = (sql, ...a) => db.prepare(sql).get(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);
const audit = (u, action, detail) => run('INSERT INTO audit(org_id,user_id,action,detail) VALUES(?,?,?,?)', u.org, u.uid, action, detail || '');
class HttpErr extends Error { constructor(c, m) { super(m); this.code = c; } }
const need = (c, m) => { if (!c) throw new HttpErr(400, m); };
const today = () => new Date().toISOString().slice(0, 10);
const validDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(new Date(d));

// ---------- payroll (configurable constants; MVP simplification, verify with a CA before production) ----------
const PAYROLL_CFG = { basicPct: 0.40, hraPctOfBasic: 0.50, pfRate: 0.12, pfWageCap: 15000, ptSlab: 200, ptThreshold: 15000 };
function computePayslip(emp, month, lopDays, workingDays) {
  const c = PAYROLL_CFG, monthlyCtc = emp.annual_ctc / 12;
  const basic = monthlyCtc * c.basicPct, hra = basic * c.hraPctOfBasic;
  const employerPf = Math.min(basic, c.pfWageCap) * c.pfRate;
  const special = Math.max(0, monthlyCtc - basic - hra - employerPf);
  const gross = basic + hra + special;
  const paidRatio = Math.max(0, (workingDays - lopDays) / workingDays);
  const g = gross * paidRatio, b = basic * paidRatio;
  const pf = Math.min(b, c.pfWageCap) * c.pfRate;
  const pt = g > c.ptThreshold ? c.ptSlab : 0;
  const net = g - pf - pt;
  const r = (x) => Math.round(x * 100) / 100;
  return { month, workingDays, lopDays, earnings: { basic: r(b), hra: r(hra * paidRatio), special: r(special * paidRatio), gross: r(g) }, deductions: { employeePF: r(pf), professionalTax: pt, total: r(pf + pt) }, employerPF: r(employerPf * paidRatio), net: r(net) };
}
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5) + 1;

// ---------- routes ----------
const ROLES = ['org_admin', 'hr', 'manager', 'employee'];
const isHR = (u) => ['org_admin', 'hr'].includes(u.role);
const routes = [];
const route = (m, p, auth, fn) => routes.push({ m, re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), auth, fn });

route('POST', '/api/signup', false, ({ body }) => {
  need(body.company && body.email && body.password && body.name, 'company, name, email, password required');
  need(/^\S+@\S+\.\S+$/.test(body.email), 'invalid email');
  need(body.password.length >= 8, 'password must be at least 8 characters');
  need(!one('SELECT 1 FROM users WHERE email=?', body.email.toLowerCase()), 'email already registered');
  run('BEGIN');
  try {
    const org = run('INSERT INTO orgs(name) VALUES(?)', body.company).lastInsertRowid;
    const emp = run('INSERT INTO employees(org_id,code,name,email,department,designation,doj) VALUES(?,?,?,?,?,?,?)', org, 'EMP001', body.name, body.email.toLowerCase(), 'Management', 'Administrator', today()).lastInsertRowid;
    const uid = run('INSERT INTO users(org_id,email,pass,role,emp_id) VALUES(?,?,?,?,?)', org, body.email.toLowerCase(), hash(body.password), 'org_admin', emp).lastInsertRowid;
    run('COMMIT');
    return { token: sign({ uid: Number(uid), org: Number(org), role: 'org_admin', emp: Number(emp) }) };
  } catch (e) { run('ROLLBACK'); throw e; }
});

route('POST', '/api/login', false, ({ body }) => {
  const u = one('SELECT * FROM users WHERE email=?', String(body.email || '').toLowerCase());
  if (!u || !verify(String(body.password || ''), u.pass)) throw new HttpErr(401, 'invalid credentials');
  return { token: sign({ uid: u.id, org: u.org_id, role: u.role, emp: u.emp_id }), role: u.role };
});

route('GET', '/api/me', true, ({ u }) => ({ role: u.role, org: one('SELECT id,name,plan,max_emp FROM orgs WHERE id=?', u.org), employee: one('SELECT * FROM employees WHERE id=? AND org_id=?', u.emp, u.org) }));

route('GET', '/api/dashboard', true, ({ u }) => {
  const o = u.org, t = today();
  return {
    totalEmployees: one("SELECT COUNT(*) c FROM employees WHERE org_id=? AND status='active'", o).c,
    presentToday: one('SELECT COUNT(*) c FROM attendance WHERE org_id=? AND day=?', o, t).c,
    pendingLeaves: one("SELECT COUNT(*) c FROM leaves WHERE org_id=? AND status='pending'", o).c,
    monthlyCtc: Math.round(one("SELECT COALESCE(SUM(annual_ctc),0)/12 s FROM employees WHERE org_id=? AND status='active'", o).s),
    byDepartment: q("SELECT department, COUNT(*) count FROM employees WHERE org_id=? AND status='active' GROUP BY department", o),
  };
});

// employees
route('GET', '/api/employees', true, ({ u }) => {
  if (u.role === 'employee') return q('SELECT id,code,name,department,designation FROM employees WHERE org_id=? AND id=?', u.org, u.emp);
  return q('SELECT * FROM employees WHERE org_id=? ORDER BY id', u.org).map((e) => (isHR(u) || u.role === 'manager') ? e : e);
});
route('POST', '/api/employees', true, ({ u, body }) => {
  need(isHR(u), 'forbidden');
  need(body.name && body.email, 'name and email required');
  need(/^\S+@\S+\.\S+$/.test(body.email), 'invalid email');
  need(!one('SELECT 1 FROM users WHERE email=?', body.email.toLowerCase()), 'email already in use');
  const org = one('SELECT max_emp FROM orgs WHERE id=?', u.org);
  const n = one("SELECT COUNT(*) c FROM employees WHERE org_id=? AND status='active'", u.org).c;
  need(n < org.max_emp, `plan limit reached (${org.max_emp} employees)`);
  const role = body.role || 'employee'; need(ROLES.includes(role) && (role !== 'org_admin' || u.role === 'org_admin'), 'invalid role');
  const ctc = Number(body.annual_ctc || 0); need(ctc >= 0 && isFinite(ctc), 'invalid CTC');
  const code = 'EMP' + String(one('SELECT COUNT(*) c FROM employees WHERE org_id=?', u.org).c + 1).padStart(3, '0');
  const pw = body.password || crypto.randomBytes(5).toString('hex');
  run('BEGIN');
  try {
    const id = run('INSERT INTO employees(org_id,code,name,email,department,designation,manager_id,doj,annual_ctc) VALUES(?,?,?,?,?,?,?,?,?)', u.org, code, body.name, body.email.toLowerCase(), body.department || '', body.designation || '', body.manager_id || null, body.doj || today(), ctc).lastInsertRowid;
    run('INSERT INTO users(org_id,email,pass,role,emp_id) VALUES(?,?,?,?,?)', u.org, body.email.toLowerCase(), hash(pw), role, id);
    run('COMMIT'); audit(u, 'employee.create', code);
    return { id: Number(id), code, tempPassword: pw };
  } catch (e) { run('ROLLBACK'); throw e; }
});
route('PUT', '/api/employees/:id', true, ({ u, params, body }) => {
  need(isHR(u), 'forbidden');
  const e = one('SELECT * FROM employees WHERE id=? AND org_id=?', params.id, u.org); if (!e) throw new HttpErr(404, 'not found');
  const m = { ...e, ...body };
  run('UPDATE employees SET name=?,department=?,designation=?,manager_id=?,annual_ctc=?,status=? WHERE id=? AND org_id=?', m.name, m.department, m.designation, m.manager_id, Number(m.annual_ctc), m.status, e.id, u.org);
  audit(u, 'employee.update', e.code); return { ok: true };
});

// attendance
route('POST', '/api/attendance/check-in', true, ({ u }) => {
  const t = today(); const ex = one('SELECT * FROM attendance WHERE emp_id=? AND day=?', u.emp, t);
  need(!ex, 'already checked in today');
  run('INSERT INTO attendance(org_id,emp_id,day,check_in) VALUES(?,?,?,?)', u.org, u.emp, t, new Date().toISOString()); return { ok: true };
});
route('POST', '/api/attendance/check-out', true, ({ u }) => {
  const ex = one('SELECT * FROM attendance WHERE emp_id=? AND day=?', u.emp, today());
  need(ex, 'not checked in'); need(!ex.check_out, 'already checked out');
  run('UPDATE attendance SET check_out=? WHERE id=?', new Date().toISOString(), ex.id); return { ok: true };
});
route('GET', '/api/attendance', true, ({ u }) => isHR(u)
  ? q('SELECT a.*, e.name FROM attendance a JOIN employees e ON e.id=a.emp_id WHERE a.org_id=? ORDER BY day DESC, a.id DESC LIMIT 200', u.org)
  : q('SELECT a.*, e.name FROM attendance a JOIN employees e ON e.id=a.emp_id WHERE a.org_id=? AND a.emp_id=? ORDER BY day DESC LIMIT 100', u.org, u.emp));

// leaves
route('POST', '/api/leaves', true, ({ u, body }) => {
  need(['casual', 'sick', 'earned', 'unpaid'].includes(body.type), 'invalid leave type');
  need(validDate(body.from_date) && validDate(body.to_date), 'invalid dates');
  const days = daysBetween(body.from_date, body.to_date); need(days >= 1, 'to_date before from_date');
  const overlap = one("SELECT 1 FROM leaves WHERE emp_id=? AND status!='rejected' AND from_date<=? AND to_date>=?", u.emp, body.to_date, body.from_date);
  need(!overlap, 'overlaps an existing leave request');
  const id = run('INSERT INTO leaves(org_id,emp_id,type,from_date,to_date,days,reason) VALUES(?,?,?,?,?,?,?)', u.org, u.emp, body.type, body.from_date, body.to_date, days, body.reason || '').lastInsertRowid;
  return { id: Number(id) };
});
route('GET', '/api/leaves', true, ({ u }) => {
  const base = 'SELECT l.*, e.name FROM leaves l JOIN employees e ON e.id=l.emp_id WHERE l.org_id=?';
  if (isHR(u)) return q(base + ' ORDER BY l.id DESC', u.org);
  if (u.role === 'manager') return q(base + ' AND (e.manager_id=? OR l.emp_id=?) ORDER BY l.id DESC', u.org, u.emp, u.emp);
  return q(base + ' AND l.emp_id=? ORDER BY l.id DESC', u.org, u.emp);
});
route('POST', '/api/leaves/:id/decision', true, ({ u, params, body }) => {
  need(['approved', 'rejected'].includes(body.decision), 'decision must be approved/rejected');
  const l = one('SELECT l.*, e.manager_id FROM leaves l JOIN employees e ON e.id=l.emp_id WHERE l.id=? AND l.org_id=?', params.id, u.org);
  if (!l) throw new HttpErr(404, 'not found');
  need(isHR(u) || (u.role === 'manager' && l.manager_id === u.emp), 'forbidden');
  need(l.emp_id !== u.emp, 'cannot decide your own leave');
  need(l.status === 'pending', 'already decided');
  run('UPDATE leaves SET status=?, decided_by=? WHERE id=?', body.decision, u.uid, l.id); audit(u, 'leave.' + body.decision, String(l.id)); return { ok: true };
});

// payroll
route('POST', '/api/payroll/run', true, ({ u, body }) => {
  need(isHR(u), 'forbidden'); need(/^\d{4}-\d{2}$/.test(body.month || ''), 'month must be YYYY-MM');
  const [y, m] = body.month.split('-').map(Number); need(m >= 1 && m <= 12, 'invalid month');
  const dim = new Date(y, m, 0).getDate(); const first = `${body.month}-01`, last = `${body.month}-${String(dim).padStart(2, '0')}`;
  let count = 0;
  for (const e of q("SELECT * FROM employees WHERE org_id=? AND status='active'", u.org)) {
    let lop = 0;
    for (const l of q("SELECT * FROM leaves WHERE emp_id=? AND type='unpaid' AND status='approved' AND from_date<=? AND to_date>=?", e.id, last, first)) {
      const s = l.from_date > first ? l.from_date : first, t = l.to_date < last ? l.to_date : last; lop += daysBetween(s, t);
    }
    const data = JSON.stringify(computePayslip(e, body.month, Math.min(lop, dim), dim));
    run('INSERT INTO payslips(org_id,emp_id,month,data) VALUES(?,?,?,?) ON CONFLICT(emp_id,month) DO UPDATE SET data=excluded.data', u.org, e.id, body.month, data); count++;
  }
  audit(u, 'payroll.run', body.month); return { month: body.month, processed: count };
});
route('GET', '/api/payslips', true, ({ u }) => {
  const rows = isHR(u) ? q('SELECT p.*, e.name, e.code FROM payslips p JOIN employees e ON e.id=p.emp_id WHERE p.org_id=? ORDER BY month DESC, p.id', u.org)
    : q('SELECT p.*, e.name, e.code FROM payslips p JOIN employees e ON e.id=p.emp_id WHERE p.org_id=? AND p.emp_id=? ORDER BY month DESC', u.org, u.emp);
  return rows.map((r) => ({ ...r, data: JSON.parse(r.data) }));
});
route('GET', '/api/audit', true, ({ u }) => { need(isHR(u), 'forbidden'); return q('SELECT * FROM audit WHERE org_id=? ORDER BY id DESC LIMIT 100', u.org); });

// ---------- server ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  try {
    if (url.pathname.startsWith('/api/')) {
      const r = routes.map((r) => ({ r, m: r.m === req.method && url.pathname.match(r.re) })).find((x) => x.m);
      if (!r) return send(404, { error: 'not found' });
      let u = null;
      if (r.r.auth) { u = unsign((req.headers.authorization || '').replace('Bearer ', '')); if (!u) return send(401, { error: 'unauthorized' }); }
      let raw = ''; for await (const c of req) { raw += c; if (raw.length > 1e6) throw new HttpErr(413, 'too large'); }
      let body = {}; if (raw) { try { body = JSON.parse(raw); } catch { throw new HttpErr(400, 'invalid JSON'); } }
      return send(200, await r.r.fn({ u, body, params: r.m.groups || {} }));
    }
    const file = path.join(__dirname, 'public', url.pathname === '/' ? 'index.html' : url.pathname);
    if (!file.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
  } catch (e) { if (!(e instanceof HttpErr)) console.error(e); send(e.code || 500, { error: e instanceof HttpErr ? e.message : 'server error' }); }
});
if (require.main === module) server.listen(PORT, () => console.log(`HRMS running on http://localhost:${PORT}`));
module.exports = { server, computePayslip };
