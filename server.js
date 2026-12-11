// HRMS + Workforce SaaS - zero-dependency (Node 22+): http + node:sqlite + crypto
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const SECRET = process.env.HRMS_SECRET || 'dev-secret-change-me';
if (process.env.NODE_ENV === 'production' && !process.env.HRMS_SECRET) {
  console.error('HRMS_SECRET must be set in production');
  process.exit(1);
}

const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, 'hrms.db'));
db.exec(`
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS orgs(
  id INTEGER PRIMARY KEY, name TEXT, plan TEXT DEFAULT 'Starter', max_emp INTEGER DEFAULT 25,
  work_pattern TEXT DEFAULT '5-day', shift_start TEXT DEFAULT '09:30', shift_end TEXT DEFAULT '18:30',
  payroll_mode TEXT DEFAULT 'leave', pf_enabled INTEGER DEFAULT 1, esic_enabled INTEGER DEFAULT 0,
  country TEXT DEFAULT 'IN', currency TEXT DEFAULT '₹', industry TEXT DEFAULT 'Technology',
  leave_quotas TEXT DEFAULT '{"casual":12,"sick":10,"earned":15,"maternity":180,"paternity":15}',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, org_id INTEGER, email TEXT UNIQUE, pass TEXT, role TEXT, emp_id INTEGER, permissions TEXT DEFAULT '{}');
CREATE TABLE IF NOT EXISTS employees(id INTEGER PRIMARY KEY, org_id INTEGER, code TEXT, name TEXT, email TEXT, department TEXT, designation TEXT, manager_id INTEGER, doj TEXT, annual_ctc REAL DEFAULT 0, status TEXT DEFAULT 'active', salary_hold INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS attendance(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, day TEXT, check_in TEXT, check_out TEXT, break_start TEXT, break_mins INTEGER DEFAULT 0, status TEXT DEFAULT 'present', is_late INTEGER DEFAULT 0, selfie_in TEXT, selfie_out TEXT, UNIQUE(emp_id, day));
CREATE TABLE IF NOT EXISTS leaves(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, type TEXT, from_date TEXT, to_date TEXT, days REAL, half_day INTEGER DEFAULT 0, reason TEXT, status TEXT DEFAULT 'pending', decided_by INTEGER);
CREATE TABLE IF NOT EXISTS leave_credits(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, days REAL, reason TEXT, credited_by INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS holidays(id INTEGER PRIMARY KEY, org_id INTEGER, day TEXT, name TEXT, UNIQUE(org_id, day));
CREATE TABLE IF NOT EXISTS payslips(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, month TEXT, data TEXT, locked INTEGER DEFAULT 0, on_hold INTEGER DEFAULT 0, UNIQUE(emp_id, month));
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, org_id INTEGER, user_id INTEGER, module TEXT DEFAULT 'core', action TEXT, detail TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY, org_id INTEGER, name TEXT, client_name TEXT DEFAULT '', status TEXT DEFAULT 'Running', target_date TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY, org_id INTEGER, project_id INTEGER, title TEXT, description TEXT DEFAULT '', assignee_id INTEGER, priority TEXT DEFAULT 'Medium', status TEXT DEFAULT 'Todo', due_date TEXT DEFAULT '', depends_on_id INTEGER, created_by INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS task_comments(id INTEGER PRIMARY KEY, org_id INTEGER, task_id INTEGER, user_id INTEGER, author_name TEXT, body TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS daily_work(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, project_id INTEGER, title TEXT, description TEXT DEFAULT '', hours REAL DEFAULT 0, work_date TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS reminders(id INTEGER PRIMARY KEY, org_id INTEGER, user_id INTEGER, title TEXT, due_at TEXT, status TEXT DEFAULT 'Pending', notes TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS candidates(id INTEGER PRIMARY KEY, org_id INTEGER, name TEXT, email TEXT, phone TEXT DEFAULT '', role_applied TEXT DEFAULT '', resume_url TEXT DEFAULT '', interview_at TEXT DEFAULT '', status TEXT DEFAULT 'Applied', notes TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS announcements(id INTEGER PRIMARY KEY, org_id INTEGER, title TEXT, body TEXT, author_name TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS chat_channels(id INTEGER PRIMARY KEY, org_id INTEGER, name TEXT, is_dm INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS chat_messages(id INTEGER PRIMARY KEY, org_id INTEGER, channel_id INTEGER, user_id INTEGER, sender_name TEXT, body TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS leads(id INTEGER PRIMARY KEY, org_id INTEGER, company TEXT, contact_name TEXT, email TEXT DEFAULT '', phone TEXT DEFAULT '', priority TEXT DEFAULT 'Medium', source TEXT DEFAULT '', budget REAL DEFAULT 0, stage TEXT DEFAULT 'New', owner_id INTEGER, notes TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS clients(id INTEGER PRIMARY KEY, org_id INTEGER, lead_id INTEGER, company TEXT, contact_name TEXT, email TEXT DEFAULT '', phone TEXT DEFAULT '', status TEXT DEFAULT 'Active', cadence TEXT DEFAULT 'Monthly', notes TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS crm_interactions(id INTEGER PRIMARY KEY, org_id INTEGER, entity_type TEXT, entity_id INTEGER, kind TEXT, summary TEXT, next_followup TEXT DEFAULT '', status TEXT DEFAULT 'Completed', user_name TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS support_tickets(id INTEGER PRIMARY KEY, org_id INTEGER, user_id INTEGER, author_name TEXT, subject TEXT, description TEXT, priority TEXT DEFAULT 'Medium', status TEXT DEFAULT 'Open', created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS locations(id INTEGER PRIMARY KEY, org_id INTEGER, name TEXT, lat REAL, lng REAL, radius_m INTEGER DEFAULT 250, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS onboarding(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER UNIQUE, stage TEXT DEFAULT 'Invite Sent', buddy_id INTEGER, health_submitted INTEGER DEFAULT 0, id_verified INTEGER DEFAULT 0, courses_done INTEGER DEFAULT 0, notes TEXT DEFAULT '', updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS goals(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, title TEXT, quarter TEXT DEFAULT 'Q1', progress INTEGER DEFAULT 0, self_rating INTEGER DEFAULT 0, manager_rating INTEGER DEFAULT 0, status TEXT DEFAULT 'Active', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS kudos(id INTEGER PRIMARY KEY, org_id INTEGER, from_emp_id INTEGER, from_name TEXT, to_emp_id INTEGER, to_name TEXT, badge TEXT DEFAULT 'Star', message TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS surveys(id INTEGER PRIMARY KEY, org_id INTEGER, question TEXT, active INTEGER DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS survey_responses(id INTEGER PRIMARY KEY, org_id INTEGER, survey_id INTEGER, emp_id INTEGER, score INTEGER, comment TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(survey_id, emp_id));
CREATE TABLE IF NOT EXISTS compliance_docs(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, doc_type TEXT, doc_number TEXT DEFAULT '', expiry_date TEXT, notes TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS cpd_logs(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, topic TEXT, hours REAL DEFAULT 1, completed_date TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS policies(id INTEGER PRIMARY KEY, org_id INTEGER, title TEXT, category TEXT DEFAULT 'HR', content TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS expenses(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, category TEXT, amount REAL, expense_date TEXT, note TEXT DEFAULT '', status TEXT DEFAULT 'pending', decided_by INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS loans(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, amount REAL, emi_months INTEGER DEFAULT 6, monthly_emi REAL, remaining REAL, status TEXT DEFAULT 'active', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS concerns(id INTEGER PRIMARY KEY, org_id INTEGER, reporter_emp_id INTEGER, anonymous INTEGER DEFAULT 1, category TEXT DEFAULT 'Workplace', details TEXT, status TEXT DEFAULT 'Open', resolution_note TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS api_keys(id INTEGER PRIMARY KEY, org_id INTEGER, name TEXT, key_prefix TEXT, key_hash TEXT UNIQUE, active INTEGER DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS shifts(id INTEGER PRIMARY KEY, org_id INTEGER, name TEXT, start_time TEXT, end_time TEXT, days TEXT DEFAULT 'Mon-Fri', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS roster(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, shift_id INTEGER, week_start TEXT, notes TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS courses(id INTEGER PRIMARY KEY, org_id INTEGER, title TEXT, category TEXT DEFAULT 'Onboarding', content TEXT, quiz_question TEXT DEFAULT '', quiz_answer TEXT DEFAULT '', pass_marks INTEGER DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS course_enrollments(id INTEGER PRIMARY KEY, org_id INTEGER, course_id INTEGER, emp_id INTEGER, status TEXT DEFAULT 'Assigned', score INTEGER DEFAULT 0, cert_serial TEXT DEFAULT '', completed_at TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(course_id, emp_id));
CREATE TABLE IF NOT EXISTS esign_docs(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, title TEXT, body TEXT, status TEXT DEFAULT 'Pending', signed_by_name TEXT DEFAULT '', signed_at TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS vault_items(id INTEGER PRIMARY KEY, org_id INTEGER, folder TEXT DEFAULT 'General', title TEXT, tags TEXT DEFAULT '', content TEXT, visibility TEXT DEFAULT 'all', created_by TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS task_templates(id INTEGER PRIMARY KEY, org_id INTEGER, name TEXT, tasks_json TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS fnf_settlements(id INTEGER PRIMARY KEY, org_id INTEGER, emp_id INTEGER, exit_date TEXT, worked_days INTEGER, unused_leave_days REAL, data TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
`);

// Safe migrations for existing production DBs
const migrations = [
  "ALTER TABLE orgs ADD COLUMN work_pattern TEXT DEFAULT '5-day'",
  "ALTER TABLE orgs ADD COLUMN shift_start TEXT DEFAULT '09:30'",
  "ALTER TABLE orgs ADD COLUMN shift_end TEXT DEFAULT '18:30'",
  "ALTER TABLE orgs ADD COLUMN payroll_mode TEXT DEFAULT 'leave'",
  "ALTER TABLE orgs ADD COLUMN pf_enabled INTEGER DEFAULT 1",
  "ALTER TABLE orgs ADD COLUMN esic_enabled INTEGER DEFAULT 0",
  `ALTER TABLE orgs ADD COLUMN leave_quotas TEXT DEFAULT '{"casual":12,"sick":10,"earned":15,"maternity":180,"paternity":15}'`,
  "ALTER TABLE users ADD COLUMN permissions TEXT DEFAULT '{}'",
  "ALTER TABLE employees ADD COLUMN salary_hold INTEGER DEFAULT 0",
  "ALTER TABLE attendance ADD COLUMN break_start TEXT",
  "ALTER TABLE attendance ADD COLUMN break_mins INTEGER DEFAULT 0",
  "ALTER TABLE attendance ADD COLUMN status TEXT DEFAULT 'present'",
  "ALTER TABLE attendance ADD COLUMN is_late INTEGER DEFAULT 0",
  "ALTER TABLE attendance ADD COLUMN selfie_in TEXT",
  "ALTER TABLE attendance ADD COLUMN selfie_out TEXT",
  "ALTER TABLE leaves ADD COLUMN half_day INTEGER DEFAULT 0",
  "ALTER TABLE payslips ADD COLUMN locked INTEGER DEFAULT 0",
  "ALTER TABLE payslips ADD COLUMN on_hold INTEGER DEFAULT 0",
  "ALTER TABLE audit ADD COLUMN module TEXT DEFAULT 'core'",
  "ALTER TABLE orgs ADD COLUMN country TEXT DEFAULT 'IN'",
  "ALTER TABLE orgs ADD COLUMN currency TEXT DEFAULT '₹'",
  "ALTER TABLE orgs ADD COLUMN industry TEXT DEFAULT 'Technology'",
  "ALTER TABLE attendance ADD COLUMN lat REAL",
  "ALTER TABLE attendance ADD COLUMN lng REAL",
  "ALTER TABLE attendance ADD COLUMN location_name TEXT",
  "ALTER TABLE attendance ADD COLUMN in_geofence INTEGER",
];
for (const sql of migrations) { try { db.exec(sql); } catch {} }

// ---------- helpers ----------
const hash = (p, salt = crypto.randomBytes(16).toString('hex')) => salt + ':' + crypto.scryptSync(p, salt, 32).toString('hex');
const verify = (p, h) => { const [s] = h.split(':'); const a = Buffer.from(hash(p, s)), b = Buffer.from(h); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const sign = (obj) => { const b = Buffer.from(JSON.stringify({ ...obj, exp: Date.now() + 12 * 3600e3 })).toString('base64url'); return b + '.' + crypto.createHmac('sha256', SECRET).update(b).digest('base64url'); };
const unsign = (t) => { try { const [b, s] = t.split('.'); const e = crypto.createHmac('sha256', SECRET).update(b).digest('base64url'); if (s.length !== e.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(e))) return null; const o = JSON.parse(Buffer.from(b, 'base64url')); return o.exp > Date.now() ? o : null; } catch { return null; } };
const q = (sql, ...a) => db.prepare(sql).all(...a);
const one = (sql, ...a) => db.prepare(sql).get(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);
const audit = (u, action, detail, mod = 'core') => run('INSERT INTO audit(org_id,user_id,module,action,detail) VALUES(?,?,?,?,?)', u.org, u.uid, mod, action, detail || '');
class HttpErr extends Error { constructor(c, m) { super(m); this.code = c; } }
const need = (c, m) => { if (!c) throw new HttpErr(400, m); };
const today = () => new Date().toISOString().slice(0, 10);
const validDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(new Date(d));
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5) + 1;
const COUNTRY_PRESETS = {
  IN: { currency: '₹', pf_enabled: 1, esic_enabled: 1, leave_quotas: { casual: 12, sick: 8, earned: 15, maternity: 180, paternity: 15 } },
  UK: { currency: '£', pf_enabled: 0, esic_enabled: 0, leave_quotas: { casual: 0, sick: 10, earned: 28, maternity: 180, paternity: 14 } },
  US: { currency: '$', pf_enabled: 0, esic_enabled: 0, leave_quotas: { casual: 0, sick: 5, earned: 15, maternity: 84, paternity: 14 } },
  UAE: { currency: 'AED ', pf_enabled: 0, esic_enabled: 0, leave_quotas: { casual: 0, sick: 15, earned: 30, maternity: 60, paternity: 5 } },
};
function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ---------- payroll (configurable PF/ESIC + Leave-Based or Attendance-Based) ----------
const PAYROLL_CFG = { basicPct: 0.40, hraPctOfBasic: 0.50, pfRate: 0.12, pfWageCap: 15000, esicRate: 0.0075, esicEmployerRate: 0.0325, esicCap: 21000, ptSlab: 200, ptThreshold: 15000 };
function computePayslip(emp, month, lopDays, workingDays, opts = {}) {
  const c = PAYROLL_CFG, monthlyCtc = emp.annual_ctc / 12;
  const pfOn = opts.pfEnabled !== false, esicOn = Boolean(opts.esicEnabled);
  const basic = monthlyCtc * c.basicPct, hra = basic * c.hraPctOfBasic;
  const employerPf = pfOn ? Math.min(basic, c.pfWageCap) * c.pfRate : 0;
  const special = Math.max(0, monthlyCtc - basic - hra - employerPf);
  const gross = basic + hra + special;
  const paidRatio = Math.max(0, (workingDays - lopDays) / workingDays);
  const g = gross * paidRatio, b = basic * paidRatio;
  const pf = pfOn ? Math.min(b, c.pfWageCap) * c.pfRate : 0;
  const esic = (esicOn && g <= c.esicCap) ? g * c.esicRate : 0;
  const pt = g > c.ptThreshold ? c.ptSlab : 0;
  const net = Math.max(0, g - pf - esic - pt);
  const r = (x) => Math.round(x * 100) / 100;
  return {
    month, mode: opts.mode || 'leave', workingDays, lopDays,
    earnings: { basic: r(b), hra: r(hra * paidRatio), special: r(special * paidRatio), gross: r(g) },
    deductions: { employeePF: r(pf), esic: r(esic), professionalTax: pt, total: r(pf + esic + pt) },
    employerPF: r(employerPf * paidRatio), net: r(net),
  };
}

// ---------- routes ----------
const ROLES = ['org_admin', 'hr', 'manager', 'employee'];
const isHR = (u) => ['org_admin', 'hr'].includes(u.role);
const routes = [];
const route = (m, p, auth, fn) => routes.push({ m, re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), auth, fn });

// --- Auth & Onboarding ---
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
    run('INSERT INTO chat_channels(org_id,name) VALUES(?,?)', org, 'general');
    run('COMMIT');
    return { token: sign({ uid: Number(uid), org: Number(org), role: 'org_admin', emp: Number(emp) }) };
  } catch (e) { run('ROLLBACK'); throw e; }
});

route('POST', '/api/login', false, ({ body }) => {
  const u = one('SELECT * FROM users WHERE email=?', String(body.email || '').toLowerCase());
  if (!u || !verify(String(body.password || ''), u.pass)) throw new HttpErr(401, 'invalid credentials');
  return { token: sign({ uid: u.id, org: u.org_id, role: u.role, emp: u.emp_id }), role: u.role };
});

route('POST', '/api/change-password', true, ({ u, body }) => {
  need(body.current_password && body.new_password && body.new_password.length >= 8, 'current and new password (8+ chars) required');
  const row = one('SELECT pass FROM users WHERE id=?', u.uid);
  need(row && verify(String(body.current_password), row.pass), 'current password incorrect');
  run('UPDATE users SET pass=? WHERE id=?', hash(body.new_password), u.uid);
  audit(u, 'auth.password_change', '', 'auth');
  return { ok: true };
});

route('GET', '/api/me', true, ({ u }) => {
  const org = one('SELECT * FROM orgs WHERE id=?', u.org);
  return { role: u.role, org, employee: one('SELECT * FROM employees WHERE id=? AND org_id=?', u.emp, u.org) };
});

// --- Dashboard ---
route('GET', '/api/dashboard', true, ({ u }) => {
  const o = u.org, t = today();
  return {
    totalEmployees: one("SELECT COUNT(*) c FROM employees WHERE org_id=? AND status='active'", o).c,
    presentToday: one('SELECT COUNT(*) c FROM attendance WHERE org_id=? AND day=?', o, t).c,
    lateToday: one('SELECT COUNT(*) c FROM attendance WHERE org_id=? AND day=? AND is_late=1', o, t).c,
    pendingLeaves: one("SELECT COUNT(*) c FROM leaves WHERE org_id=? AND status='pending'", o).c,
    openTasks: one("SELECT COUNT(*) c FROM tasks WHERE org_id=? AND status!='Done'", o).c,
    activeLeads: one("SELECT COUNT(*) c FROM leads WHERE org_id=? AND stage NOT IN ('Won','Lost')", o).c,
    monthlyCtc: Math.round(one("SELECT COALESCE(SUM(annual_ctc),0)/12 s FROM employees WHERE org_id=? AND status='active'", o).s),
    byDepartment: q("SELECT department, COUNT(*) count FROM employees WHERE org_id=? AND status='active' GROUP BY department", o),
    announcements: q('SELECT * FROM announcements WHERE org_id=? ORDER BY id DESC LIMIT 5', o),
    upcomingHolidays: q('SELECT * FROM holidays WHERE org_id=? AND day>=? ORDER BY day LIMIT 5', o, t),
  };
});

// --- Organization Settings & Holidays ---
route('GET', '/api/settings', true, ({ u }) => one('SELECT * FROM orgs WHERE id=?', u.org));
route('PUT', '/api/settings', true, ({ u, body }) => {
  need(isHR(u), 'forbidden');
  const o = one('SELECT * FROM orgs WHERE id=?', u.org);
  const m = { ...o, ...body };
  run('UPDATE orgs SET name=?,work_pattern=?,shift_start=?,shift_end=?,payroll_mode=?,pf_enabled=?,esic_enabled=?,country=?,currency=?,industry=?,leave_quotas=? WHERE id=?',
    m.name, m.work_pattern, m.shift_start, m.shift_end, m.payroll_mode, m.pf_enabled ? 1 : 0, m.esic_enabled ? 1 : 0,
    m.country || 'IN', m.currency || '₹', m.industry || 'Technology',
    typeof m.leave_quotas === 'string' ? m.leave_quotas : JSON.stringify(m.leave_quotas), u.org);
  audit(u, 'settings.update', `country=${m.country || 'IN'}, mode=${m.payroll_mode}, pf=${m.pf_enabled}`, 'admin');
  return { ok: true };
});
route('POST', '/api/settings/preset', true, ({ u, body }) => {
  need(isHR(u), 'forbidden');
  const p = COUNTRY_PRESETS[body.country]; need(p, 'country must be IN, UK, US, or UAE');
  run('UPDATE orgs SET country=?,currency=?,pf_enabled=?,esic_enabled=?,leave_quotas=?,industry=? WHERE id=?',
    body.country, p.currency, p.pf_enabled, p.esic_enabled, JSON.stringify(p.leave_quotas), body.industry || 'Technology', u.org);
  audit(u, 'settings.preset', `${body.country} / ${body.industry || 'Technology'}`, 'admin');
  return { ok: true, country: body.country, preset: p };
});
route('GET', '/api/holidays', true, ({ u }) => q('SELECT * FROM holidays WHERE org_id=? ORDER BY day', u.org));
route('POST', '/api/holidays', true, ({ u, body }) => {
  need(isHR(u), 'forbidden'); need(validDate(body.day) && body.name, 'valid day and name required');
  run('INSERT INTO holidays(org_id,day,name) VALUES(?,?,?) ON CONFLICT(org_id,day) DO UPDATE SET name=excluded.name', u.org, body.day, body.name);
  audit(u, 'holiday.save', `${body.day} ${body.name}`, 'admin');
  return { ok: true };
});
route('DELETE', '/api/holidays/:id', true, ({ u, params }) => {
  need(isHR(u), 'forbidden');
  run('DELETE FROM holidays WHERE id=? AND org_id=?', params.id, u.org);
  return { ok: true };
});

// --- Employees & Salary Increment ---
route('GET', '/api/employees', true, ({ u }) => {
  if (u.role === 'employee') return q('SELECT id,code,name,department,designation,status FROM employees WHERE org_id=? AND id=?', u.org, u.emp);
  return q('SELECT e.*, u.role FROM employees e LEFT JOIN users u ON u.emp_id=e.id WHERE e.org_id=? ORDER BY e.id', u.org);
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
    run('COMMIT'); audit(u, 'employee.create', `${code} ${body.name}`, 'hr');
    return { id: Number(id), code, tempPassword: pw };
  } catch (e) { run('ROLLBACK'); throw e; }
});
route('PUT', '/api/employees/:id', true, ({ u, params, body }) => {
  need(isHR(u), 'forbidden');
  const e = one('SELECT * FROM employees WHERE id=? AND org_id=?', params.id, u.org); if (!e) throw new HttpErr(404, 'not found');
  const m = { ...e, ...body };
  run('UPDATE employees SET name=?,department=?,designation=?,manager_id=?,annual_ctc=?,status=?,salary_hold=? WHERE id=? AND org_id=?',
    m.name, m.department, m.designation, m.manager_id, Number(m.annual_ctc), m.status, m.salary_hold ? 1 : 0, e.id, u.org);
  audit(u, 'employee.update', `${e.code} ctc=${m.annual_ctc}`, 'hr');
  return { ok: true };
});
route('POST', '/api/employees/:id/increment', true, ({ u, params, body }) => {
  need(isHR(u), 'forbidden');
  const e = one('SELECT * FROM employees WHERE id=? AND org_id=?', params.id, u.org); if (!e) throw new HttpErr(404, 'not found');
  const newCtc = Number(body.new_ctc); need(newCtc > 0 && isFinite(newCtc), 'valid new_ctc required');
  run('UPDATE employees SET annual_ctc=? WHERE id=? AND org_id=?', newCtc, e.id, u.org);
  audit(u, 'salary.increment', `${e.code}: ${e.annual_ctc} -> ${newCtc}`, 'payroll');
  return { ok: true, old_ctc: e.annual_ctc, new_ctc: newCtc };
});

// --- Attendance (Selfie verification, Shift late flag, Break tracking, CSV export) ---
route('POST', '/api/attendance/check-in', true, ({ u, body }) => {
  const t = today(); const ex = one('SELECT * FROM attendance WHERE emp_id=? AND day=?', u.emp, t);
  need(!ex, 'already checked in today');
  const org = one('SELECT shift_start FROM orgs WHERE id=?', u.org);
  const now = new Date();
  const hhmm = now.toTimeString().slice(0, 5);
  const isLate = org?.shift_start && hhmm > org.shift_start ? 1 : 0;
  const selfie = body.selfie && String(body.selfie).length < 250000 ? String(body.selfie) : null;
  let lat = body.lat != null ? Number(body.lat) : null, lng = body.lng != null ? Number(body.lng) : null;
  let locName = null, inGeo = null;
  if (lat != null && lng != null && isFinite(lat) && isFinite(lng)) {
    const locs = q('SELECT * FROM locations WHERE org_id=?', u.org);
    if (locs.length) {
      let best = null, bestD = Infinity;
      for (const l of locs) { const d = haversineM(lat, lng, l.lat, l.lng); if (d < bestD) { bestD = d; best = l; } }
      locName = best.name; inGeo = bestD <= best.radius_m ? 1 : 0;
    }
  }
  run('INSERT INTO attendance(org_id,emp_id,day,check_in,status,is_late,selfie_in,lat,lng,location_name,in_geofence) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
    u.org, u.emp, t, now.toISOString(), isLate ? 'late' : 'present', isLate, selfie, lat, lng, locName, inGeo);
  return { ok: true, is_late: Boolean(isLate), location_name: locName, in_geofence: inGeo === null ? null : Boolean(inGeo) };
});
route('POST', '/api/attendance/break-start', true, ({ u }) => {
  const ex = one('SELECT * FROM attendance WHERE emp_id=? AND day=?', u.emp, today());
  need(ex && !ex.check_out, 'must be checked in'); need(!ex.break_start, 'break already active');
  run('UPDATE attendance SET break_start=? WHERE id=?', new Date().toISOString(), ex.id);
  return { ok: true };
});
route('POST', '/api/attendance/break-end', true, ({ u }) => {
  const ex = one('SELECT * FROM attendance WHERE emp_id=? AND day=?', u.emp, today());
  need(ex && ex.break_start, 'no active break');
  const mins = Math.max(1, Math.round((Date.now() - new Date(ex.break_start).getTime()) / 60000));
  run('UPDATE attendance SET break_start=NULL, break_mins=? WHERE id=?', (ex.break_mins || 0) + mins, ex.id);
  return { ok: true, added_mins: mins, total_break_mins: (ex.break_mins || 0) + mins };
});
route('POST', '/api/attendance/check-out', true, ({ u, body }) => {
  const ex = one('SELECT * FROM attendance WHERE emp_id=? AND day=?', u.emp, today());
  need(ex, 'not checked in'); need(!ex.check_out, 'already checked out');
  let bmins = ex.break_mins || 0;
  if (ex.break_start) bmins += Math.max(1, Math.round((Date.now() - new Date(ex.break_start).getTime()) / 60000));
  const selfie = body.selfie && String(body.selfie).length < 250000 ? String(body.selfie) : null;
  run('UPDATE attendance SET check_out=?, break_start=NULL, break_mins=?, selfie_out=? WHERE id=?', new Date().toISOString(), bmins, selfie, ex.id);
  return { ok: true };
});
route('GET', '/api/attendance', true, ({ u }) => isHR(u)
  ? q('SELECT a.*, e.name, e.department FROM attendance a JOIN employees e ON e.id=a.emp_id WHERE a.org_id=? ORDER BY day DESC, a.id DESC LIMIT 300', u.org)
  : q('SELECT a.*, e.name, e.department FROM attendance a JOIN employees e ON e.id=a.emp_id WHERE a.org_id=? AND a.emp_id=? ORDER BY day DESC LIMIT 100', u.org, u.emp));

// --- Leaves (Half-day, Quotas/Balances, Comp-off Credits) ---
const LEAVE_TYPES = ['casual', 'sick', 'earned', 'maternity', 'paternity', 'unpaid'];
route('POST', '/api/leaves', true, ({ u, body }) => {
  need(LEAVE_TYPES.includes(body.type), 'invalid leave type');
  need(validDate(body.from_date) && validDate(body.to_date), 'invalid dates');
  let days = daysBetween(body.from_date, body.to_date); need(days >= 1, 'to_date before from_date');
  const half = body.half_day ? 1 : 0;
  if (half) { need(body.from_date === body.to_date, 'half day must be single date'); days = 0.5; }
  const overlap = one("SELECT 1 FROM leaves WHERE emp_id=? AND status!='rejected' AND from_date<=? AND to_date>=?", u.emp, body.to_date, body.from_date);
  need(!overlap, 'overlaps an existing leave request');
  const id = run('INSERT INTO leaves(org_id,emp_id,type,from_date,to_date,days,half_day,reason) VALUES(?,?,?,?,?,?,?,?)',
    u.org, u.emp, body.type, body.from_date, body.to_date, days, half, body.reason || '').lastInsertRowid;
  return { id: Number(id), days };
});
route('GET', '/api/leaves', true, ({ u }) => {
  const base = 'SELECT l.*, e.name FROM leaves l JOIN employees e ON e.id=l.emp_id WHERE l.org_id=?';
  if (isHR(u)) return q(base + ' ORDER BY l.id DESC', u.org);
  if (u.role === 'manager') return q(base + ' AND (e.manager_id=? OR l.emp_id=?) ORDER BY l.id DESC', u.org, u.emp, u.emp);
  return q(base + ' AND l.emp_id=? ORDER BY l.id DESC', u.org, u.emp);
});
route('GET', '/api/leaves/balance', true, ({ u }) => {
  const org = one('SELECT leave_quotas FROM orgs WHERE id=?', u.org);
  const quotas = JSON.parse(org?.leave_quotas || '{"casual":12,"sick":10,"earned":15,"maternity":180,"paternity":15}');
  const yr = today().slice(0, 4);
  const used = {};
  for (const r of q("SELECT type, SUM(days) d FROM leaves WHERE org_id=? AND emp_id=? AND status='approved' AND from_date LIKE ? GROUP BY type", u.org, u.emp, yr + '%')) used[r.type] = r.d;
  const compOff = one('SELECT COALESCE(SUM(days),0) d FROM leave_credits WHERE org_id=? AND emp_id=?', u.org, u.emp).d;
  const balances = {};
  for (const k of Object.keys(quotas)) balances[k] = { quota: quotas[k], used: used[k] || 0, remaining: Math.max(0, quotas[k] - (used[k] || 0)) };
  return { year: yr, balances, compOff, unpaidUsed: used.unpaid || 0 };
});
route('POST', '/api/leaves/credit', true, ({ u, body }) => {
  need(isHR(u), 'forbidden');
  const emp = one('SELECT id,code FROM employees WHERE id=? AND org_id=?', body.emp_id, u.org); need(emp, 'employee not found');
  const days = Number(body.days); need(days > 0 && isFinite(days), 'positive days required');
  run('INSERT INTO leave_credits(org_id,emp_id,days,reason,credited_by) VALUES(?,?,?,?,?)', u.org, emp.id, days, body.reason || 'Comp-off', u.uid);
  audit(u, 'leave.credit', `${emp.code} +${days}d`, 'leaves');
  return { ok: true };
});
route('POST', '/api/leaves/:id/decision', true, ({ u, params, body }) => {
  need(['approved', 'rejected'].includes(body.decision), 'decision must be approved/rejected');
  const l = one('SELECT l.*, e.manager_id FROM leaves l JOIN employees e ON e.id=l.emp_id WHERE l.id=? AND l.org_id=?', params.id, u.org);
  if (!l) throw new HttpErr(404, 'not found');
  need(isHR(u) || (u.role === 'manager' && l.manager_id === u.emp), 'forbidden');
  need(l.emp_id !== u.emp, 'cannot decide your own leave');
  need(l.status === 'pending', 'already decided');
  run('UPDATE leaves SET status=?, decided_by=? WHERE id=?', body.decision, u.uid, l.id);
  audit(u, 'leave.' + body.decision, String(l.id), 'leaves');
  return { ok: true };
});

// --- Dual-Mode Payroll (Leave-based or Attendance-based, Lock/Unlock, On-hold, ESIC/PF) ---
route('POST', '/api/payroll/run', true, ({ u, body }) => {
  need(isHR(u), 'forbidden'); need(/^\d{4}-\d{2}$/.test(body.month || ''), 'month must be YYYY-MM');
  const [y, m] = body.month.split('-').map(Number); need(m >= 1 && m <= 12, 'invalid month');
  const org = one('SELECT payroll_mode, pf_enabled, esic_enabled FROM orgs WHERE id=?', u.org);
  const mode = body.mode || org.payroll_mode || 'leave';
  const dim = new Date(y, m, 0).getDate(); const first = `${body.month}-01`, last = `${body.month}-${String(dim).padStart(2, '0')}`;
  const locked = one('SELECT 1 FROM payslips WHERE org_id=? AND month=? AND locked=1', u.org, body.month);
  need(!locked, 'payroll for this month is finalized/locked; unlock first to recalculate');
  let count = 0;
  for (const e of q("SELECT * FROM employees WHERE org_id=? AND status='active'", u.org)) {
    let lop = 0;
    if (mode === 'attendance') {
      const present = one('SELECT COUNT(*) c FROM attendance WHERE emp_id=? AND day>=? AND day<=?', e.id, first, last).c;
      const paidLeaves = one("SELECT COALESCE(SUM(days),0) d FROM leaves WHERE emp_id=? AND type!='unpaid' AND status='approved' AND from_date<=? AND to_date>=?", e.id, last, first).d;
      const hols = one('SELECT COUNT(*) c FROM holidays WHERE org_id=? AND day>=? AND day<=?', u.org, first, last).c;
      lop = Math.max(0, dim - Math.min(dim, present + paidLeaves + hols));
    } else {
      for (const l of q("SELECT * FROM leaves WHERE emp_id=? AND type='unpaid' AND status='approved' AND from_date<=? AND to_date>=?", e.id, last, first)) {
        if (l.half_day) { lop += 0.5; continue; }
        const s = l.from_date > first ? l.from_date : first, t = l.to_date < last ? l.to_date : last;
        lop += daysBetween(s, t);
      }
    }
    const data = JSON.stringify(computePayslip(e, body.month, Math.min(lop, dim), dim, {
      mode, pfEnabled: Boolean(org.pf_enabled), esicEnabled: Boolean(org.esic_enabled),
    }));
    run('INSERT INTO payslips(org_id,emp_id,month,data,on_hold) VALUES(?,?,?,?,?) ON CONFLICT(emp_id,month) DO UPDATE SET data=excluded.data, on_hold=excluded.on_hold',
      u.org, e.id, body.month, data, e.salary_hold ? 1 : 0);
    count++;
  }
  audit(u, 'payroll.run', `${body.month} (${mode})`, 'payroll');
  return { month: body.month, mode, processed: count };
});
route('POST', '/api/payroll/lock', true, ({ u, body }) => {
  need(isHR(u), 'forbidden'); need(/^\d{4}-\d{2}$/.test(body.month || ''), 'month required');
  const lock = body.locked !== false ? 1 : 0;
  run('UPDATE payslips SET locked=? WHERE org_id=? AND month=?', lock, u.org, body.month);
  audit(u, lock ? 'payroll.lock' : 'payroll.unlock', body.month, 'payroll');
  return { ok: true, locked: Boolean(lock) };
});
route('GET', '/api/payslips', true, ({ u }) => {
  const rows = isHR(u)
    ? q('SELECT p.*, e.name, e.code, e.department, e.designation FROM payslips p JOIN employees e ON e.id=p.emp_id WHERE p.org_id=? ORDER BY month DESC, p.id', u.org)
    : q('SELECT p.*, e.name, e.code, e.department, e.designation FROM payslips p JOIN employees e ON e.id=p.emp_id WHERE p.org_id=? AND p.emp_id=? ORDER BY month DESC', u.org, u.emp);
  return rows.map((r) => ({ ...r, data: JSON.parse(r.data) }));
});

// --- Projects, Tasks, Dependencies, Comments, Daily Work & Reminders ---
route('GET', '/api/projects', true, ({ u }) => q('SELECT * FROM projects WHERE org_id=? ORDER BY id DESC', u.org));
route('POST', '/api/projects', true, ({ u, body }) => {
  need(body.name, 'project name required');
  const id = run('INSERT INTO projects(org_id,name,client_name,status,target_date) VALUES(?,?,?,?,?)',
    u.org, body.name, body.client_name || '', body.status || 'Running', body.target_date || '').lastInsertRowid;
  audit(u, 'project.create', body.name, 'tasks');
  return { id: Number(id) };
});
route('PUT', '/api/projects/:id', true, ({ u, params, body }) => {
  const p = one('SELECT * FROM projects WHERE id=? AND org_id=?', params.id, u.org); if (!p) throw new HttpErr(404, 'not found');
  const m = { ...p, ...body };
  run('UPDATE projects SET name=?,client_name=?,status=?,target_date=? WHERE id=? AND org_id=?', m.name, m.client_name, m.status, m.target_date, p.id, u.org);
  return { ok: true };
});

route('GET', '/api/tasks', true, ({ u }) => q(`
  SELECT t.*, p.name project_name, e.name assignee_name, d.title depends_on_title, d.status depends_on_status
  FROM tasks t
  LEFT JOIN projects p ON p.id=t.project_id
  LEFT JOIN employees e ON e.id=t.assignee_id
  LEFT JOIN tasks d ON d.id=t.depends_on_id
  WHERE t.org_id=? ORDER BY t.id DESC`, u.org));
route('POST', '/api/tasks', true, ({ u, body }) => {
  need(body.title, 'task title required');
  const id = run('INSERT INTO tasks(org_id,project_id,title,description,assignee_id,priority,status,due_date,depends_on_id,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)',
    u.org, body.project_id || null, body.title, body.description || '', body.assignee_id || u.emp, body.priority || 'Medium', 'Todo', body.due_date || '', body.depends_on_id || null, u.uid).lastInsertRowid;
  audit(u, 'task.create', body.title, 'tasks');
  return { id: Number(id) };
});
route('PUT', '/api/tasks/:id', true, ({ u, params, body }) => {
  const t = one('SELECT * FROM tasks WHERE id=? AND org_id=?', params.id, u.org); if (!t) throw new HttpErr(404, 'not found');
  if (body.status && body.status !== 'Todo' && t.depends_on_id) {
    const dep = one('SELECT status, title FROM tasks WHERE id=? AND org_id=?', t.depends_on_id, u.org);
    need(!dep || dep.status === 'Done', `blocked by upstream task: ${dep?.title}`);
  }
  const m = { ...t, ...body };
  run('UPDATE tasks SET title=?,description=?,assignee_id=?,priority=?,status=?,due_date=?,depends_on_id=? WHERE id=? AND org_id=?',
    m.title, m.description, m.assignee_id, m.priority, m.status, m.due_date, m.depends_on_id, t.id, u.org);
  audit(u, 'task.update', `${t.title} -> ${m.status}`, 'tasks');
  return { ok: true };
});
route('GET', '/api/tasks/:id/comments', true, ({ u, params }) => q('SELECT * FROM task_comments WHERE org_id=? AND task_id=? ORDER BY id', u.org, params.id));
route('POST', '/api/tasks/:id/comments', true, ({ u, params, body }) => {
  need(body.body, 'comment required');
  const t = one('SELECT 1 FROM tasks WHERE id=? AND org_id=?', params.id, u.org); if (!t) throw new HttpErr(404, 'not found');
  const emp = one('SELECT name FROM employees WHERE id=?', u.emp);
  const id = run('INSERT INTO task_comments(org_id,task_id,user_id,author_name,body) VALUES(?,?,?,?,?)', u.org, params.id, u.uid, emp?.name || 'User', body.body).lastInsertRowid;
  return { id: Number(id) };
});

route('GET', '/api/daily-work', true, ({ u }) => isHR(u) || u.role === 'manager'
  ? q('SELECT w.*, e.name emp_name, p.name project_name FROM daily_work w JOIN employees e ON e.id=w.emp_id LEFT JOIN projects p ON p.id=w.project_id WHERE w.org_id=? ORDER BY work_date DESC, w.id DESC LIMIT 200', u.org)
  : q('SELECT w.*, e.name emp_name, p.name project_name FROM daily_work w JOIN employees e ON e.id=w.emp_id LEFT JOIN projects p ON p.id=w.project_id WHERE w.org_id=? AND w.emp_id=? ORDER BY work_date DESC, w.id DESC LIMIT 100', u.org, u.emp));
route('POST', '/api/daily-work', true, ({ u, body }) => {
  need(body.title && Number(body.hours) > 0, 'title and positive hours required');
  const id = run('INSERT INTO daily_work(org_id,emp_id,project_id,title,description,hours,work_date) VALUES(?,?,?,?,?,?,?)',
    u.org, u.emp, body.project_id || null, body.title, body.description || '', Number(body.hours), body.work_date || today()).lastInsertRowid;
  return { id: Number(id) };
});

route('GET', '/api/reminders', true, ({ u }) => q('SELECT * FROM reminders WHERE org_id=? AND user_id=? ORDER BY due_at', u.org, u.uid));
route('POST', '/api/reminders', true, ({ u, body }) => {
  need(body.title && body.due_at, 'title and due_at required');
  const id = run('INSERT INTO reminders(org_id,user_id,title,due_at,notes) VALUES(?,?,?,?,?)', u.org, u.uid, body.title, body.due_at, body.notes || '').lastInsertRowid;
  return { id: Number(id) };
});
route('PUT', '/api/reminders/:id', true, ({ u, params, body }) => {
  run('UPDATE reminders SET status=? WHERE id=? AND org_id=? AND user_id=?', body.status || 'Completed', params.id, u.org, u.uid);
  return { ok: true };
});

// --- Recruitment & Public Career Page ---
route('GET', '/api/candidates', true, ({ u }) => { need(isHR(u) || u.role === 'manager', 'forbidden'); return q('SELECT * FROM candidates WHERE org_id=? ORDER BY id DESC', u.org); });
route('POST', '/api/candidates', true, ({ u, body }) => {
  need(isHR(u), 'forbidden'); need(body.name && body.email, 'name and email required');
  const id = run('INSERT INTO candidates(org_id,name,email,phone,role_applied,resume_url,interview_at,status,notes) VALUES(?,?,?,?,?,?,?,?,?)',
    u.org, body.name, body.email, body.phone || '', body.role_applied || '', body.resume_url || '', body.interview_at || '', body.status || 'Applied', body.notes || '').lastInsertRowid;
  audit(u, 'candidate.create', body.name, 'recruitment');
  return { id: Number(id) };
});
route('PUT', '/api/candidates/:id', true, ({ u, params, body }) => {
  need(isHR(u), 'forbidden');
  const c = one('SELECT * FROM candidates WHERE id=? AND org_id=?', params.id, u.org); if (!c) throw new HttpErr(404, 'not found');
  const m = { ...c, ...body };
  run('UPDATE candidates SET status=?,interview_at=?,notes=? WHERE id=? AND org_id=?', m.status, m.interview_at, m.notes, c.id, u.org);
  audit(u, 'candidate.update', `${c.name} -> ${m.status}`, 'recruitment');
  return { ok: true };
});
// Public career application endpoint
route('GET', '/api/public/org/:orgId', false, ({ params }) => {
  const o = one('SELECT id, name FROM orgs WHERE id=?', params.orgId); if (!o) throw new HttpErr(404, 'organization not found');
  return o;
});
route('POST', '/api/public/apply/:orgId', false, ({ params, body }) => {
  const o = one('SELECT id FROM orgs WHERE id=?', params.orgId); if (!o) throw new HttpErr(404, 'organization not found');
  need(body.name && body.email && /^\S+@\S+\.\S+$/.test(body.email), 'valid name and email required');
  const id = run('INSERT INTO candidates(org_id,name,email,phone,role_applied,resume_url,notes) VALUES(?,?,?,?,?,?,?)',
    o.id, body.name, body.email, body.phone || '', body.role_applied || '', body.resume_url || '', body.notes || 'Applied via career page').lastInsertRowid;
  return { id: Number(id), ok: true };
});

// --- Announcements & Team Chat ---
route('GET', '/api/announcements', true, ({ u }) => q('SELECT * FROM announcements WHERE org_id=? ORDER BY id DESC LIMIT 50', u.org));
route('POST', '/api/announcements', true, ({ u, body }) => {
  need(isHR(u), 'forbidden'); need(body.title && body.body, 'title and body required');
  const emp = one('SELECT name FROM employees WHERE id=?', u.emp);
  const id = run('INSERT INTO announcements(org_id,title,body,author_name) VALUES(?,?,?,?)', u.org, body.title, body.body, emp?.name || 'Admin').lastInsertRowid;
  audit(u, 'announcement.post', body.title, 'chat');
  return { id: Number(id) };
});
route('GET', '/api/chat/channels', true, ({ u }) => {
  let ch = q('SELECT * FROM chat_channels WHERE org_id=? ORDER BY id', u.org);
  if (!ch.length) { run('INSERT INTO chat_channels(org_id,name) VALUES(?,?)', u.org, 'general'); ch = q('SELECT * FROM chat_channels WHERE org_id=? ORDER BY id', u.org); }
  return ch;
});
route('POST', '/api/chat/channels', true, ({ u, body }) => {
  need(body.name, 'channel name required');
  const id = run('INSERT INTO chat_channels(org_id,name,is_dm) VALUES(?,?,?)', u.org, body.name.trim(), body.is_dm ? 1 : 0).lastInsertRowid;
  return { id: Number(id) };
});
route('GET', '/api/chat/channels/:id/messages', true, ({ u, params }) => {
  const ch = one('SELECT 1 FROM chat_channels WHERE id=? AND org_id=?', params.id, u.org); if (!ch) throw new HttpErr(404, 'channel not found');
  return q('SELECT * FROM chat_messages WHERE org_id=? AND channel_id=? ORDER BY id DESC LIMIT 100', u.org, params.id).reverse();
});
route('POST', '/api/chat/channels/:id/messages', true, ({ u, params, body }) => {
  const ch = one('SELECT 1 FROM chat_channels WHERE id=? AND org_id=?', params.id, u.org); if (!ch) throw new HttpErr(404, 'channel not found');
  need(body.body && body.body.trim(), 'message required');
  const emp = one('SELECT name FROM employees WHERE id=?', u.emp);
  const id = run('INSERT INTO chat_messages(org_id,channel_id,user_id,sender_name,body) VALUES(?,?,?,?,?)',
    u.org, params.id, u.uid, emp?.name || 'User', body.body.trim()).lastInsertRowid;
  return { id: Number(id) };
});

// --- CRM (Leads, 1-Click Convert to Client, Clients, Interactions, Bulk CSV Import) ---
route('GET', '/api/crm/summary', true, ({ u }) => {
  const o = u.org;
  const total = one('SELECT COUNT(*) c FROM leads WHERE org_id=?', o).c;
  const won = one("SELECT COUNT(*) c FROM leads WHERE org_id=? AND stage='Won'", o).c;
  const active = one("SELECT COUNT(*) c FROM leads WHERE org_id=? AND stage NOT IN ('Won','Lost')", o).c;
  const pipeline = one("SELECT COALESCE(SUM(budget),0) s FROM leads WHERE org_id=? AND stage NOT IN ('Won','Lost')", o).s;
  const clients = one('SELECT COUNT(*) c FROM clients WHERE org_id=?', o).c;
  return { totalLeads: total, activeLeads: active, wonLeads: won, winRate: total ? Math.round((won / total) * 100) : 0, pipelineValue: pipeline, totalClients: clients };
});
route('GET', '/api/leads', true, ({ u }) => q('SELECT * FROM leads WHERE org_id=? ORDER BY id DESC', u.org));
route('POST', '/api/leads', true, ({ u, body }) => {
  need(body.company && body.contact_name, 'company and contact_name required');
  const id = run('INSERT INTO leads(org_id,company,contact_name,email,phone,priority,source,budget,stage,owner_id,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
    u.org, body.company, body.contact_name, body.email || '', body.phone || '', body.priority || 'Medium', body.source || '', Number(body.budget || 0), body.stage || 'New', u.emp, body.notes || '').lastInsertRowid;
  audit(u, 'lead.create', body.company, 'crm');
  return { id: Number(id) };
});
route('POST', '/api/leads/import', true, ({ u, body }) => {
  need(Array.isArray(body.rows) && body.rows.length > 0, 'rows array required');
  let added = 0;
  for (const r of body.rows.slice(0, 500)) {
    if (!r.company || !r.contact_name) continue;
    run('INSERT INTO leads(org_id,company,contact_name,email,phone,priority,source,budget,stage,owner_id,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      u.org, r.company, r.contact_name, r.email || '', r.phone || '', r.priority || 'Medium', r.source || 'CSV', Number(r.budget || 0), 'New', u.emp, r.notes || '');
    added++;
  }
  audit(u, 'lead.import', `${added} leads`, 'crm');
  return { imported: added };
});
route('PUT', '/api/leads/:id', true, ({ u, params, body }) => {
  const l = one('SELECT * FROM leads WHERE id=? AND org_id=?', params.id, u.org); if (!l) throw new HttpErr(404, 'not found');
  const m = { ...l, ...body };
  run('UPDATE leads SET company=?,contact_name=?,email=?,phone=?,priority=?,source=?,budget=?,stage=?,notes=? WHERE id=? AND org_id=?',
    m.company, m.contact_name, m.email, m.phone, m.priority, m.source, Number(m.budget || 0), m.stage, m.notes, l.id, u.org);
  return { ok: true };
});
route('POST', '/api/leads/:id/convert', true, ({ u, params }) => {
  const l = one('SELECT * FROM leads WHERE id=? AND org_id=?', params.id, u.org); if (!l) throw new HttpErr(404, 'not found');
  run('BEGIN');
  try {
    run("UPDATE leads SET stage='Won' WHERE id=? AND org_id=?", l.id, u.org);
    const cid = run('INSERT INTO clients(org_id,lead_id,company,contact_name,email,phone,status,cadence,notes) VALUES(?,?,?,?,?,?,?,?,?)',
      u.org, l.id, l.company, l.contact_name, l.email, l.phone, 'Active', 'Monthly', l.notes).lastInsertRowid;
    run('COMMIT');
    audit(u, 'lead.convert', `${l.company} -> Client #${cid}`, 'crm');
    return { client_id: Number(cid) };
  } catch (e) { run('ROLLBACK'); throw e; }
});
route('GET', '/api/clients', true, ({ u }) => q('SELECT * FROM clients WHERE org_id=? ORDER BY id DESC', u.org));
route('PUT', '/api/clients/:id', true, ({ u, params, body }) => {
  const c = one('SELECT * FROM clients WHERE id=? AND org_id=?', params.id, u.org); if (!c) throw new HttpErr(404, 'not found');
  const m = { ...c, ...body };
  run('UPDATE clients SET status=?,cadence=?,notes=? WHERE id=? AND org_id=?', m.status, m.cadence, m.notes, c.id, u.org);
  return { ok: true };
});
route('GET', '/api/crm/interactions/:type/:id', true, ({ u, params }) => q('SELECT * FROM crm_interactions WHERE org_id=? AND entity_type=? AND entity_id=? ORDER BY id DESC', u.org, params.type, params.id));
route('POST', '/api/crm/interactions', true, ({ u, body }) => {
  need(['lead', 'client'].includes(body.entity_type) && body.entity_id && body.summary, 'entity_type, entity_id, summary required');
  const emp = one('SELECT name FROM employees WHERE id=?', u.emp);
  const id = run('INSERT INTO crm_interactions(org_id,entity_type,entity_id,kind,summary,next_followup,status,user_name) VALUES(?,?,?,?,?,?,?,?)',
    u.org, body.entity_type, body.entity_id, body.kind || 'Call', body.summary, body.next_followup || '', body.status || 'Completed', emp?.name || 'User').lastInsertRowid;
  return { id: Number(id) };
});

// --- Support Tickets & Audit Trail ---
route('GET', '/api/tickets', true, ({ u }) => isHR(u)
  ? q('SELECT * FROM support_tickets WHERE org_id=? ORDER BY id DESC', u.org)
  : q('SELECT * FROM support_tickets WHERE org_id=? AND user_id=? ORDER BY id DESC', u.org, u.uid));
route('POST', '/api/tickets', true, ({ u, body }) => {
  need(body.subject && body.description, 'subject and description required');
  const emp = one('SELECT name FROM employees WHERE id=?', u.emp);
  const id = run('INSERT INTO support_tickets(org_id,user_id,author_name,subject,description,priority) VALUES(?,?,?,?,?,?)',
    u.org, u.uid, emp?.name || 'User', body.subject, body.description, body.priority || 'Medium').lastInsertRowid;
  return { id: Number(id) };
});
route('PUT', '/api/tickets/:id', true, ({ u, params, body }) => {
  need(isHR(u), 'forbidden');
  run('UPDATE support_tickets SET status=? WHERE id=? AND org_id=?', body.status || 'Resolved', params.id, u.org);
  return { ok: true };
});
route('GET', '/api/audit', true, ({ u }) => {
  need(isHR(u), 'forbidden');
  return q('SELECT * FROM audit WHERE org_id=? ORDER BY id DESC LIMIT 200', u.org);
});

// --- Geofence Office / Site Locations ---
route('GET', '/api/locations', true, ({ u }) => q('SELECT * FROM locations WHERE org_id=? ORDER BY id DESC', u.org));
route('POST', '/api/locations', true, ({ u, body }) => {
  need(isHR(u), 'forbidden');
  const lat = Number(body.lat), lng = Number(body.lng), rad = Number(body.radius_m || 250);
  need(body.name && isFinite(lat) && isFinite(lng) && rad > 0, 'name, lat, lng, radius_m required');
  const id = run('INSERT INTO locations(org_id,name,lat,lng,radius_m) VALUES(?,?,?,?,?)', u.org, body.name, lat, lng, rad).lastInsertRowid;
  audit(u, 'location.create', `${body.name} (${rad}m)`, 'attendance');
  return { id: Number(id) };
});
route('DELETE', '/api/locations/:id', true, ({ u, params }) => {
  need(isHR(u), 'forbidden');
  run('DELETE FROM locations WHERE id=? AND org_id=?', params.id, u.org);
  return { ok: true };
});

// --- 1-Click Hire Candidate -> Employee + Onboarding Card ---
route('POST', '/api/candidates/:id/hire', true, ({ u, params, body }) => {
  need(isHR(u), 'forbidden');
  const c = one('SELECT * FROM candidates WHERE id=? AND org_id=?', params.id, u.org); if (!c) throw new HttpErr(404, 'candidate not found');
  need(!one('SELECT 1 FROM users WHERE email=?', c.email.toLowerCase()), 'candidate email already an employee');
  const code = 'EMP' + String(one('SELECT COUNT(*) c FROM employees WHERE org_id=?', u.org).c + 1).padStart(3, '0');
  const pw = crypto.randomBytes(5).toString('hex');
  run('BEGIN');
  try {
    const eid = run('INSERT INTO employees(org_id,code,name,email,department,designation,doj,annual_ctc) VALUES(?,?,?,?,?,?,?,?)',
      u.org, code, c.name, c.email.toLowerCase(), body.department || 'General', c.role_applied || 'Associate', today(), Number(body.annual_ctc || 0)).lastInsertRowid;
    run('INSERT INTO users(org_id,email,pass,role,emp_id) VALUES(?,?,?,?,?)', u.org, c.email.toLowerCase(), hash(pw), 'employee', eid);
    run("UPDATE candidates SET status='Hired' WHERE id=? AND org_id=?", c.id, u.org);
    run('INSERT INTO onboarding(org_id,emp_id,stage,buddy_id) VALUES(?,?,?,?)', u.org, eid, 'Invite Sent', body.buddy_id || null);
    run('COMMIT');
    audit(u, 'candidate.hire', `${c.name} -> ${code}`, 'recruitment');
    return { employee_id: Number(eid), code, tempPassword: pw };
  } catch (e) { run('ROLLBACK'); throw e; }
});

// --- New Starters Onboarding Pipeline ---
route('GET', '/api/onboarding', true, ({ u }) => {
  const base = `SELECT o.*, e.name emp_name, e.code emp_code, e.doj, b.name buddy_name
    FROM onboarding o JOIN employees e ON e.id=o.emp_id LEFT JOIN employees b ON b.id=o.buddy_id WHERE o.org_id=?`;
  return isHR(u) || u.role === 'manager' ? q(base + ' ORDER BY o.id DESC', u.org) : q(base + ' AND o.emp_id=?', u.org, u.emp);
});
route('POST', '/api/onboarding', true, ({ u, body }) => {
  need(isHR(u), 'forbidden');
  const e = one('SELECT id FROM employees WHERE id=? AND org_id=?', body.emp_id, u.org); need(e, 'employee not found');
  run('INSERT INTO onboarding(org_id,emp_id,stage,buddy_id,notes) VALUES(?,?,?,?,?) ON CONFLICT(emp_id) DO UPDATE SET stage=excluded.stage, buddy_id=excluded.buddy_id, notes=excluded.notes',
    u.org, e.id, body.stage || 'Invite Sent', body.buddy_id || null, body.notes || '');
  return { ok: true };
});
route('PUT', '/api/onboarding/:id', true, ({ u, params, body }) => {
  const o = one('SELECT * FROM onboarding WHERE id=? AND org_id=?', params.id, u.org); if (!o) throw new HttpErr(404, 'not found');
  need(isHR(u) || o.emp_id === u.emp, 'forbidden');
  const m = { ...o, ...body };
  run('UPDATE onboarding SET stage=?,buddy_id=?,health_submitted=?,id_verified=?,courses_done=?,notes=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND org_id=?',
    m.stage, m.buddy_id || null, m.health_submitted ? 1 : 0, m.id_verified ? 1 : 0, m.courses_done ? 1 : 0, m.notes || '', o.id, u.org);
  return { ok: true };
});

// --- Performance, Goals & OKRs ---
route('GET', '/api/goals', true, ({ u }) => {
  const base = 'SELECT g.*, e.name emp_name FROM goals g JOIN employees e ON e.id=g.emp_id WHERE g.org_id=?';
  return isHR(u) || u.role === 'manager' ? q(base + ' ORDER BY g.id DESC', u.org) : q(base + ' AND g.emp_id=? ORDER BY g.id DESC', u.org, u.emp);
});
route('POST', '/api/goals', true, ({ u, body }) => {
  need(body.title, 'goal title required');
  const empId = isHR(u) || u.role === 'manager' ? (body.emp_id || u.emp) : u.emp;
  const id = run('INSERT INTO goals(org_id,emp_id,title,quarter,progress,status) VALUES(?,?,?,?,?,?)',
    u.org, empId, body.title, body.quarter || 'Q1', Number(body.progress || 0), 'Active').lastInsertRowid;
  return { id: Number(id) };
});
route('PUT', '/api/goals/:id', true, ({ u, params, body }) => {
  const g = one('SELECT * FROM goals WHERE id=? AND org_id=?', params.id, u.org); if (!g) throw new HttpErr(404, 'not found');
  need(isHR(u) || u.role === 'manager' || g.emp_id === u.emp, 'forbidden');
  const m = { ...g, ...body };
  const mgrRating = isHR(u) || u.role === 'manager' ? Number(m.manager_rating || 0) : g.manager_rating;
  run('UPDATE goals SET progress=?,self_rating=?,manager_rating=?,status=? WHERE id=? AND org_id=?',
    Math.max(0, Math.min(100, Number(m.progress || 0))), Number(m.self_rating || 0), mgrRating, m.status || 'Active', g.id, u.org);
  return { ok: true };
});

// --- Engagement: Peer Recognition (Kudos) & Pulse Surveys ---
route('GET', '/api/kudos', true, ({ u }) => q('SELECT * FROM kudos WHERE org_id=? ORDER BY id DESC LIMIT 50', u.org));
route('POST', '/api/kudos', true, ({ u, body }) => {
  need(body.to_emp_id && body.message, 'recipient and message required');
  const fromE = one('SELECT name FROM employees WHERE id=? AND org_id=?', u.emp, u.org);
  const toE = one('SELECT id, name FROM employees WHERE id=? AND org_id=?', body.to_emp_id, u.org); need(toE, 'recipient not found');
  const id = run('INSERT INTO kudos(org_id,from_emp_id,from_name,to_emp_id,to_name,badge,message) VALUES(?,?,?,?,?,?,?)',
    u.org, u.emp, fromE?.name || 'Colleague', toE.id, toE.name, body.badge || 'Star', body.message).lastInsertRowid;
  return { id: Number(id) };
});
route('GET', '/api/surveys', true, ({ u }) => q(`
  SELECT s.*, COUNT(r.id) responses, ROUND(AVG(r.score),1) avg_score,
    MAX(CASE WHEN r.emp_id=? THEN r.score END) my_score
  FROM surveys s LEFT JOIN survey_responses r ON r.survey_id=s.id WHERE s.org_id=? GROUP BY s.id ORDER BY s.id DESC`, u.emp, u.org));
route('POST', '/api/surveys', true, ({ u, body }) => {
  need(isHR(u), 'forbidden'); need(body.question, 'question required');
  const id = run('INSERT INTO surveys(org_id,question) VALUES(?,?)', u.org, body.question).lastInsertRowid;
  return { id: Number(id) };
});
route('POST', '/api/surveys/:id/respond', true, ({ u, params, body }) => {
  const s = one('SELECT 1 FROM surveys WHERE id=? AND org_id=?', params.id, u.org); if (!s) throw new HttpErr(404, 'not found');
  const score = Number(body.score); need(score >= 1 && score <= 5, 'score must be 1 to 5');
  run('INSERT INTO survey_responses(org_id,survey_id,emp_id,score,comment) VALUES(?,?,?,?,?) ON CONFLICT(survey_id,emp_id) DO UPDATE SET score=excluded.score, comment=excluded.comment',
    u.org, params.id, u.emp, score, body.comment || '');
  return { ok: true };
});

// --- Workforce Analytics: Bradford Factor & Explainable Attrition Risk ---
route('GET', '/api/analytics/workforce', true, ({ u }) => {
  need(isHR(u) || u.role === 'manager', 'forbidden');
  const emps = q("SELECT id,code,name,department,designation,annual_ctc FROM employees WHERE org_id=? AND status='active'", u.org);
  return emps.map((e) => {
    const abs = q("SELECT days FROM leaves WHERE org_id=? AND emp_id=? AND status='approved' AND type IN ('sick','casual','unpaid')", u.org, e.id);
    const spells = abs.length, totalDays = abs.reduce((a, b) => a + b.days, 0);
    const bradford = Math.round(spells * spells * totalDays);
    const lates = one('SELECT COUNT(*) c FROM attendance WHERE org_id=? AND emp_id=? AND is_late=1', u.org, e.id).c;
    const avgPulse = one('SELECT AVG(score) a FROM survey_responses WHERE org_id=? AND emp_id=?', u.org, e.id).a;
    const reasons = []; let score = 0;
    if (bradford >= 200) { score += 45; reasons.push(`High Bradford Factor (${bradford})`); } else if (bradford >= 50) { score += 20; reasons.push(`Elevated absence pattern (BF ${bradford})`); }
    if (lates >= 3) { score += 25; reasons.push(`${lates} late check-ins`); }
    if (avgPulse != null && avgPulse <= 2.5) { score += 30; reasons.push(`Low pulse survey score (${avgPulse.toFixed(1)}/5)`); }
    if (!reasons.length) reasons.push('Healthy attendance & engagement');
    const risk = score >= 50 ? 'High' : score >= 25 ? 'Medium' : 'Low';
    return { ...e, spells, absentDays: totalDays, bradford, lateCount: lates, attritionRisk: risk, riskScore: score, reasons };
  });
});

// --- Compliance Register (Expiry Alerts), CPD Hours & Policy Library ---
route('GET', '/api/compliance', true, ({ u }) => {
  const base = 'SELECT c.*, e.name emp_name, e.code emp_code FROM compliance_docs c JOIN employees e ON e.id=c.emp_id WHERE c.org_id=?';
  const rows = isHR(u) ? q(base + ' ORDER BY c.expiry_date', u.org) : q(base + ' AND c.emp_id=? ORDER BY c.expiry_date', u.org, u.emp);
  const now = Date.now();
  return rows.map((r) => {
    const daysLeft = r.expiry_date ? Math.ceil((new Date(r.expiry_date).getTime() - now) / 864e5) : null;
    const alert = daysLeft === null ? 'OK' : daysLeft < 0 ? 'Expired' : daysLeft <= 30 ? 'Expiring Soon' : 'Valid';
    return { ...r, daysLeft, alert };
  });
});
route('POST', '/api/compliance', true, ({ u, body }) => {
  need(body.doc_type && validDate(body.expiry_date), 'doc_type and valid expiry_date required');
  const empId = isHR(u) ? (body.emp_id || u.emp) : u.emp;
  const id = run('INSERT INTO compliance_docs(org_id,emp_id,doc_type,doc_number,expiry_date,notes) VALUES(?,?,?,?,?,?)',
    u.org, empId, body.doc_type, body.doc_number || '', body.expiry_date, body.notes || '').lastInsertRowid;
  audit(u, 'compliance.add', `${body.doc_type} exp ${body.expiry_date}`, 'compliance');
  return { id: Number(id) };
});
route('GET', '/api/cpd', true, ({ u }) => isHR(u)
  ? q('SELECT c.*, e.name emp_name FROM cpd_logs c JOIN employees e ON e.id=c.emp_id WHERE c.org_id=? ORDER BY completed_date DESC', u.org)
  : q('SELECT c.*, e.name emp_name FROM cpd_logs c JOIN employees e ON e.id=c.emp_id WHERE c.org_id=? AND c.emp_id=? ORDER BY completed_date DESC', u.org, u.emp));
route('POST', '/api/cpd', true, ({ u, body }) => {
  need(body.topic && Number(body.hours) > 0, 'topic and positive hours required');
  const id = run('INSERT INTO cpd_logs(org_id,emp_id,topic,hours,completed_date) VALUES(?,?,?,?,?)',
    u.org, u.emp, body.topic, Number(body.hours), body.completed_date || today()).lastInsertRowid;
  return { id: Number(id) };
});
route('GET', '/api/policies', true, ({ u }) => q('SELECT * FROM policies WHERE org_id=? ORDER BY id DESC', u.org));
route('POST', '/api/policies', true, ({ u, body }) => {
  need(isHR(u), 'forbidden'); need(body.title && body.content, 'title and content required');
  const id = run('INSERT INTO policies(org_id,title,category,content) VALUES(?,?,?,?)', u.org, body.title, body.category || 'HR', body.content).lastInsertRowid;
  return { id: Number(id) };
});

// --- Expenses / Reimbursements & Salary Advances / Loans ---
route('GET', '/api/expenses', true, ({ u }) => {
  const base = 'SELECT x.*, e.name emp_name FROM expenses x JOIN employees e ON e.id=x.emp_id WHERE x.org_id=?';
  return isHR(u) || u.role === 'manager' ? q(base + ' ORDER BY x.id DESC', u.org) : q(base + ' AND x.emp_id=? ORDER BY x.id DESC', u.org, u.emp);
});
route('POST', '/api/expenses', true, ({ u, body }) => {
  need(body.category && Number(body.amount) > 0, 'category and positive amount required');
  const id = run('INSERT INTO expenses(org_id,emp_id,category,amount,expense_date,note) VALUES(?,?,?,?,?,?)',
    u.org, u.emp, body.category, Number(body.amount), body.expense_date || today(), body.note || '').lastInsertRowid;
  return { id: Number(id) };
});
route('POST', '/api/expenses/:id/decision', true, ({ u, params, body }) => {
  need(isHR(u) || u.role === 'manager', 'forbidden'); need(['approved', 'rejected'].includes(body.decision), 'approved/rejected required');
  const x = one('SELECT * FROM expenses WHERE id=? AND org_id=?', params.id, u.org); if (!x) throw new HttpErr(404, 'not found');
  need(x.emp_id !== u.emp, 'cannot approve your own expense');
  run('UPDATE expenses SET status=?, decided_by=? WHERE id=?', body.decision, u.uid, x.id);
  audit(u, 'expense.' + body.decision, `#${x.id} ${x.amount}`, 'payroll');
  return { ok: true };
});
route('GET', '/api/loans', true, ({ u }) => isHR(u)
  ? q('SELECT l.*, e.name emp_name FROM loans l JOIN employees e ON e.id=l.emp_id WHERE l.org_id=? ORDER BY l.id DESC', u.org)
  : q('SELECT l.*, e.name emp_name FROM loans l JOIN employees e ON e.id=l.emp_id WHERE l.org_id=? AND l.emp_id=? ORDER BY l.id DESC', u.org, u.emp));
route('POST', '/api/loans', true, ({ u, body }) => {
  need(isHR(u), 'forbidden');
  const emp = one('SELECT id,code FROM employees WHERE id=? AND org_id=?', body.emp_id, u.org); need(emp, 'employee not found');
  const amt = Number(body.amount), mos = Math.max(1, Number(body.emi_months || 6)); need(amt > 0, 'positive amount required');
  const emi = Math.round((amt / mos) * 100) / 100;
  const id = run('INSERT INTO loans(org_id,emp_id,amount,emi_months,monthly_emi,remaining) VALUES(?,?,?,?,?,?)', u.org, emp.id, amt, mos, emi, amt).lastInsertRowid;
  audit(u, 'loan.create', `${emp.code} ${amt} (${mos}m)`, 'payroll');
  return { id: Number(id), monthly_emi: emi };
});

// --- Confidential Workplace Concerns ---
route('GET', '/api/concerns', true, ({ u }) => {
  if (isHR(u)) return q('SELECT id,category,details,anonymous,status,resolution_note,created_at, CASE WHEN anonymous=1 THEN NULL ELSE reporter_emp_id END reporter_emp_id FROM concerns WHERE org_id=? ORDER BY id DESC', u.org);
  return q('SELECT id,category,details,anonymous,status,resolution_note,created_at FROM concerns WHERE org_id=? AND reporter_emp_id=? ORDER BY id DESC', u.org, u.emp);
});
route('POST', '/api/concerns', true, ({ u, body }) => {
  need(body.details && body.details.trim(), 'details required');
  const id = run('INSERT INTO concerns(org_id,reporter_emp_id,anonymous,category,details) VALUES(?,?,?,?,?)',
    u.org, u.emp, body.anonymous !== false ? 1 : 0, body.category || 'Workplace', body.details.trim()).lastInsertRowid;
  return { id: Number(id) };
});
route('PUT', '/api/concerns/:id', true, ({ u, params, body }) => {
  need(isHR(u), 'forbidden');
  run('UPDATE concerns SET status=?, resolution_note=? WHERE id=? AND org_id=?', body.status || 'Investigating', body.resolution_note || '', params.id, u.org);
  return { ok: true };
});

// --- Tenant-Scoped Read-Only External HRMS API Keys ---
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
route('GET', '/api/api-keys', true, ({ u }) => { need(u.role === 'org_admin', 'org_admin only'); return q('SELECT id,name,key_prefix,active,created_at FROM api_keys WHERE org_id=? ORDER BY id DESC', u.org); });
route('POST', '/api/api-keys', true, ({ u, body }) => {
  need(u.role === 'org_admin', 'org_admin only'); need(body.name, 'key name required');
  const rawKey = 'hrms_ro_' + crypto.randomBytes(20).toString('hex');
  const id = run('INSERT INTO api_keys(org_id,name,key_prefix,key_hash) VALUES(?,?,?,?)', u.org, body.name, rawKey.slice(0, 14), sha256(rawKey)).lastInsertRowid;
  audit(u, 'apikey.create', body.name, 'admin');
  return { id: Number(id), apiKey: rawKey, note: 'Copy now; it will not be shown again.' };
});
route('DELETE', '/api/api-keys/:id', true, ({ u, params }) => {
  need(u.role === 'org_admin', 'org_admin only');
  run('UPDATE api_keys SET active=0 WHERE id=? AND org_id=?', params.id, u.org);
  return { ok: true };
});
route('GET', '/api/v1/directory', false, ({ req }) => {
  const key = req.headers['x-api-key']; need(key, 'X-API-Key header required');
  const row = one('SELECT org_id FROM api_keys WHERE key_hash=? AND active=1', sha256(String(key)));
  if (!row) throw new HttpErr(401, 'invalid or revoked API key');
  return { org_id: row.org_id, employees: q("SELECT code,name,email,department,designation,doj,status FROM employees WHERE org_id=? AND status='active'", row.org_id) };
});

// --- Shifts & Roster ---
route('GET', '/api/shifts', true, ({ u }) => q('SELECT * FROM shifts WHERE org_id=? ORDER BY id DESC', u.org));
route('POST', '/api/shifts', true, ({ u, body }) => {
  need(isHR(u), 'forbidden'); need(body.name && body.start_time && body.end_time, 'name, start_time, end_time required');
  const id = run('INSERT INTO shifts(org_id,name,start_time,end_time,days) VALUES(?,?,?,?,?)', u.org, body.name, body.start_time, body.end_time, body.days || 'Mon-Fri').lastInsertRowid;
  audit(u, 'shift.create', body.name, 'attendance');
  return { id: Number(id) };
});
route('GET', '/api/roster', true, ({ u }) => q(`
  SELECT r.*, e.name emp_name, e.code emp_code, s.name shift_name, s.start_time, s.end_time
  FROM roster r JOIN employees e ON e.id=r.emp_id JOIN shifts s ON s.id=r.shift_id
  WHERE r.org_id=? ORDER BY r.week_start DESC, r.id DESC`, u.org));
route('POST', '/api/roster', true, ({ u, body }) => {
  need(isHR(u) || u.role === 'manager', 'forbidden');
  need(body.emp_id && body.shift_id && validDate(body.week_start), 'emp_id, shift_id, valid week_start required');
  const id = run('INSERT INTO roster(org_id,emp_id,shift_id,week_start,notes) VALUES(?,?,?,?,?)', u.org, body.emp_id, body.shift_id, body.week_start, body.notes || '').lastInsertRowid;
  return { id: Number(id) };
});

// --- Learning / LMS (Courses, Auto-Scored Quiz & Verifiable Certificates) ---
route('GET', '/api/courses', true, ({ u }) => {
  const cs = q('SELECT * FROM courses WHERE org_id=? ORDER BY id DESC', u.org);
  const my = q('SELECT * FROM course_enrollments WHERE org_id=? AND emp_id=?', u.org, u.emp);
  const byC = Object.fromEntries(my.map((e) => [e.course_id, e]));
  return cs.map((c) => ({ ...c, my_enrollment: byC[c.id] || null }));
});
route('POST', '/api/courses', true, ({ u, body }) => {
  need(isHR(u), 'forbidden'); need(body.title && body.content, 'title and content required');
  const id = run('INSERT INTO courses(org_id,title,category,content,quiz_question,quiz_answer) VALUES(?,?,?,?,?,?)',
    u.org, body.title, body.category || 'Onboarding', body.content, body.quiz_question || '', body.quiz_answer || '').lastInsertRowid;
  audit(u, 'course.create', body.title, 'lms');
  return { id: Number(id) };
});
route('POST', '/api/courses/:id/complete', true, ({ u, params, body }) => {
  const c = one('SELECT * FROM courses WHERE id=? AND org_id=?', params.id, u.org); if (!c) throw new HttpErr(404, 'course not found');
  let passed = true;
  if (c.quiz_answer && c.quiz_answer.trim()) {
    passed = String(body.answer || '').trim().toLowerCase() === c.quiz_answer.trim().toLowerCase();
  }
  need(passed, 'quiz answer incorrect — please review course material and retry');
  const serial = 'KH-' + crypto.randomBytes(4).toString('hex').toUpperCase();
  run(`INSERT INTO course_enrollments(org_id,course_id,emp_id,status,score,cert_serial,completed_at) VALUES(?,?,?,'Completed',100,?,CURRENT_TIMESTAMP)
    ON CONFLICT(course_id,emp_id) DO UPDATE SET status='Completed', score=100, cert_serial=excluded.cert_serial, completed_at=CURRENT_TIMESTAMP`,
    u.org, c.id, u.emp, serial);
  audit(u, 'course.complete', `${c.title} (${serial})`, 'lms');
  return { ok: true, cert_serial: serial };
});
route('GET', '/api/courses/enrollments', true, ({ u }) => isHR(u)
  ? q('SELECT ce.*, c.title course_title, e.name emp_name FROM course_enrollments ce JOIN courses c ON c.id=ce.course_id JOIN employees e ON e.id=ce.emp_id WHERE ce.org_id=? ORDER BY ce.id DESC', u.org)
  : q('SELECT ce.*, c.title course_title, e.name emp_name FROM course_enrollments ce JOIN courses c ON c.id=ce.course_id JOIN employees e ON e.id=ce.emp_id WHERE ce.org_id=? AND ce.emp_id=? ORDER BY ce.id DESC', u.org, u.emp));

// --- E-Sign (Document Templates & Digital Signing with Audit Trail) ---
route('GET', '/api/esign', true, ({ u }) => {
  const base = 'SELECT d.*, e.name emp_name, e.code emp_code FROM esign_docs d JOIN employees e ON e.id=d.emp_id WHERE d.org_id=?';
  return isHR(u) ? q(base + ' ORDER BY d.id DESC', u.org) : q(base + ' AND d.emp_id=? ORDER BY d.id DESC', u.org, u.emp);
});
route('POST', '/api/esign', true, ({ u, body }) => {
  need(isHR(u), 'forbidden'); need(body.emp_id && body.title && body.body, 'emp_id, title, body required');
  const emp = one('SELECT id FROM employees WHERE id=? AND org_id=?', body.emp_id, u.org); need(emp, 'employee not found');
  const id = run('INSERT INTO esign_docs(org_id,emp_id,title,body) VALUES(?,?,?,?)', u.org, emp.id, body.title, body.body).lastInsertRowid;
  audit(u, 'esign.send', body.title, 'esign');
  return { id: Number(id) };
});
route('POST', '/api/esign/:id/sign', true, ({ u, params, body }) => {
  const d = one('SELECT * FROM esign_docs WHERE id=? AND org_id=?', params.id, u.org); if (!d) throw new HttpErr(404, 'not found');
  need(d.emp_id === u.emp, 'only the assigned recipient can sign');
  need(d.status === 'Pending', 'already signed');
  need(body.signature_name && body.signature_name.trim().length >= 2, 'typed signature name required');
  run("UPDATE esign_docs SET status='Signed', signed_by_name=?, signed_at=CURRENT_TIMESTAMP WHERE id=?", body.signature_name.trim(), d.id);
  audit(u, 'esign.signed', `${d.title} by ${body.signature_name.trim()}`, 'esign');
  return { ok: true };
});

// --- Secure Document Vault ---
route('GET', '/api/vault', true, ({ u }) => isHR(u)
  ? q('SELECT * FROM vault_items WHERE org_id=? ORDER BY id DESC', u.org)
  : q("SELECT * FROM vault_items WHERE org_id=? AND visibility='all' ORDER BY id DESC", u.org));
route('POST', '/api/vault', true, ({ u, body }) => {
  need(isHR(u), 'forbidden'); need(body.title && body.content, 'title and content required');
  const emp = one('SELECT name FROM employees WHERE id=?', u.emp);
  const id = run('INSERT INTO vault_items(org_id,folder,title,tags,content,visibility,created_by) VALUES(?,?,?,?,?,?,?)',
    u.org, body.folder || 'General', body.title, body.tags || '', body.content, body.visibility === 'hr' ? 'hr' : 'all', emp?.name || 'Admin').lastInsertRowid;
  audit(u, 'vault.add', `${body.folder || 'General'}/${body.title}`, 'vault');
  return { id: Number(id) };
});
route('DELETE', '/api/vault/:id', true, ({ u, params }) => {
  need(isHR(u), 'forbidden');
  run('DELETE FROM vault_items WHERE id=? AND org_id=?', params.id, u.org);
  return { ok: true };
});

// --- Task Templates (1-Click Apply) ---
route('GET', '/api/task-templates', true, ({ u }) => q('SELECT * FROM task_templates WHERE org_id=? ORDER BY id DESC', u.org).map((t) => ({ ...t, tasks: JSON.parse(t.tasks_json || '[]') })));
route('POST', '/api/task-templates', true, ({ u, body }) => {
  need(isHR(u) || u.role === 'manager', 'forbidden');
  need(body.name && Array.isArray(body.tasks) && body.tasks.length > 0, 'name and non-empty tasks array required');
  const id = run('INSERT INTO task_templates(org_id,name,tasks_json) VALUES(?,?,?)', u.org, body.name, JSON.stringify(body.tasks)).lastInsertRowid;
  return { id: Number(id) };
});
route('POST', '/api/task-templates/:id/apply', true, ({ u, params, body }) => {
  const tpl = one('SELECT * FROM task_templates WHERE id=? AND org_id=?', params.id, u.org); if (!tpl) throw new HttpErr(404, 'template not found');
  const items = JSON.parse(tpl.tasks_json || '[]');
  let created = 0;
  for (const title of items) {
    run('INSERT INTO tasks(org_id,project_id,title,assignee_id,priority,status,created_by) VALUES(?,?,?,?,?,?,?)',
      u.org, body.project_id || null, String(title), body.assignee_id || u.emp, 'Medium', 'Todo', u.uid);
    created++;
  }
  return { created };
});

// --- Full & Final (FnF) Settlement & Leave Encashment ---
route('GET', '/api/payroll/fnf', true, ({ u }) => {
  need(isHR(u), 'forbidden');
  return q('SELECT f.*, e.name emp_name, e.code emp_code FROM fnf_settlements f JOIN employees e ON e.id=f.emp_id WHERE f.org_id=? ORDER BY f.id DESC', u.org)
    .map((r) => ({ ...r, data: JSON.parse(r.data) }));
});
route('POST', '/api/payroll/fnf', true, ({ u, body }) => {
  need(isHR(u), 'forbidden');
  const emp = one('SELECT * FROM employees WHERE id=? AND org_id=?', body.emp_id, u.org); need(emp, 'employee not found');
  need(validDate(body.exit_date), 'valid exit_date required');
  const workedDays = Math.max(0, Math.min(31, Number(body.worked_days || 0)));
  const unusedLeaves = Math.max(0, Number(body.unused_leave_days || 0));
  const dailyRate = (emp.annual_ctc / 12) / 30;
  const proratedPay = Math.round(dailyRate * workedDays * 100) / 100;
  const leaveEncashment = Math.round(dailyRate * unusedLeaves * 100) / 100;
  const loanRecovery = Math.round(one("SELECT COALESCE(SUM(remaining),0) r FROM loans WHERE org_id=? AND emp_id=? AND status='active'", u.org, emp.id).r * 100) / 100;
  const netFnf = Math.round((proratedPay + leaveEncashment - loanRecovery) * 100) / 100;
  const data = { proratedPay, leaveEncashment, loanRecovery, netFnf, annual_ctc: emp.annual_ctc };
  const id = run('INSERT INTO fnf_settlements(org_id,emp_id,exit_date,worked_days,unused_leave_days,data) VALUES(?,?,?,?,?,?)',
    u.org, emp.id, body.exit_date, workedDays, unusedLeaves, JSON.stringify(data)).lastInsertRowid;
  if (body.mark_inactive) run("UPDATE employees SET status='exited' WHERE id=? AND org_id=?", emp.id, u.org);
  audit(u, 'payroll.fnf', `${emp.code} net=${netFnf}`, 'payroll');
  return { id: Number(id), data };
});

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
      let raw = ''; for await (const c of req) { raw += c; if (raw.length > 2e6) throw new HttpErr(413, 'too large'); }
      let body = {}; if (raw) { try { body = JSON.parse(raw); } catch { throw new HttpErr(400, 'invalid JSON'); } }
      return send(200, await r.r.fn({ req, u, body, params: r.m.groups || {} }));
    }
    const cleanPath = url.pathname === '/' || url.pathname.startsWith('/careers/') ? 'index.html' : url.pathname.replace(/^\/+/, '');
    const file = path.join(__dirname, 'public', cleanPath);
    if (!file.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
  } catch (e) { if (!(e instanceof HttpErr)) console.error(e); send(e.code || 500, { error: e instanceof HttpErr ? e.message : 'server error' }); }
});
if (require.main === module) server.listen(PORT, () => console.log(`HRMS running on http://localhost:${PORT}`));
module.exports = { server, computePayslip };
