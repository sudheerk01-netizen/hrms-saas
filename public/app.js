const $ = (s) => document.querySelector(s);
let T = localStorage.t || null, ME = null, TAB = 'dashboard', ACTIVE_CH = null;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HR = () => ME && ['org_admin', 'hr'].includes(ME.role);
const MGR = () => ME && ['org_admin', 'hr', 'manager'].includes(ME.role);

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
    $('#app').innerHTML = `<div class="card auth"><h2>Careers at ${esc(org.name)}</h2><div id="msg" class="msg"></div>
      <input id="cn" placeholder="Full name"><input id="ce" placeholder="Email"><input id="cp" placeholder="Phone">
      <input id="cr" placeholder="Role applying for"><input id="cu" placeholder="Resume / LinkedIn URL">
      <textarea id="cno" placeholder="Short note"></textarea><br><br>
      <button class="p" onclick="guard(submitApplication)(${org.id})">Submit Application</button></div>`;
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
  $('#app').innerHTML = `<div class="card auth"><h2>HRMS Cloud</h2>
    <p style="color:var(--muted);font-size:13px;margin-top:-6px">Workforce, Attendance, Payroll, Tasks, Chat & CRM</p>
    <div id="msg" class="msg"></div>
    ${signup ? '<input name="company" placeholder="Company name"><input name="name" placeholder="Your full name">' : ''}
    <input name="email" placeholder="Work email"><input name="password" type="password" placeholder="Password (8+ chars)">
    <button class="p" style="width:100%" onclick="guard(authForm)('${signup ? 'signup' : 'login'}')">${signup ? 'Create Free Workspace' : 'Sign In'}</button>
    <p style="font-size:13px;text-align:center"><a href="#" onclick="authView(${!signup});return false">${signup ? 'Already have an account? Sign in' : 'New company? Create workspace'}</a></p></div>`;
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
async function submitPunch(action, selfie) {
  const r = await api('POST', '/attendance/' + action, { selfie });
  await render();
  msg(action === 'check-in' ? (r.is_late ? 'Checked in (marked Late based on shift start)' : 'Checked in on time') : 'Checked out successfully', true);
}

// Navigation structure (TrackHabit-inspired Overview + Work groups)
const NAV = [
  { grp: 'Overview', items: [['dashboard', 'Dashboard'], ['attendance', 'Attendance'], ['leaves', 'Leaves'], ['chat', 'Chat & Notices']] },
  { grp: 'Work', items: [['tasks', 'Projects & Tasks'], ['daily', 'Daily Work'], ['payroll', 'Payroll'], ['recruitment', 'Recruitment', () => MGR()], ['crm', 'CRM (Leads & Clients)'], ['employees', 'Employees', () => HR()], ['settings', 'Admin & Audit'], ['support', 'Support']] },
];

async function render() {
  const m = location.pathname.match(/^\/careers\/(\d+)/);
  if (m) return careerView(m[1]);
  if (!T) return authView(false);
  try { ME = await api('GET', '/me'); } catch { return authView(false); }
  const navHtml = NAV.map((g) => {
    const btns = g.items.filter((i) => !i[2] || i[2]()).map(([id, lbl]) => `<button class="${TAB === id ? 'on' : ''}" onclick="TAB='${id}';render()">${lbl}</button>`).join('');
    return btns ? `<div class="grp">${g.grp}</div>${btns}` : '';
  }).join('');
  $('#app').innerHTML = `<div class="shell">
    <aside id="side">
      <div class="brand">${esc(ME.org.name)}<small>${esc(ME.org.plan)} · ${esc(ME.role)}</small></div>
      ${navHtml}
      <div class="foot"><div>${esc(ME.employee?.name)}</div><button onclick="logout()" style="padding:6px 0;color:#f87171">Logout</button></div>
    </aside>
    <div class="main">
      <div class="topbar"><div class="row" style="margin:0"><button class="mob-btn" onclick="$('#side').classList.toggle('open')">☰</button><h1>${esc(TAB)}</h1></div>
      <div style="font-size:12px;color:var(--muted)">Shift: ${esc(ME.org.shift_start)}–${esc(ME.org.shift_end)} (${esc(ME.org.work_pattern)})</div></div>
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
    $('#view').innerHTML = `<div class="grid">
      ${[['Active Employees', d.totalEmployees], ['Present Today', d.presentToday], ['Late Today', d.lateToday], ['Pending Leaves', d.pendingLeaves], ['Open Tasks', d.openTasks], ['Active Leads', d.activeLeads], ['Monthly CTC (₹)', d.monthlyCtc]]
        .map(([k, v]) => `<div class="stat-card"><div class="lbl">${k}</div><div class="val">${esc(v)}</div></div>`).join('')}
    </div>
    <div class="cols">
      <div class="card"><h3>Company Announcements</h3>${d.announcements.length ? d.announcements.map((a) => `<div style="margin-bottom:10px;border-bottom:1px solid var(--border);padding-bottom:8px"><b>${esc(a.title)}</b> <small style="color:var(--muted)">by ${esc(a.author_name)}</small><div style="font-size:13px">${esc(a.body)}</div></div>`).join('') : '<p style="color:var(--muted);font-size:13px">No announcements yet.</p>'}</div>
      <div class="card"><h3>Upcoming Holidays & Departments</h3>
        ${tbl(['Date', 'Holiday'], d.upcomingHolidays.map((h) => [h.day, esc(h.name)]))}
        <div style="margin-top:12px">${tbl(['Department', 'Headcount'], d.byDepartment.map((x) => [esc(x.department || 'Unassigned'), x.count]))}</div>
      </div>
    </div>`;
  },

  async attendance() {
    const rows = await api('GET', '/attendance');
    window._attRows = rows;
    $('#view').innerHTML = `<div class="card"><h3>Face Attendance & Break Tracker</h3>
      <div class="row">
        <button class="p" onclick="captureSelfie('check-in')">Check In (Face)</button>
        <button class="s" onclick="guard(async()=>{await api('POST','/attendance/break-start');await render();msg('Break started',true)})()">Start Break</button>
        <button class="s" onclick="guard(async()=>{const r=await api('POST','/attendance/break-end');await render();msg('Break ended (+'+r.added_mins+'m)',true)})()">End Break</button>
        <button class="p" onclick="captureSelfie('check-out')">Check Out (Face)</button>
        <button class="s" onclick="downloadCsv('attendance.csv',[['Employee','Day','Status','In','Out','Break(m)'],...window._attRows.map(x=>[x.name,x.day,x.status,x.check_in||'',x.check_out||'',x.break_mins||0])])">Export CSV</button>
      </div></div>
      <div class="card"><h3>Attendance Sheet</h3>${tbl(['Employee', 'Day', 'Status', 'In', 'Out', 'Break', 'Net Hrs', 'Selfie'], rows.map((x) => {
        const net = x.check_in && x.check_out ? Math.max(0, ((new Date(x.check_out) - new Date(x.check_in)) / 3600000) - (x.break_mins || 0) / 60).toFixed(2) + 'h' : '-';
        return [esc(x.name), x.day, badge(x.is_late ? 'Late' : 'Present', x.is_late ? 'warn' : 'ok'),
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
    const p = await api('GET', '/payslips'); window._slips = p;
    $('#view').innerHTML = (HR() ? `<div class="card"><h3>Dual-Mode Payroll Engine</h3><div class="row">
      <input id="pm" type="month" value="${new Date().toISOString().slice(0, 7)}">
      <select id="pmode"><option value="leave" ${ME.org.payroll_mode === 'leave' ? 'selected' : ''}>Leave-Based (LWP only)</option><option value="attendance" ${ME.org.payroll_mode === 'attendance' ? 'selected' : ''}>Attendance-Based (Punch sync)</option></select>
      <button class="p" onclick="guard(async()=>{const r=await api('POST','/payroll/run',{month:pm.value,mode:pmode.value});await render();msg('Processed '+r.processed+' payslips ('+r.mode+' mode)',true)})()">Run / Recalculate</button>
      <button class="s" onclick="guard(async()=>{await api('POST','/payroll/lock',{month:pm.value,locked:true});await render();msg('Month locked',true)})()">Finalize / Lock</button>
      <button class="s" onclick="guard(async()=>{await api('POST','/payroll/lock',{month:pm.value,locked:false});await render();msg('Month unlocked',true)})()">Unlock</button>
    </div><small style="color:var(--muted)">Statutory toggles: PF=${ME.org.pf_enabled ? 'ON' : 'OFF'}, ESIC=${ME.org.esic_enabled ? 'ON' : 'OFF'} (change in Admin & Audit)</small></div>` : '') +
      `<div class="card"><h3>Payslips</h3>${tbl(['Month', 'Employee', 'Mode', 'Gross', 'PF', 'ESIC', 'PT', 'Net', 'LOP', 'Status', ''], p.map((x, i) => [
        x.month, esc(x.name), badge(x.data.mode || 'leave', 'info'), x.data.earnings.gross, x.data.deductions.employeePF, x.data.deductions.esic || 0,
        x.data.deductions.professionalTax, `<b>₹${x.data.net}</b>`, x.data.lopDays,
        (x.locked ? badge('Locked', 'ok') : badge('Draft', 'warn')) + (x.on_hold ? ' ' + badge('On-Hold', 'err') : ''),
        `<button class="s" onclick="showPayslipModal(window._slips[${i}])">Slip / Print</button>`
      ]))}</div>`;
  },

  async tasks() {
    const [projs, tasks, emps, rems] = await Promise.all([api('GET', '/projects'), api('GET', '/tasks'), api('GET', '/employees'), api('GET', '/reminders')]);
    $('#view').innerHTML = `<div class="cols">
      <div class="card"><h3>Projects</h3><div class="row">
        <input id="pn" placeholder="Project name"><input id="pc" placeholder="Client"><input id="pd" type="date">
        <button class="p" onclick="guard(async()=>{await api('POST','/projects',{name:pn.value,client_name:pc.value,target_date:pd.value});render()})()">Add</button>
      </div>${tbl(['Name', 'Client', 'Status', 'Target'], projs.map((p) => [esc(p.name), esc(p.client_name || '-'),
        `<select onchange="guard(async()=>{await api('PUT','/projects/${p.id}',{status:this.value})})()">${['Running', 'In Progress', 'Completed'].map((s) => `<option ${p.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`, p.target_date || '-']))}</div>
      <div class="card"><h3>Reminders & Follow-ups</h3><div class="row">
        <input id="rmt" placeholder="Reminder title"><input id="rmd" type="date">
        <button class="p" onclick="guard(async()=>{await api('POST','/reminders',{title:rmt.value,due_at:rmd.value});render()})()">Add</button>
      </div>${tbl(['Title', 'Due', 'Status', ''], rems.map((r) => [esc(r.title), r.due_at, badge(r.status, r.status === 'Completed' ? 'ok' : 'warn'),
        r.status !== 'Completed' ? `<button class="s" onclick="guard(async()=>{await api('PUT','/reminders/${r.id}',{status:'Completed'});render()})()">Done</button>` : '']))}</div>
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
    <div class="card"><h3>Candidate Pipeline</h3>${tbl(['Name', 'Email', 'Role', 'Interview', 'Status', 'Notes'], cands.map((c) => [
      esc(c.name), esc(c.email), esc(c.role_applied || '-'), esc(c.interview_at || '-'),
      HR() ? `<select onchange="guard(async()=>{await api('PUT','/candidates/${c.id}',{status:this.value});msg('Status updated',true)})()">${['Applied', 'Interview Scheduled', 'Document Verified', 'Hired', 'Not Selected'].map((s) => `<option ${c.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>` : badge(c.status),
      esc(c.notes || '-')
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
       <button class="s" onclick="guard(async()=>{await api('PUT','/employees/${x.id}',{salary_hold:${x.salary_hold ? 0 : 1}});render()})()">${x.salary_hold ? 'Release Hold' : 'Hold Salary'}</button>`
    ]))}</div>`;
  },

  async settings() {
    const [hols, logs] = await Promise.all([api('GET', '/holidays'), HR() ? api('GET', '/audit') : Promise.resolve([])]);
    $('#view').innerHTML = `<div class="cols">
      ${HR() ? `<div class="card"><h3>Organization & Statutory Settings</h3>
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
      </div>
    </div>
    <div class="card"><h3>Holiday Calendar</h3>
      ${HR() ? `<div class="row"><input id="hd" type="date"><input id="hn" placeholder="Holiday name"><button class="p" onclick="guard(async()=>{await api('POST','/holidays',{day:hd.value,name:hn.value});render()})()">Add Holiday</button></div>` : ''}
      ${tbl(['Date', 'Holiday', ''], hols.map((h) => [h.day, esc(h.name), HR() ? `<button class="d" onclick="guard(async()=>{await api('DELETE','/holidays/${h.id}');render()})()">Delete</button>` : '']))}
    </div>
    ${HR() ? `<div class="card"><h3>Audit Trail</h3>${tbl(['Time', 'Module', 'Action', 'Details'], logs.map((a) => [a.at, badge(a.module || 'core', 'info'), esc(a.action), esc(a.detail)]))}</div>` : ''}`;
  },

  async support() {
    const tks = await api('GET', '/tickets');
    $('#view').innerHTML = `<div class="card"><h3>Raise Support Ticket</h3><div class="row">
      <input id="ts" placeholder="Subject"><select id="tp"><option>Medium</option><option>High</option><option>Critical</option><option>Low</option></select>
      <input id="td" placeholder="Describe issue..." style="flex:1">
      <button class="p" onclick="guard(async()=>{await api('POST','/tickets',{subject:ts.value,priority:tp.value,description:td.value});await render();msg('Ticket created',true)})()">Submit</button>
    </div></div>
    <div class="card"><h3>Tickets</h3>${tbl(['Subject', 'By', 'Priority', 'Status', 'Description', ''], tks.map((t) => [
      `<b>${esc(t.subject)}</b>`, esc(t.author_name), badge(t.priority, t.priority === 'Critical' ? 'err' : 'warn'), badge(t.status, t.status === 'Resolved' ? 'ok' : 'info'), esc(t.description),
      HR() && t.status !== 'Resolved' ? `<button class="p" onclick="guard(async()=>{await api('PUT','/tickets/${t.id}',{status:'Resolved'});render()})()">Resolve</button>` : ''
    ]))}</div>`;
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

render();
