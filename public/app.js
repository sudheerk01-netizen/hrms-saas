const $ = (s) => document.querySelector(s);
let T = localStorage.t || null, ME = null, TAB = 'dashboard', ACTIVE_CH = null;
if (localStorage.theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
function toggleTheme() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  document.documentElement.setAttribute('data-theme', dark ? 'light' : 'dark');
  localStorage.theme = dark ? 'light' : 'dark';
  render();
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HR = () => ME && ['org_admin', 'hr'].includes(ME.role);
const MGR = () => ME && ['org_admin', 'hr', 'manager'].includes(ME.role);
const LOGO_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4v16"/><path d="M19 4l-9 8 9 8"/><circle cx="19" cy="12" r="2.2" fill="#fbbf24" stroke="none"/></svg>`;
const ICONS = {
  dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  attendance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>',
  leaves: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  employees: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  onboarding: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M20 8v6M23 11h-6"/></svg>',
  recruitment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>',
  performance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  compliance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  lms: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>',
  esign: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  analytics: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>',
  tasks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  daily: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/></svg>',
  payroll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>',
  crm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  support: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/></svg>',
};

async function api(m, p, b) {
  const headers = { 'Content-Type': 'application/json' };
  if (T) headers.Authorization = 'Bearer ' + T;
  const r = await fetch('/api' + p, { method: m, headers, body: b ? JSON.stringify(b) : undefined });
  const j = await r.json();
  if (r.status === 401 && T) logout();
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
function logout() { localStorage.removeItem('t'); T = null; ME = null; render(); }
function msg(text, ok) {
  const el = $('#msg'); if (!el) return;
  el.className = 'msg show ' + (ok ? 'ok' : 'err');
  el.textContent = text;
}
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { msg(e.message, false); } };
function openModal(html) { $('#modal-body').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); }
const tbl = (cols, rows) => rows.length
  ? `<div style="overflow-x:auto"><table><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`
  : '<p style="color:var(--muted);font-size:13px">No records yet.</p>';
const badge = (txt, cls = '') => `<span class="badge ${cls}">${esc(txt)}</span>`;

// Public Career Page (/careers/:orgId)
async function careerView(orgId) {
  try {
    const org = await api('GET', '/public/org/' + orgId);
    $('#app').innerHTML = `<div class="auth-pane" style="min-height:100vh"><div class="auth-card"><div class="pill" style="margin-bottom:12px"><span class="dot"></span>Konnect HRM Careers</div>
      <h2>Careers at ${esc(org.name)}</h2><div id="msg" class="msg"></div>
      <input id="cn" placeholder="Full name"><input id="ce" placeholder="Email"><input id="cp" placeholder="Phone">
      <input id="cr" placeholder="Role applying for"><input id="cu" placeholder="Resume / LinkedIn URL">
      <textarea id="cno" placeholder="Short note"></textarea><br><br>
      <button class="p" style="width:100%" onclick="guard(submitApplication)(${org.id})">Submit Application</button></div></div>`;
  } catch (e) { $('#app').innerHTML = `<div class="card auth"><h3>${esc(e.message)}</h3></div>`; }
}
async function submitApplication(orgId) {
  await api('POST', '/public/apply/' + orgId, { name: cn.value, email: ce.value, phone: cp.value, role_applied: cr.value, resume_url: cu.value, notes: cno.value });
  msg('Application submitted! Our HR team will reach out.', true);
}

// Auth views
async function authForm(kind) {
  const f = Object.fromEntries([...document.querySelectorAll('.auth input')].map((i) => [i.name, i.value]));
  const r = await api('POST', '/' + kind, f);
  T = r.token; localStorage.t = T; render();
}
function authView(signup) {
  $('#app').innerHTML = `<div class="auth-split">
    <div class="auth-hero">
      <div style="display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px">
        <div class="logo-mark" style="width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#6366f1,#f59e0b);display:flex;align-items:center;justify-content:center">${LOGO_SVG}</div>
        Konnect HRM
      </div>
      <div>
        <div class="pill" style="background:rgba(255,255,255,.14);color:#fde68a"><span class="dot"></span>All-in-One People & Operations Cloud</div>
        <h1>One connected workspace for people, payroll & delivery.</h1>
        <p>Unify face & geofenced attendance, dual-mode payroll, 6-stage onboarding, OKRs, team chat, projects, and CRM in a single multi-tenant platform.</p>
        <div class="auth-chips"><span>Face + GPS Attendance</span><span>Dual-Mode Payroll</span><span>OKRs & Kudos</span><span>Bradford Analytics</span><span>CRM Pipeline</span><span>Multi-Country</span></div>
      </div>
      <div style="font-size:12px;color:#a5b4fc">© ${new Date().getFullYear()} Konnect HRM · Built for growing teams</div>
    </div>
    <div class="auth-pane">
      <div class="auth-card auth">
        <h2>${signup ? 'Create your Konnect HRM workspace' : 'Welcome back to Konnect HRM'}</h2>
        <p style="color:var(--muted);font-size:13px;margin:0 0 18px">${signup ? 'Set up your organization in seconds.' : 'Sign in to access your team workspace.'}</p>
        <div id="msg" class="msg"></div>
        ${signup ? '<input name="company" placeholder="Company name"><input name="name" placeholder="Your full name">' : ''}
        <input name="email" placeholder="Work email"><input name="password" type="password" placeholder="Password (8+ chars)">
        <button class="p" style="width:100%;padding:11px" onclick="guard(authForm)('${signup ? 'signup' : 'login'}')">${signup ? 'Create Workspace' : 'Sign In'}</button>
        <p style="font-size:13px;text-align:center;margin-top:16px;color:var(--muted)">
          <a href="#" style="color:var(--accent);font-weight:600;text-decoration:none" onclick="authView(${!signup});return false">${signup ? 'Already have an account? Sign in' : 'New company? Create a workspace'}</a>
        </p>
      </div>
    </div>
  </div>`;
}

// Camera Selfie Capture helper
async function captureSelfie(action) {
  if (!navigator.mediaDevices?.getUserMedia) return submitPunch(action, null);
  openModal(`<h3>Face Verification (${action})</h3><video id="cam" autoplay playsinline style="width:100%;border-radius:8px;background:#000"></video>
    <div class="row" style="margin-top:10px"><button class="p" id="snapBtn">Capture & ${action}</button><button class="s" id="skipBtn">Skip Camera</button><button class="s" onclick="closeModal()">Cancel</button></div>`);
  let stream = null;
  const stop = () => { if (stream) stream.getTracks().forEach((t) => t.stop()); closeModal(); };
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } }); $('#cam').srcObject = stream; }
  catch { $('#cam').insertAdjacentHTML('afterend', '<p style="color:var(--muted);font-size:12px">Camera unavailable — click Skip Camera to proceed.</p>'); }
  $('#skipBtn').onclick = () => { stop(); guard(submitPunch)(action, null); };
  $('#snapBtn').onclick = () => {
    let data = null;
    if (stream) {
      const v = $('#cam'), c = document.createElement('canvas'); c.width = 160; c.height = 120;
      c.getContext('2d').drawImage(v, 0, 0, 160, 120); data = c.toDataURL('image/jpeg', 0.6);
    }
    stop(); guard(submitPunch)(action, data);
  };
}
function getCoords() {
  return new Promise((res) => {
    if (!navigator.geolocation) return res({});
    navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res({}), { timeout: 4000 });
  });
}
async function submitPunch(action, selfie) {
  const geo = action === 'check-in' ? await getCoords() : {};
  const r = await api('POST', '/attendance/' + action, { selfie, ...geo });
  await render();
  const geoTxt = r.in_geofence === true ? ` · Inside ${r.location_name}` : r.in_geofence === false ? ` · Outside ${r.location_name}` : '';
  msg(action === 'check-in' ? ((r.is_late ? 'Checked in (Late)' : 'Checked in on time') + geoTxt) : 'Checked out successfully', true);
}

// Navigation structure (Overview + People & HR + Work & Finance)
const NAV = [
  { grp: 'Overview', items: [['dashboard', 'Dashboard'], ['attendance', 'Attendance & Shifts'], ['leaves', 'Leaves'], ['chat', 'Chat & Notices']] },
  { grp: 'People & HR', items: [['employees', 'Employees', () => HR()], ['onboarding', 'Onboarding'], ['recruitment', 'Recruitment', () => MGR()], ['performance', 'Goals & Kudos'], ['lms', 'Learning (LMS)'], ['esign', 'E-Sign & Vault'], ['compliance', 'Compliance & CPD'], ['analytics', 'Workforce Analytics', () => MGR()]] },
  { grp: 'Work & Finance', items: [['tasks', 'Projects & Tasks'], ['daily', 'Daily Work'], ['payroll', 'Payroll & FnF'], ['crm', 'CRM (Leads & Clients)'], ['settings', 'Admin & API'], ['support', 'Support & Concerns']] },
];

async function render() {
  const m = location.pathname.match(/^\/careers\/(\d+)/);
  if (m) return careerView(m[1]);
  if (!T) return authView(false);
  try { ME = await api('GET', '/me'); } catch { return authView(false); }
  const navHtml = NAV.map((g) => {
    const btns = g.items.filter((i) => !i[2] || i[2]()).map(([id, lbl]) => `<button class="nav-btn ${TAB === id ? 'on' : ''}" onclick="TAB='${id}';render()">${ICONS[id] || ''}<span>${lbl}</span></button>`).join('');
    return btns ? `<div class="grp">${g.grp}</div>${btns}` : '';
  }).join('');
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  $('#app').innerHTML = `<div class="shell">
    <aside id="side">
      <div class="brand"><div class="logo-mark">${LOGO_SVG}</div><div>Konnect HRM<small>${esc(ME.org.name)} · ${esc(ME.org.plan)}</small></div></div>
      ${navHtml}
      <div class="foot"><div class="user-meta"><b>${esc(ME.employee?.name)}</b><span>${esc(ME.role)}</span></div><button onclick="logout()">Sign out</button></div>
    </aside>
    <div class="main">
      <div class="topbar">
        <div class="row" style="margin:0"><button class="mob-btn" onclick="$('#side').classList.toggle('open')">☰</button><h1>${esc(TAB)}</h1></div>
        <div class="topbar-right">
          <span class="pill"><span class="dot"></span>Shift ${esc(ME.org.shift_start)}–${esc(ME.org.shift_end)}</span>
          <button class="theme-btn" onclick="toggleTheme()">${isDark ? '☀ Light' : '☾ Dark'}</button>
        </div>
      </div>
      <div class="content"><div id="msg" class="msg"></div><div id="view"></div></div>
    </div>
  </div>`;
  try { await views[TAB](); } catch (e) { msg(e.message, false); }
}

function downloadCsv(filename, rows) {
  const csv = rows.map((r) => r.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = filename; a.click();
}

function showPayslipModal(p) {
  const d = p.data;
  openModal(`<h3>Salary Slip — ${esc(p.month)}</h3>
    <p><b>${esc(ME.org.name)}</b><br>${esc(p.name)} (${esc(p.code)}) · ${esc(p.department || '-')} · ${esc(p.designation || '-')}<br>
    Mode: ${esc(d.mode || 'leave')} | Working Days: ${d.workingDays} | LOP Days: ${d.lopDays} ${p.locked ? '· LOCKED' : ''} ${p.on_hold ? '· ON HOLD' : ''}</p>
    ${tbl(['Component', 'Amount (₹)'], [
      ['Basic Salary', d.earnings.basic], ['HRA', d.earnings.hra], ['Special Allowance', d.earnings.special], ['<b>Gross Earnings</b>', `<b>${d.earnings.gross}</b>`],
      ['Employee PF', '-' + d.deductions.employeePF], ['ESIC', '-' + (d.deductions.esic || 0)], ['Professional Tax', '-' + d.deductions.professionalTax],
      ['<b>Net Payable</b>', `<b>₹${d.net}</b>`], ['Employer PF (info)', d.employerPF]
    ])}
    <div class="row no-print" style="margin-top:12px"><button class="p" onclick="window.print()">Print / Save PDF</button><button class="s" onclick="closeModal()">Close</button></div>`);
}

// ---------- Views ----------
const views = {
  async dashboard() {
    const d = await api('GET', '/dashboard');
    const cur = ME.org.currency || '₹';
    const maxDept = Math.max(1, ...d.byDepartment.map((x) => x.count));
    const deptBars = d.byDepartment.length
      ? d.byDepartment.map((x) => `<div class="bar-row"><div class="bar-hdr"><span>${esc(x.department || 'Unassigned')}</span><span>${x.count}</span></div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((x.count / maxDept) * 100)}%"></div></div></div>`).join('')
      : '<p style="color:var(--muted);font-size:13px">No departments yet.</p>';
    $('#view').innerHTML = `<div class="grid">
      ${[['Active Employees', d.totalEmployees], ['Present Today', d.presentToday], ['Late Today', d.lateToday], ['Pending Leaves', d.pendingLeaves], ['Open Tasks', d.openTasks], ['Active Leads', d.activeLeads], [`Monthly CTC (${cur.trim()})`, cur + d.monthlyCtc]]
        .map(([k, v]) => `<div class="stat-card"><div class="lbl">${k}</div><div class="val">${esc(v)}</div></div>`).join('')}
    </div>
    <div class="cols">
      <div class="card"><h3>Company Announcements</h3>${d.announcements.length ? d.announcements.map((a) => `<div style="margin-bottom:10px;border-bottom:1px solid var(--border);padding-bottom:8px"><b>${esc(a.title)}</b> <small style="color:var(--muted)">by ${esc(a.author_name)}</small><div style="font-size:13px">${esc(a.body)}</div></div>`).join('') : '<p style="color:var(--muted);font-size:13px">No announcements yet.</p>'}</div>
      <div class="card"><h3>Department Headcount</h3>${deptBars}
        <h3 style="margin-top:16px">Upcoming Holidays</h3>${tbl(['Date', 'Holiday'], d.upcomingHolidays.map((h) => [h.day, esc(h.name)]))}
      </div>
    </div>`;
  },

  async attendance() {
    const [rows, locs, shifts, roster, emps] = await Promise.all([api('GET', '/attendance'), api('GET', '/locations'), api('GET', '/shifts'), api('GET', '/roster'), MGR() ? api('GET', '/employees') : Promise.resolve([])]);
    window._attRows = rows;
    $('#view').innerHTML = `<div class="card"><h3>Face & Geofenced Attendance + Break Tracker</h3>
      <div class="row">
        <button class="p" onclick="captureSelfie('check-in')">Check In (Face + GPS)</button>
        <button class="s" onclick="guard(async()=>{await api('POST','/attendance/break-start');await render();msg('Break started',true)})()">Start Break</button>
        <button class="s" onclick="guard(async()=>{const r=await api('POST','/attendance/break-end');await render();msg('Break ended (+'+r.added_mins+'m)',true)})()">End Break</button>
        <button class="p" onclick="captureSelfie('check-out')">Check Out (Face)</button>
        <button class="s" onclick="downloadCsv('attendance.csv',[['Employee','Day','Status','In','Out','Break(m)','Geofence'],...window._attRows.map(x=>[x.name,x.day,x.status,x.check_in||'',x.check_out||'',x.break_mins||0,x.location_name||''])])">Export CSV</button>
      </div></div>
      <div class="cols">
        <div class="card"><h3>Shift Templates</h3>
          ${HR() ? `<div class="row"><input id="shn" placeholder="Shift (e.g. Morning)"><input id="shs" type="time" value="09:00"><input id="she" type="time" value="18:00"><input id="shd" value="Mon-Fri" style="width:90px">
          <button class="p" onclick="guard(async()=>{await api('POST','/shifts',{name:shn.value,start_time:shs.value,end_time:she.value,days:shd.value});render()})()">Add Shift</button></div>` : ''}
          ${tbl(['Shift', 'Timing', 'Days'], shifts.map((s) => [`<b>${esc(s.name)}</b>`, `${s.start_time}–${s.end_time}`, badge(s.days, 'info')]))}
        </div>
        <div class="card"><h3>Employee Shift Roster</h3>
          ${MGR() && shifts.length ? `<div class="row"><select id="re_e">${emps.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select>
          <select id="re_s">${shifts.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
          <input id="re_w" type="date" value="${new Date().toISOString().slice(0, 10)}">
          <button class="p" onclick="guard(async()=>{await api('POST','/roster',{emp_id:re_e.value,shift_id:re_s.value,week_start:re_w.value});render()})()">Assign</button></div>` : ''}
          ${tbl(['Employee', 'Shift', 'Week Start'], roster.map((r) => [esc(r.emp_name), `${esc(r.shift_name)} (${r.start_time}–${r.end_time})`, r.week_start]))}
        </div>
      </div>
      ${HR() ? `<div class="card"><h3>Geofence Office / Job Sites</h3><div class="row">
        <input id="gln" placeholder="Office / Site name"><input id="glat" type="number" step="any" placeholder="Latitude"><input id="glng" type="number" step="any" placeholder="Longitude"><input id="grad" type="number" value="250" placeholder="Radius (m)">
        <button class="s" onclick="getCoords().then(c=>{if(c.lat){glat.value=c.lat.toFixed(6);glng.value=c.lng.toFixed(6)}else msg('GPS unavailable',false)})">Use My GPS</button>
        <button class="p" onclick="guard(async()=>{await api('POST','/locations',{name:gln.value,lat:glat.value,lng:glng.value,radius_m:grad.value});render()})()">Add Site</button>
      </div>${tbl(['Site', 'Lat, Lng', 'Radius', ''], locs.map((l) => [esc(l.name), `${l.lat}, ${l.lng}`, l.radius_m + 'm', `<button class="d" onclick="guard(async()=>{await api('DELETE','/locations/${l.id}');render()})()">Delete</button>`]))}</div>` : ''}
      <div class="card"><h3>Attendance Sheet</h3>${tbl(['Employee', 'Day', 'Status', 'Geofence', 'In', 'Out', 'Break', 'Net Hrs', 'Selfie'], rows.map((x) => {
        const net = x.check_in && x.check_out ? Math.max(0, ((new Date(x.check_out) - new Date(x.check_in)) / 3600000) - (x.break_mins || 0) / 60).toFixed(2) + 'h' : '-';
        const geoB = x.in_geofence === 1 ? badge(x.location_name || 'In Range', 'ok') : x.in_geofence === 0 ? badge('Outside ' + (x.location_name || ''), 'err') : '-';
        return [esc(x.name), x.day, badge(x.is_late ? 'Late' : 'Present', x.is_late ? 'warn' : 'ok'), geoB,
          x.check_in ? new Date(x.check_in).toLocaleTimeString() : '', x.check_out ? new Date(x.check_out).toLocaleTimeString() : '',
          (x.break_mins || 0) + 'm', net, x.selfie_in ? `<img class="thumb" src="${x.selfie_in}" onclick="openModal('<img src=\\'${x.selfie_in}\\' style=\\'width:100%\\'>')">` : '-'];
      }))}</div>`;
  },

  async leaves() {
    const [l, bal, emps] = await Promise.all([api('GET', '/leaves'), api('GET', '/leaves/balance'), HR() ? api('GET', '/employees') : Promise.resolve([])]);
    const balHtml = Object.entries(bal.balances).map(([k, v]) => `<div class="stat-card"><div class="lbl">${k.toUpperCase()}</div><div class="val">${v.remaining}<small style="font-size:13px;color:var(--muted)">/${v.quota}</small></div></div>`).join('')
      + `<div class="stat-card"><div class="lbl">COMP-OFF CREDITS</div><div class="val">${bal.compOff}</div></div>`;
    $('#view').innerHTML = `<div class="grid">${balHtml}</div>
      <div class="card"><h3>Apply for Leave</h3><div class="row">
        <select id="lt"><option>casual</option><option>sick</option><option>earned</option><option>maternity</option><option>paternity</option><option>unpaid</option></select>
        <input id="lf" type="date"><input id="lto" type="date">
        <label style="font-size:13px"><input id="lh" type="checkbox"> Half day</label>
        <input id="lr" placeholder="Reason">
        <button class="p" onclick="guard(async()=>{await api('POST','/leaves',{type:lt.value,from_date:lf.value,to_date:lto.value,half_day:lh.checked,reason:lr.value});await render();msg('Leave requested',true)})()">Submit</button>
      </div></div>
      ${HR() ? `<div class="card"><h3>Credit Compensatory Leave</h3><div class="row">
        <select id="ce">${emps.map((e) => `<option value="${e.id}">${esc(e.name)} (${e.code})</option>`).join('')}</select>
        <input id="cd" type="number" step="0.5" placeholder="Days (e.g. 1)"><input id="cr" placeholder="Reason (e.g. Weekend work)">
        <button class="p" onclick="guard(async()=>{await api('POST','/leaves/credit',{emp_id:ce.value,days:cd.value,reason:cr.value});await render();msg('Comp-off credited',true)})()">Credit</button>
      </div></div>` : ''}
      <div class="card"><h3>Leave Requests</h3>${tbl(['Employee', 'Type', 'From', 'To', 'Days', 'Status', 'Action'], l.map((x) => [
        esc(x.name), x.type + (x.half_day ? ' (½)' : ''), x.from_date, x.to_date, x.days,
        badge(x.status, x.status === 'approved' ? 'ok' : x.status === 'rejected' ? 'err' : 'warn'),
        MGR() && x.status === 'pending' && x.emp_id !== ME.employee.id
          ? `<button class="p" onclick="guard(async()=>{await api('POST','/leaves/${x.id}/decision',{decision:'approved'});render()})()">Approve</button> <button class="d" onclick="guard(async()=>{await api('POST','/leaves/${x.id}/decision',{decision:'rejected'});render()})()">Reject</button>` : ''
      ]))}</div>`;
  },

  async payroll() {
    const [p, exps, loans, emps, fnfs] = await Promise.all([api('GET', '/payslips'), api('GET', '/expenses'), api('GET', '/loans'), HR() ? api('GET', '/employees') : Promise.resolve([]), HR() ? api('GET', '/payroll/fnf') : Promise.resolve([])]);
    window._slips = p; const cur = ME.org.currency || '₹';
    $('#view').innerHTML = (HR() ? `<div class="card"><h3>Dual-Mode Payroll Engine</h3><div class="row">
      <input id="pm" type="month" value="${new Date().toISOString().slice(0, 7)}">
      <select id="pmode"><option value="leave" ${ME.org.payroll_mode === 'leave' ? 'selected' : ''}>Leave-Based (LWP only)</option><option value="attendance" ${ME.org.payroll_mode === 'attendance' ? 'selected' : ''}>Attendance-Based (Punch sync)</option></select>
      <button class="p" onclick="guard(async()=>{const r=await api('POST','/payroll/run',{month:pm.value,mode:pmode.value});await render();msg('Processed '+r.processed+' payslips ('+r.mode+' mode)',true)})()">Run / Recalculate</button>
      <button class="s" onclick="guard(async()=>{await api('POST','/payroll/lock',{month:pm.value,locked:true});await render();msg('Month locked',true)})()">Finalize / Lock</button>
      <button class="s" onclick="guard(async()=>{await api('POST','/payroll/lock',{month:pm.value,locked:false});await render();msg('Month unlocked',true)})()">Unlock</button>
    </div><small style="color:var(--muted)">Country: ${esc(ME.org.country || 'IN')} (${esc(cur)}) · PF=${ME.org.pf_enabled ? 'ON' : 'OFF'}, ESIC=${ME.org.esic_enabled ? 'ON' : 'OFF'}</small></div>` : '') +
      `<div class="card"><h3>Payslips</h3>${tbl(['Month', 'Employee', 'Mode', 'Gross', 'PF', 'ESIC', 'PT', 'Net', 'LOP', 'Status', ''], p.map((x, i) => [
        x.month, esc(x.name), badge(x.data.mode || 'leave', 'info'), cur + x.data.earnings.gross, x.data.deductions.employeePF, x.data.deductions.esic || 0,
        x.data.deductions.professionalTax, `<b>${cur}${x.data.net}</b>`, x.data.lopDays,
        (x.locked ? badge('Locked', 'ok') : badge('Draft', 'warn')) + (x.on_hold ? ' ' + badge('On-Hold', 'err') : ''),
        `<button class="s" onclick="showPayslipModal(window._slips[${i}])">Slip / Print</button>`
      ]))}</div>
      <div class="cols">
        <div class="card"><h3>Expense Claims & Reimbursements</h3><div class="row">
          <select id="exc"><option>Travel</option><option>Meals</option><option>Equipment</option><option>Internet</option><option>Other</option></select>
          <input id="exa" type="number" placeholder="Amount (${esc(cur)})"><input id="exn" placeholder="Note">
          <button class="p" onclick="guard(async()=>{await api('POST','/expenses',{category:exc.value,amount:exa.value,note:exn.value});render()})()">Claim</button>
        </div>${tbl(['Employee', 'Category', 'Amount', 'Status', ''], exps.map((x) => [
          esc(x.emp_name), esc(x.category), cur + x.amount, badge(x.status, x.status === 'approved' ? 'ok' : x.status === 'rejected' ? 'err' : 'warn'),
          MGR() && x.status === 'pending' && x.emp_id !== ME.employee.id
            ? `<button class="p" onclick="guard(async()=>{await api('POST','/expenses/${x.id}/decision',{decision:'approved'});render()})()">Approve</button> <button class="d" onclick="guard(async()=>{await api('POST','/expenses/${x.id}/decision',{decision:'rejected'});render()})()">Reject</button>` : ''
        ]))}</div>
        <div class="card"><h3>Loans & Salary Advances</h3>
          ${HR() ? `<div class="row"><select id="lemp">${emps.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select>
            <input id="lamt" type="number" placeholder="Amount"><input id="lmos" type="number" value="6" placeholder="Months">
            <button class="p" onclick="guard(async()=>{await api('POST','/loans',{emp_id:lemp.value,amount:lamt.value,emi_months:lmos.value});render()})()">Issue</button></div>` : ''}
          ${tbl(['Employee', 'Amount', 'EMI / Mo', 'Remaining', 'Status'], loans.map((l) => [esc(l.emp_name), cur + l.amount, cur + l.monthly_emi, cur + l.remaining, badge(l.status, 'info')]))}
        </div>
      </div>
      ${HR() ? `<div class="card"><h3>Full & Final (FnF) Settlement & Leave Encashment</h3><div class="row">
        <select id="fn_e">${emps.map((e) => `<option value="${e.id}">${esc(e.name)} (${e.code})</option>`).join('')}</select>
        <input id="fn_d" type="date" value="${new Date().toISOString().slice(0, 10)}">
        <input id="fn_w" type="number" placeholder="Worked days" style="width:120px">
        <input id="fn_l" type="number" step="0.5" placeholder="Unused leave days" style="width:140px">
        <button class="p" onclick="guard(async()=>{await api('POST','/payroll/fnf',{emp_id:fn_e.value,exit_date:fn_d.value,worked_days:fn_w.value,unused_leave_days:fn_l.value});await render();msg('FnF settlement computed',true)})()">Calculate FnF</button>
      </div>${tbl(['Employee', 'Exit Date', 'Prorated Pay', 'Leave Encashment', 'Loan Recovery', 'Net FnF'], fnfs.map((f) => [
        `${esc(f.emp_name)} (${f.emp_code})`, f.exit_date, cur + f.data.proratedPay, cur + f.data.leaveEncashment, '-' + cur + f.data.loanRecovery, `<b>${cur}${f.data.netFnf}</b>`
      ]))}</div>` : ''}`;
  },

  async tasks() {
    const [projs, tasks, emps, rems, tpls] = await Promise.all([api('GET', '/projects'), api('GET', '/tasks'), api('GET', '/employees'), api('GET', '/reminders'), api('GET', '/task-templates')]);
    $('#view').innerHTML = `<div class="cols">
      <div class="card"><h3>Projects</h3><div class="row">
        <input id="pn" placeholder="Project name"><input id="pc" placeholder="Client"><input id="pd" type="date">
        <button class="p" onclick="guard(async()=>{await api('POST','/projects',{name:pn.value,client_name:pc.value,target_date:pd.value});render()})()">Add</button>
      </div>${tbl(['Name', 'Client', 'Status', 'Target'], projs.map((p) => [esc(p.name), esc(p.client_name || '-'),
        `<select onchange="guard(async()=>{await api('PUT','/projects/${p.id}',{status:this.value})})()">${['Running', 'In Progress', 'Completed'].map((s) => `<option ${p.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`, p.target_date || '-']))}</div>
      <div class="card"><h3>Task Templates & Reminders</h3>
        ${MGR() ? `<div class="row"><input id="tpln" placeholder="Template name"><input id="tpli" placeholder="Tasks (comma-separated)" style="flex:1">
        <button class="p" onclick="guard(async()=>{await api('POST','/task-templates',{name:tpln.value,tasks:tpli.value.split(',').map(x=>x.trim()).filter(Boolean)});render()})()">Save Template</button></div>` : ''}
        ${tpls.length ? tbl(['Template', 'Steps', ''], tpls.map((t) => [`<b>${esc(t.name)}</b>`, t.tasks.length + ' tasks', `<button class="s" onclick="guard(async()=>{const r=await api('POST','/task-templates/${t.id}/apply',{});await render();msg('Created '+r.created+' tasks from template',true)})()">1-Click Apply</button>`])) : ''}
        <div class="row" style="margin-top:10px"><input id="rmt" placeholder="Reminder title"><input id="rmd" type="date">
        <button class="s" onclick="guard(async()=>{await api('POST','/reminders',{title:rmt.value,due_at:rmd.value});render()})()">+ Reminder</button></div>
        ${tbl(['Reminder', 'Due', 'Status', ''], rems.map((r) => [esc(r.title), r.due_at, badge(r.status, r.status === 'Completed' ? 'ok' : 'warn'),
          r.status !== 'Completed' ? `<button class="s" onclick="guard(async()=>{await api('PUT','/reminders/${r.id}',{status:'Completed'});render()})()">Done</button>` : '']))}
      </div>
    </div>
    <div class="card"><h3>Tasks & Dependencies</h3><div class="row">
      <input id="tt" placeholder="Task title">
      <select id="tp"><option value="">No project</option>${projs.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
      <select id="ta">${emps.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select>
      <select id="tpr"><option>Medium</option><option>High</option><option>Low</option></select>
      <select id="tdep"><option value="">No dependency</option>${tasks.map((t) => `<option value="${t.id}">After: ${esc(t.title)}</option>`).join('')}</select>
      <input id="tdue" type="date">
      <button class="p" onclick="guard(async()=>{await api('POST','/tasks',{title:tt.value,project_id:tp.value||null,assignee_id:ta.value,priority:tpr.value,depends_on_id:tdep.value||null,due_date:tdue.value});render()})()">Create Task</button>
    </div>${tbl(['Task', 'Project', 'Assignee', 'Priority', 'Depends On', 'Due', 'Status', ''], tasks.map((t) => [
      esc(t.title), esc(t.project_name || '-'), esc(t.assignee_name || '-'), badge(t.priority, t.priority === 'High' ? 'err' : 'info'),
      t.depends_on_title ? `${esc(t.depends_on_title)} (${t.depends_on_status})` : '-', t.due_date || '-',
      `<select onchange="guard(async()=>{await api('PUT','/tasks/${t.id}',{status:this.value});render()})()">${['Todo', 'In Progress', 'Done'].map((s) => `<option ${t.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`,
      `<button class="s" onclick="openTaskComments(${t.id},'${esc(t.title).replace(/'/g, '')}')">Comments</button>`
    ]))}</div>`;
  },

  async daily() {
    const [logs, projs] = await Promise.all([api('GET', '/daily-work'), api('GET', '/projects')]);
    $('#view').innerHTML = `<div class="card"><h3>Log Daily Work</h3><div class="row">
      <input id="wt" placeholder="Task / Work title">
      <select id="wp"><option value="">General</option>${projs.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
      <input id="wh" type="number" step="0.5" placeholder="Hours (e.g. 4)">
      <input id="wd" type="date" value="${new Date().toISOString().slice(0, 10)}">
      <input id="wdesc" placeholder="Notes">
      <button class="p" onclick="guard(async()=>{await api('POST','/daily-work',{title:wt.value,project_id:wp.value||null,hours:wh.value,work_date:wd.value,description:wdesc.value});await render();msg('Work logged',true)})()">Log</button>
    </div></div>
    <div class="card"><h3>Work Logs</h3>${tbl(['Date', 'Employee', 'Project', 'Title', 'Hours', 'Notes'], logs.map((x) => [x.work_date, esc(x.emp_name), esc(x.project_name || '-'), esc(x.title), x.hours + 'h', esc(x.description)]))}</div>`;
  },

  async chat() {
    const [chs, anns] = await Promise.all([api('GET', '/chat/channels'), api('GET', '/announcements')]);
    if (!ACTIVE_CH || !chs.some((c) => c.id === ACTIVE_CH)) ACTIVE_CH = chs[0]?.id;
    const msgs = ACTIVE_CH ? await api('GET', `/chat/channels/${ACTIVE_CH}/messages`) : [];
    $('#view').innerHTML = `<div class="card"><h3>Team Chat</h3><div class="chat-wrap">
      <div class="chat-list">${chs.map((c) => `<button class="${c.id === ACTIVE_CH ? 'p' : 's'}" style="width:100%;margin-bottom:6px;text-align:left" onclick="ACTIVE_CH=${c.id};views.chat()"># ${esc(c.name)}</button>`).join('')}
        <div class="row" style="margin-top:8px"><input id="newch" placeholder="New channel" style="width:100%"><button class="s" onclick="guard(async()=>{const r=await api('POST','/chat/channels',{name:newch.value});ACTIVE_CH=r.id;views.chat()})()">+ Add</button></div>
      </div>
      <div><div class="chat-msgs">${msgs.length ? msgs.map((m) => `<div class="chat-msg"><b>${esc(m.sender_name)}</b> <small style="color:var(--muted)">${new Date(m.created_at).toLocaleString()}</small><div>${esc(m.body)}</div></div>`).join('') : '<p style="color:var(--muted)">No messages yet.</p>'}</div>
        <div class="row"><input id="cmsg" placeholder="Type a message..." style="flex:1"><button class="p" onclick="guard(async()=>{await api('POST','/chat/channels/${ACTIVE_CH}/messages',{body:cmsg.value});views.chat()})()">Send</button><button class="s" onclick="views.chat()">Refresh</button></div>
      </div>
    </div></div>
    <div class="card"><h3>Announcements & Broadcasts</h3>
      ${HR() ? `<div class="row"><input id="at" placeholder="Announcement title"><input id="ab" placeholder="Message" style="flex:1"><button class="p" onclick="guard(async()=>{await api('POST','/announcements',{title:at.value,body:ab.value});views.chat()})()">Broadcast</button></div>` : ''}
      ${tbl(['Date', 'Title', 'Message', 'By'], anns.map((a) => [a.created_at.slice(0, 10), `<b>${esc(a.title)}</b>`, esc(a.body), esc(a.author_name)]))}
    </div>`;
  },

  async recruitment() {
    const cands = await api('GET', '/candidates');
    const careerUrl = `${location.origin}/careers/${ME.org.id}`;
    $('#view').innerHTML = `<div class="card"><h3>Public Career Page Link</h3>
      <p style="font-size:13px">Share this link so candidates apply directly into your pipeline: <a href="${careerUrl}" target="_blank">${careerUrl}</a></p>
      ${HR() ? `<div class="row"><input id="rn" placeholder="Candidate name"><input id="re" placeholder="Email"><input id="rp" placeholder="Phone"><input id="rr" placeholder="Role"><input id="ri" type="datetime-local">
      <button class="p" onclick="guard(async()=>{await api('POST','/candidates',{name:rn.value,email:re.value,phone:rp.value,role_applied:rr.value,interview_at:ri.value});render()})()">Add Candidate</button></div>` : ''}
    </div>
    <div class="card"><h3>Candidate Pipeline</h3>${tbl(['Name', 'Email', 'Role', 'Interview', 'Status', 'Action'], cands.map((c) => [
      esc(c.name), esc(c.email), esc(c.role_applied || '-'), esc(c.interview_at || '-'),
      HR() ? `<select onchange="guard(async()=>{await api('PUT','/candidates/${c.id}',{status:this.value});msg('Status updated',true)})()">${['Applied', 'Interview Scheduled', 'Document Verified', 'Hired', 'Not Selected'].map((s) => `<option ${c.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>` : badge(c.status),
      HR() && c.status !== 'Hired' ? `<button class="p" onclick="const ctc=prompt('Annual CTC for ${esc(c.name)}:',600000);if(ctc!==null)guard(async()=>{const r=await api('POST','/candidates/${c.id}/hire',{annual_ctc:ctc});await render();msg('Hired as '+r.code+' (temp pwd: '+r.tempPassword+') & added to Onboarding!',true)})()">1-Click Hire</button>` : ''
    ]))}</div>`;
  },

  async onboarding() {
    const [list, emps] = await Promise.all([api('GET', '/onboarding'), HR() ? api('GET', '/employees') : Promise.resolve([])]);
    const STAGES = ['Invite Sent', 'Docs Submitted', 'Courses Assigned', 'Buddy Paired', 'Portal Active', 'Completed'];
    $('#view').innerHTML = (HR() ? `<div class="card"><h3>Start Onboarding for Employee</h3><div class="row">
      <select id="ob_e">${emps.map((e) => `<option value="${e.id}">${esc(e.name)} (${e.code})</option>`).join('')}</select>
      <select id="ob_b"><option value="">No buddy yet</option>${emps.map((e) => `<option value="${e.id}">Buddy: ${esc(e.name)}</option>`).join('')}</select>
      <button class="p" onclick="guard(async()=>{await api('POST','/onboarding',{emp_id:ob_e.value,buddy_id:ob_b.value||null});render()})()">Add to Pipeline</button>
    </div></div>` : '') +
      `<div class="card"><h3>6-Stage New Starters Onboarding Board</h3>${tbl(['Employee', 'DOJ', 'Buddy', 'Stage', 'Health Info', 'ID Verified', 'Courses'], list.map((o) => [
        `${esc(o.emp_name)} (${o.emp_code})`, o.doj || '-', esc(o.buddy_name || '-'),
        `<select onchange="guard(async()=>{await api('PUT','/onboarding/${o.id}',{stage:this.value});msg('Stage updated',true)})()">${STAGES.map((s) => `<option ${o.stage === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`,
        `<input type="checkbox" ${o.health_submitted ? 'checked' : ''} onchange="guard(async()=>{await api('PUT','/onboarding/${o.id}',{health_submitted:this.checked})})()">`,
        `<input type="checkbox" ${o.id_verified ? 'checked' : ''} onchange="guard(async()=>{await api('PUT','/onboarding/${o.id}',{id_verified:this.checked})})()">`,
        `<input type="checkbox" ${o.courses_done ? 'checked' : ''} onchange="guard(async()=>{await api('PUT','/onboarding/${o.id}',{courses_done:this.checked})})()">`,
      ]))}</div>`;
  },

  async performance() {
    const [goals, kudos, surveys, emps] = await Promise.all([api('GET', '/goals'), api('GET', '/kudos'), api('GET', '/surveys'), api('GET', '/employees')]);
    $('#view').innerHTML = `<div class="card"><h3>Performance Goals & OKRs</h3><div class="row">
      <input id="gt" placeholder="Goal / OKR objective" style="flex:1"><select id="gq"><option>Q1</option><option>Q2</option><option>Q3</option><option>Q4</option></select>
      ${MGR() ? `<select id="ge">${emps.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select>` : ''}
      <button class="p" onclick="guard(async()=>{await api('POST','/goals',{title:gt.value,quarter:gq.value,emp_id:window.ge?ge.value:undefined});render()})()">Add Goal</button>
    </div>${tbl(['Employee', 'Quarter', 'Goal / OKR', 'Progress %', 'Self (1-5)', 'Manager (1-5)'], goals.map((g) => [
      esc(g.emp_name), badge(g.quarter, 'info'), esc(g.title),
      `<input type="number" min="0" max="100" value="${g.progress}" style="width:70px" onchange="guard(async()=>{await api('PUT','/goals/${g.id}',{progress:this.value});msg('Progress saved',true)})()">`,
      `<input type="number" min="0" max="5" value="${g.self_rating}" style="width:55px" onchange="guard(async()=>{await api('PUT','/goals/${g.id}',{self_rating:this.value})})()">`,
      MGR() ? `<input type="number" min="0" max="5" value="${g.manager_rating}" style="width:55px" onchange="guard(async()=>{await api('PUT','/goals/${g.id}',{manager_rating:this.value})})()">` : (g.manager_rating || '-')
    ]))}</div>
    <div class="cols">
      <div class="card"><h3>Peer Recognition & Kudos</h3><div class="row">
        <select id="kt">${emps.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select>
        <select id="kb"><option>Star Performer</option><option>Team Player</option><option>Problem Solver</option><option>Customer Hero</option></select>
        <input id="km" placeholder="Shoutout message" style="flex:1">
        <button class="p" onclick="guard(async()=>{await api('POST','/kudos',{to_emp_id:kt.value,badge:kb.value,message:km.value});render()})()">Send Kudos</button>
      </div>${kudos.map((k) => `<div class="chat-msg"><b>${esc(k.from_name)}</b> praised <b>${esc(k.to_name)}</b> ${badge(k.badge, 'ok')}<div>${esc(k.message)}</div></div>`).join('') || '<p style="color:var(--muted);font-size:13px">No kudos yet.</p>'}</div>
      <div class="card"><h3>Pulse Surveys</h3>
        ${HR() ? `<div class="row"><input id="sq" placeholder="Ask a pulse question (1-5 scale)" style="flex:1"><button class="p" onclick="guard(async()=>{await api('POST','/surveys',{question:sq.value});render()})()">Launch</button></div>` : ''}
        ${tbl(['Question', 'Avg', 'Resp', 'Your Rating'], surveys.map((s) => [
          esc(s.question), s.avg_score ? badge(s.avg_score + '/5', 'ok') : '-', s.responses,
          `<select onchange="guard(async()=>{await api('POST','/surveys/${s.id}/respond',{score:this.value});await render();msg('Response saved',true)})()"><option value="">Rate 1-5</option>${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${s.my_score === n ? 'selected' : ''}>${n}</option>`).join('')}</select>`
        ]))}
      </div>
    </div>`;
  },

  async compliance() {
    const [docs, cpds, pols, emps] = await Promise.all([api('GET', '/compliance'), api('GET', '/cpd'), api('GET', '/policies'), HR() ? api('GET', '/employees') : Promise.resolve([])]);
    $('#view').innerHTML = `<div class="card"><h3>Compliance Document Register (Auto Expiry Alerts)</h3><div class="row">
      ${HR() ? `<select id="cde">${emps.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select>` : ''}
      <input id="cdt" placeholder="Document / Licence (e.g. Visa, DBS, Safety Cert)"><input id="cdn" placeholder="Doc #"><input id="cdx" type="date">
      <button class="p" onclick="guard(async()=>{await api('POST','/compliance',{emp_id:window.cde?cde.value:undefined,doc_type:cdt.value,doc_number:cdn.value,expiry_date:cdx.value});render()})()">Add</button>
    </div>${tbl(['Employee', 'Document', 'Number', 'Expiry', 'Status'], docs.map((d) => [
      esc(d.emp_name), esc(d.doc_type), esc(d.doc_number || '-'), d.expiry_date,
      badge(d.alert + (d.daysLeft != null ? ` (${d.daysLeft}d)` : ''), d.alert === 'Expired' ? 'err' : d.alert === 'Expiring Soon' ? 'warn' : 'ok')
    ]))}</div>
    <div class="cols">
      <div class="card"><h3>CPD Training Hours Log</h3><div class="row">
        <input id="cpt" placeholder="Course / Training topic"><input id="cph" type="number" step="0.5" placeholder="Hours"><input id="cpd" type="date" value="${new Date().toISOString().slice(0, 10)}">
        <button class="p" onclick="guard(async()=>{await api('POST','/cpd',{topic:cpt.value,hours:cph.value,completed_date:cpd.value});render()})()">Log CPD</button>
      </div>${tbl(['Employee', 'Topic', 'Hours', 'Date'], cpds.map((c) => [esc(c.emp_name), esc(c.topic), c.hours + 'h', c.completed_date]))}</div>
      <div class="card"><h3>Company Policy Library</h3>
        ${HR() ? `<div class="row"><input id="plt" placeholder="Policy title"><input id="plc" placeholder="Category (HR/IT/Safety)"><input id="plb" placeholder="Summary / URL" style="flex:1"><button class="p" onclick="guard(async()=>{await api('POST','/policies',{title:plt.value,category:plc.value,content:plb.value});render()})()">Add</button></div>` : ''}
        ${tbl(['Title', 'Category', 'Content'], pols.map((p) => [`<b>${esc(p.title)}</b>`, badge(p.category, 'info'), esc(p.content)]))}
      </div>
    </div>`;
  },

  async lms() {
    const [courses, enrolls] = await Promise.all([api('GET', '/courses'), api('GET', '/courses/enrollments')]);
    $('#view').innerHTML = (HR() ? `<div class="card"><h3>Create LMS Training Course & Quiz</h3><div class="row">
      <input id="lct" placeholder="Course title"><input id="lcc" placeholder="Category (Onboarding/SOP)">
      <input id="lcq" placeholder="Quiz question (optional)"><input id="lca" placeholder="Expected answer"></div>
      <textarea id="lcb" placeholder="Course material / SOP content..."></textarea>
      <button class="p" style="margin-top:8px" onclick="guard(async()=>{await api('POST','/courses',{title:lct.value,category:lcc.value,content:lcb.value,quiz_question:lcq.value,quiz_answer:lca.value});render()})()">Publish Course</button></div>` : '') +
      `<div class="card"><h3>Courses & Self-Paced Learning</h3>${courses.map((c) => {
        const en = c.my_enrollment;
        return `<div style="border:1px solid var(--border);border-radius:10px;padding:14px;margin-bottom:10px">
          <div class="row" style="justify-content:space-between;margin-bottom:6px"><b>${esc(c.title)} ${badge(c.category, 'info')}</b>
          ${en ? badge('Completed · Cert ' + en.cert_serial, 'ok') : badge('Not Completed', 'warn')}</div>
          <p style="font-size:13px;margin:4px 0 10px">${esc(c.content)}</p>
          ${en ? `<button class="s" onclick="openCertModal('${esc(c.title).replace(/'/g, '')}','${esc(en.cert_serial)}','${esc(en.completed_at || '')}')">View Certificate</button>`
            : `<div class="row" style="margin:0">${c.quiz_question ? `<input id="qa_${c.id}" placeholder="Quiz: ${esc(c.quiz_question)}" style="flex:1">` : ''}
              <button class="p" onclick="guard(async()=>{const a=document.getElementById('qa_${c.id}')?.value||'';const r=await api('POST','/courses/${c.id}/complete',{answer:a});await render();msg('Course completed! Certificate: '+r.cert_serial,true)})()">Complete & Issue Certificate</button></div>`}
        </div>`;
      }).join('') || '<p style="color:var(--muted);font-size:13px">No courses published yet.</p>'}</div>
      <div class="card"><h3>Completion Certificates Log</h3>${tbl(['Employee', 'Course', 'Status', 'Certificate Serial'], enrolls.map((e) => [esc(e.emp_name), esc(e.course_title), badge(e.status, 'ok'), `<code>${esc(e.cert_serial)}</code>`]))}</div>`;
  },

  async esign() {
    const [docs, vault, emps] = await Promise.all([api('GET', '/esign'), api('GET', '/vault'), HR() ? api('GET', '/employees') : Promise.resolve([])]);
    $('#view').innerHTML = `<div class="cols">
      <div class="card"><h3>E-Sign Requests & Digital Signatures</h3>
        ${HR() ? `<div class="row"><select id="ese">${emps.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select>
        <input id="est" placeholder="Document title (e.g. NDA / Offer Letter)" style="flex:1"></div>
        <textarea id="esb" placeholder="Document terms to sign..."></textarea>
        <button class="p" style="margin:8px 0 12px" onclick="guard(async()=>{await api('POST','/esign',{emp_id:ese.value,title:est.value,body:esb.value});render()})()">Send for E-Sign</button>` : ''}
        ${tbl(['Document', 'Recipient', 'Status', 'Action'], docs.map((d) => [
          `<b>${esc(d.title)}</b><br><small style="color:var(--muted)">${esc(d.body.slice(0, 70))}</small>`, esc(d.emp_name),
          d.status === 'Signed' ? badge('Signed by ' + d.signed_by_name, 'ok') : badge('Pending', 'warn'),
          d.status === 'Pending' && d.emp_id === ME.employee.id
            ? `<button class="p" onclick="const n=prompt('Type your full legal name to digitally sign ${esc(d.title)}:');if(n)guard(async()=>{await api('POST','/esign/${d.id}/sign',{signature_name:n});await render();msg('Document signed & logged',true)})()">Sign Now</button>` : (d.signed_at ? d.signed_at.slice(0, 10) : '-')
        ]))}
      </div>
      <div class="card"><h3>Secure Document Vault</h3>
        ${HR() ? `<div class="row"><input id="vf" placeholder="Folder (HR/Legal/IT)" value="HR"><input id="vt" placeholder="Title"><input id="vtag" placeholder="Tags"><select id="vv"><option value="all">All Staff</option><option value="hr">HR Only</option></select></div>
        <textarea id="vc" placeholder="Document link, SOP, or secure note..."></textarea>
        <button class="p" style="margin:8px 0 12px" onclick="guard(async()=>{await api('POST','/vault',{folder:vf.value,title:vt.value,tags:vtag.value,visibility:vv.value,content:vc.value});render()})()">Store in Vault</button>` : ''}
        ${tbl(['Folder', 'Item', 'Access', ''], vault.map((v) => [
          badge(v.folder, 'info'), `<b>${esc(v.title)}</b><br><small style="color:var(--muted)">${esc(v.content)}</small>`, badge(v.visibility, v.visibility === 'hr' ? 'warn' : 'ok'),
          HR() ? `<button class="d" onclick="guard(async()=>{await api('DELETE','/vault/${v.id}');render()})()">Delete</button>` : ''
        ]))}
      </div>
    </div>`;
  },

  async analytics() {
    const rows = await api('GET', '/analytics/workforce'); window._wfRows = rows;
    $('#view').innerHTML = `<div class="card"><h3>Workforce Analytics — Bradford Factor & Explainable Attrition Risk</h3>
      <p style="font-size:12px;color:var(--muted);margin-top:-6px">Bradford Factor = Spells² × Total Days Absent. Attrition risk combines absence patterns, late frequency, and pulse engagement scores.</p>
      <div class="row"><button class="s" onclick="downloadCsv('workforce-analytics.csv',[['Code','Name','Dept','Spells','AbsentDays','Bradford','Lates','Risk','Reasons'],...window._wfRows.map(x=>[x.code,x.name,x.department,x.spells,x.absentDays,x.bradford,x.lateCount,x.attritionRisk,x.reasons.join('; ')])])">Export Report CSV</button></div>
      ${tbl(['Employee', 'Dept', 'Absence Spells', 'Days', 'Bradford Factor', 'Lates', 'Attrition Risk', 'Explainable Drivers'], rows.map((r) => [
        `${esc(r.name)} (${r.code})`, esc(r.department || '-'), r.spells, r.absentDays,
        badge(r.bradford, r.bradford >= 200 ? 'err' : r.bradford >= 50 ? 'warn' : 'ok'), r.lateCount,
        badge(r.attritionRisk, r.attritionRisk === 'High' ? 'err' : r.attritionRisk === 'Medium' ? 'warn' : 'ok'), esc(r.reasons.join('; '))
      ]))}</div>`;
  },

  async crm() {
    const [sum, leads, clients] = await Promise.all([api('GET', '/crm/summary'), api('GET', '/leads'), api('GET', '/clients')]);
    $('#view').innerHTML = `<div class="grid">
      ${[['Active Leads', sum.activeLeads], ['Won Deals', sum.wonLeads], ['Win Rate', sum.winRate + '%'], ['Pipeline Value (₹)', sum.pipelineValue], ['Clients', sum.totalClients]]
        .map(([k, v]) => `<div class="stat-card"><div class="lbl">${k}</div><div class="val">${esc(v)}</div></div>`).join('')}
    </div>
    <div class="card"><h3>Leads Pipeline</h3><div class="row">
      <input id="lc" placeholder="Company"><input id="lcn" placeholder="Contact name"><input id="le" placeholder="Email"><input id="lp" placeholder="Phone">
      <input id="lb" type="number" placeholder="Budget ₹"><select id="lpr"><option>Medium</option><option>High</option><option>Low</option></select>
      <button class="p" onclick="guard(async()=>{await api('POST','/leads',{company:lc.value,contact_name:lcn.value,email:le.value,phone:lp.value,budget:lb.value,priority:lpr.value});render()})()">Add Lead</button>
      <label class="s" style="cursor:pointer">Import CSV<input type="file" accept=".csv" style="display:none" onchange="importLeadsCsv(this.files[0])"></label>
    </div>${tbl(['Company', 'Contact', 'Priority', 'Budget', 'Stage', 'Actions'], leads.map((l) => [
      esc(l.company), `${esc(l.contact_name)}<br><small style="color:var(--muted)">${esc(l.email)}</small>`, badge(l.priority), '₹' + l.budget,
      `<select onchange="guard(async()=>{await api('PUT','/leads/${l.id}',{stage:this.value});render()})()">${['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'].map((s) => `<option ${l.stage === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`,
      `${l.stage !== 'Won' ? `<button class="p" onclick="guard(async()=>{await api('POST','/leads/${l.id}/convert');await render();msg('Converted to Client!',true)})()">Convert</button> ` : ''}<button class="s" onclick="openCrmTimeline('lead',${l.id},'${esc(l.company).replace(/'/g, '')}')">Timeline</button>`
    ]))}</div>
    <div class="card"><h3>Clients</h3>${tbl(['Company', 'Contact', 'Status', 'Cadence', ''], clients.map((c) => [
      esc(c.company), `${esc(c.contact_name)} (${esc(c.email)})`,
      `<select onchange="guard(async()=>{await api('PUT','/clients/${c.id}',{status:this.value})})()">${['Active', 'Follow Up', 'Inactive', 'Done'].map((s) => `<option ${c.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`,
      `<select onchange="guard(async()=>{await api('PUT','/clients/${c.id}',{cadence:this.value})})()">${['Once', 'Daily', 'Weekly', 'Monthly'].map((s) => `<option ${c.cadence === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`,
      `<button class="s" onclick="openCrmTimeline('client',${c.id},'${esc(c.company).replace(/'/g, '')}')">Timeline</button>`
    ]))}</div>`;
  },

  async employees() {
    const e = await api('GET', '/employees');
    $('#view').innerHTML = `<div class="card"><h3>Add Employee</h3><div class="row">
      <input id="en" placeholder="Name"><input id="ee" placeholder="Email"><input id="ed" placeholder="Department"><input id="eg" placeholder="Designation">
      <input id="ec" type="number" placeholder="Annual CTC ₹"><select id="er"><option>employee</option><option>manager</option><option>hr</option></select>
      <button class="p" onclick="guard(async()=>{const r=await api('POST','/employees',{name:en.value,email:ee.value,department:ed.value,designation:eg.value,annual_ctc:ec.value,role:er.value});await render();msg('Created '+r.code+' — temp password: '+r.tempPassword,true)})()">Add</button>
    </div></div>
    <div class="card"><h3>Employee Directory</h3>${tbl(['Code', 'Name', 'Dept / Role', 'Annual CTC', 'Hold', 'Actions'], e.map((x) => [
      x.code, `${esc(x.name)}<br><small style="color:var(--muted)">${esc(x.email)}</small>`, `${esc(x.department || '-')} · ${badge(x.role || 'employee')}`, '₹' + x.annual_ctc,
      x.salary_hold ? badge('On-Hold', 'err') : badge('Normal', 'ok'),
      `<button class="s" onclick="const v=prompt('New Annual CTC for ${esc(x.name)}:',${x.annual_ctc});if(v)guard(async()=>{await api('POST','/employees/${x.id}/increment',{new_ctc:v});await render();msg('Increment applied',true)})()">Increment</button>
       <button class="s" onclick="guard(async()=>{await api('PUT','/employees/${x.id}',{salary_hold:${x.salary_hold ? 0 : 1}});render()})()">${x.salary_hold ? 'Release Hold' : 'Hold Salary'}</button>
       <button class="s" onclick="openLetterModal(${JSON.stringify(x).replace(/"/g, '&quot;')})">Letter / Cert</button>`
    ]))}</div>`;
  },

  async settings() {
    const [hols, logs, keys] = await Promise.all([api('GET', '/holidays'), HR() ? api('GET', '/audit') : Promise.resolve([]), ME.role === 'org_admin' ? api('GET', '/api-keys') : Promise.resolve([])]);
    $('#view').innerHTML = `<div class="cols">
      ${HR() ? `<div class="card"><h3>Country & Industry Preset (1-Click Setup)</h3>
        <div class="row"><select id="pcntry">${[['IN', 'India (₹ · PF/ESIC)'], ['UK', 'United Kingdom (£ · 28d leave)'], ['US', 'United States ($ · PTO/Sick)'], ['UAE', 'UAE (AED · 30d leave)']].map(([k, l]) => `<option value="${k}" ${(ME.org.country || 'IN') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select id="pind">${['Technology', 'Consulting & Staffing', 'Healthcare', 'Dental Practices', 'Real Estate', 'Manufacturing', 'Solar', 'Travel & Tourism'].map((x) => `<option ${(ME.org.industry || 'Technology') === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
        <button class="p" onclick="guard(async()=>{await api('POST','/settings/preset',{country:pcntry.value,industry:pind.value});await render();msg('Country & industry preset applied',true)})()">Apply Preset</button></div>
        <hr style="border:0;border-top:1px solid var(--border);margin:12px 0">
        <h3>Organization & Statutory Settings</h3>
        <div class="row"><label>Company <input id="sn" value="${esc(ME.org.name)}"></label>
        <label>Work Pattern <select id="sw">${['5-day', '6-day', 'alternate'].map((x) => `<option ${ME.org.work_pattern === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
        <div class="row"><label>Shift Start <input id="ss" type="time" value="${esc(ME.org.shift_start)}"></label><label>Shift End <input id="se" type="time" value="${esc(ME.org.shift_end)}"></label></div>
        <div class="row"><label><input id="spf" type="checkbox" ${ME.org.pf_enabled ? 'checked' : ''}> PF Enabled</label>
        <label><input id="ses" type="checkbox" ${ME.org.esic_enabled ? 'checked' : ''}> ESIC Enabled</label></div>
        <button class="p" onclick="guard(async()=>{await api('PUT','/settings',{name:sn.value,work_pattern:sw.value,shift_start:ss.value,shift_end:se.value,pf_enabled:spf.checked,esic_enabled:ses.checked});await render();msg('Settings saved',true)})()">Save Settings</button>
      </div>` : ''}
      <div class="card"><h3>Change My Password</h3>
        <div class="row"><input id="cp1" type="password" placeholder="Current password"><input id="cp2" type="password" placeholder="New password (8+ chars)">
        <button class="p" onclick="guard(async()=>{await api('POST','/change-password',{current_password:cp1.value,new_password:cp2.value});cp1.value='';cp2.value='';msg('Password updated',true)})()">Update</button></div>
        ${ME.role === 'org_admin' ? `<hr style="border:0;border-top:1px solid var(--border);margin:14px 0"><h3>Read-Only HRMS API Keys</h3>
        <p style="font-size:12px;color:var(--muted)">Call <code>GET /api/v1/directory</code> with header <code>X-API-Key: &lt;key&gt;</code></p>
        <div class="row"><input id="akn" placeholder="Key label (e.g. BI Sync)"><button class="p" onclick="guard(async()=>{const r=await api('POST','/api-keys',{name:akn.value});await render();openModal('<h3>Copy Your API Key</h3><p>This key is shown only once:</p><pre style=\\'background:#f1f5f9;padding:10px;overflow-x:auto\\'>'+r.apiKey+'</pre><button class=\\'s\\' onclick=\\'closeModal()\\'>Close</button>')})()">Generate Key</button></div>
        ${tbl(['Name', 'Prefix', 'Status', ''], keys.map((k) => [esc(k.name), `<code>${esc(k.key_prefix)}...</code>`, badge(k.active ? 'Active' : 'Revoked', k.active ? 'ok' : 'err'), k.active ? `<button class="d" onclick="guard(async()=>{await api('DELETE','/api-keys/${k.id}');render()})()">Revoke</button>` : '']))}` : ''}
      </div>
    </div>
    <div class="card"><h3>Holiday Calendar</h3>
      ${HR() ? `<div class="row"><input id="hd" type="date"><input id="hn" placeholder="Holiday name"><button class="p" onclick="guard(async()=>{await api('POST','/holidays',{day:hd.value,name:hn.value});render()})()">Add Holiday</button></div>` : ''}
      ${tbl(['Date', 'Holiday', ''], hols.map((h) => [h.day, esc(h.name), HR() ? `<button class="d" onclick="guard(async()=>{await api('DELETE','/holidays/${h.id}');render()})()">Delete</button>` : '']))}
    </div>
    ${HR() ? `<div class="card"><h3>Audit Trail</h3>${tbl(['Time', 'Module', 'Action', 'Details'], logs.map((a) => [a.at, badge(a.module || 'core', 'info'), esc(a.action), esc(a.detail)]))}</div>` : ''}`;
  },

  async support() {
    const [tks, concs] = await Promise.all([api('GET', '/tickets'), api('GET', '/concerns')]);
    $('#view').innerHTML = `<div class="cols">
      <div class="card"><h3>Raise Support Ticket</h3><div class="row">
        <input id="ts" placeholder="Subject"><select id="tp"><option>Medium</option><option>High</option><option>Critical</option><option>Low</option></select>
        <input id="td" placeholder="Describe issue..." style="flex:1">
        <button class="p" onclick="guard(async()=>{await api('POST','/tickets',{subject:ts.value,priority:tp.value,description:td.value});await render();msg('Ticket created',true)})()">Submit</button>
      </div>${tbl(['Subject', 'Priority', 'Status', ''], tks.map((t) => [
        `<b>${esc(t.subject)}</b><br><small style="color:var(--muted)">${esc(t.description)}</small>`, badge(t.priority, t.priority === 'Critical' ? 'err' : 'warn'), badge(t.status, t.status === 'Resolved' ? 'ok' : 'info'),
        HR() && t.status !== 'Resolved' ? `<button class="p" onclick="guard(async()=>{await api('PUT','/tickets/${t.id}',{status:'Resolved'});render()})()">Resolve</button>` : ''
      ]))}</div>
      <div class="card"><h3>Confidential Workplace Concerns</h3>
        <p style="font-size:12px;color:var(--muted);margin-top:-6px">Routed privately to HR / Admin case handlers.</p>
        <div class="row"><select id="ccat"><option>Workplace</option><option>Harassment</option><option>Safety</option><option>Ethics</option></select>
        <label style="font-size:12px"><input id="canon" type="checkbox" checked> Submit anonymously</label></div>
        <textarea id="cdet" placeholder="Describe your concern confidentially..."></textarea>
        <button class="p" style="margin-top:6px" onclick="guard(async()=>{await api('POST','/concerns',{category:ccat.value,anonymous:canon.checked,details:cdet.value});await render();msg('Confidential concern logged',true)})()">Submit Concern</button>
        <div style="margin-top:12px">${tbl(['Category', 'Details', 'Status', ''], concs.map((c) => [
          badge(c.category, 'warn') + (c.anonymous ? ' ' + badge('Anon') : ''), esc(c.details), badge(c.status, c.status === 'Resolved' ? 'ok' : 'info'),
          HR() && c.status !== 'Resolved' ? `<button class="s" onclick="guard(async()=>{await api('PUT','/concerns/${c.id}',{status:'Resolved'});render()})()">Resolve</button>` : ''
        ]))}</div>
      </div>
    </div>`;
  },
};

async function openTaskComments(taskId, title) {
  const cs = await api('GET', `/tasks/${taskId}/comments`);
  openModal(`<h3>Comments — ${esc(title)}</h3>
    <div style="margin-bottom:10px">${cs.length ? cs.map((c) => `<div class="chat-msg"><b>${esc(c.author_name)}</b> <small style="color:var(--muted)">${c.created_at}</small><div>${esc(c.body)}</div></div>`).join('') : '<p style="color:var(--muted)">No comments yet.</p>'}</div>
    <div class="row"><input id="tcm" placeholder="Add comment..." style="flex:1"><button class="p" onclick="guard(async()=>{await api('POST','/tasks/${taskId}/comments',{body:tcm.value});openTaskComments(${taskId},'${esc(title).replace(/'/g, '')}')})()">Post</button><button class="s" onclick="closeModal()">Close</button></div>`);
}

async function openCrmTimeline(type, id, name) {
  const items = await api('GET', `/crm/interactions/${type}/${id}`);
  openModal(`<h3>Interactions — ${esc(name)}</h3>
    <div class="row"><select id="ik"><option>Call</option><option>Meeting</option><option>Email</option><option>Follow-up</option><option>Note</option></select>
      <input id="is" placeholder="Summary" style="flex:1"><input id="if" type="date" title="Next follow-up">
      <button class="p" onclick="guard(async()=>{await api('POST','/crm/interactions',{entity_type:'${type}',entity_id:${id},kind:ik.value,summary:is.value,next_followup:if.value});openCrmTimeline('${type}',${id},'${esc(name).replace(/'/g, '')}')})()">Log</button>
    </div>
    ${tbl(['Kind', 'Summary', 'Next Follow-up', 'By'], items.map((x) => [badge(x.kind, 'info'), esc(x.summary), x.next_followup || '-', esc(x.user_name)]))}
    <div style="margin-top:10px"><button class="s" onclick="closeModal()">Close</button></div>`);
}

async function importLeadsCsv(file) {
  if (!file) return;
  const text = await file.text();
  const lines = text.trim().split(/\r?\n/).map((l) => l.split(',').map((v) => v.trim().replace(/^"|"$/g, '')));
  if (lines.length < 2) return msg('CSV needs header + at least 1 row (company,contact_name,email,phone,budget)', false);
  const hdr = lines[0].map((h) => h.toLowerCase());
  const rows = lines.slice(1).map((cols) => Object.fromEntries(hdr.map((h, i) => [h, cols[i] || ''])));
  const r = await api('POST', '/leads/import', { rows });
  await render(); msg(`Imported ${r.imported} leads from CSV`, true);
}

function openCertModal(courseTitle, serial, completedAt) {
  openModal(`<div class="no-print row"><button class="p" onclick="window.print()">Print / Save PDF</button><button class="s" onclick="closeModal()">Close</button></div>
    <div style="border:3px double var(--accent);padding:26px;border-radius:12px;text-align:center;margin-top:8px">
      <div class="pill" style="margin-bottom:10px"><span class="dot"></span>Konnect HRM Learning Certificate</div>
      <h2 style="margin:6px 0">Certificate of Completion</h2>
      <p>This certifies that <b>${esc(ME.employee?.name)}</b> has successfully completed</p>
      <h3 style="color:var(--accent)">${esc(courseTitle)}</h3>
      <p style="font-size:12px;color:var(--muted)">Organization: ${esc(ME.org.name)} · Date: ${esc((completedAt || '').slice(0, 10))} · Serial: <b>${esc(serial)}</b></p>
    </div>`);
}

function openLetterModal(emp) {
  const cur = ME.org.currency || '₹', dt = new Date().toISOString().slice(0, 10);
  openModal(`<div class="no-print row"><button class="p" onclick="window.print()">Print / Save PDF</button><button class="s" onclick="closeModal()">Close</button></div>
    <div style="border:1px solid var(--border);padding:20px;border-radius:8px;margin-top:8px">
      <h2 style="margin-top:0">${esc(ME.org.name)}</h2>
      <p style="color:var(--muted);font-size:12px">Date: ${dt} · Ref: ${esc(emp.code)}/OFFER</p>
      <h3>Offer & Employment Confirmation Letter</h3>
      <p>Dear <b>${esc(emp.name)}</b>,</p>
      <p>We are pleased to confirm your employment with <b>${esc(ME.org.name)}</b> as <b>${esc(emp.designation || 'Associate')}</b> in the <b>${esc(emp.department || 'General')}</b> department, effective <b>${esc(emp.doj || dt)}</b>.</p>
      <p>Your annual Cost to Company (CTC) is <b>${cur}${emp.annual_ctc}</b>, subject to applicable statutory deductions and company policies.</p>
      <p style="margin-top:28px">Sincerely,<br><b>HR Department, ${esc(ME.org.name)}</b></p>
    </div>`);
}

render();
