// Run: node test.js  (uses an in-memory SQLite DB and random port)
process.env.DB_FILE = ':memory:';
const assert = require('assert');
const { server, computePayslip } = require('./server');

server.listen(0, async () => {
  const base = 'http://localhost:' + server.address().port + '/api';
  const call = async (m, p, b, t) => {
    const h = { 'Content-Type': 'application/json' };
    if (t) h.Authorization = 'Bearer ' + t;
    const r = await fetch(base + p, { method: m, headers: h, body: b ? JSON.stringify(b) : undefined });
    return { s: r.status, j: await r.json() };
  };
  let pass = 0;
  const ok = (c, n) => { assert(c, n); pass++; console.log('ok -', n); };

  try {
    // 1. Multi-tenant auth & password change
    const A = (await call('POST', '/signup', { company: 'Acme', name: 'Ann', email: 'ann@a.com', password: 'password1' })).j.token;
    const B = (await call('POST', '/signup', { company: 'Beta', name: 'Bob', email: 'bob@b.com', password: 'password1' })).j.token;
    ok(A && B, 'two tenants sign up');
    ok((await call('POST', '/signup', { company: 'X', name: 'x', email: 'ann@a.com', password: 'password1' })).s === 400, 'duplicate email rejected');
    ok((await call('POST', '/login', { email: 'ann@a.com', password: 'wrong' })).s === 401, 'bad login rejected');

    // 2. Employees & salary increment
    const e = await call('POST', '/employees', { name: 'Emp One', email: 'e1@a.com', annual_ctc: 600000, department: 'IT' }, A);
    ok(e.j.code === 'EMP002', 'employee created');
    const E = (await call('POST', '/login', { email: 'e1@a.com', password: e.j.tempPassword })).j.token;
    ok((await call('POST', '/change-password', { current_password: e.j.tempPassword, new_password: 'newpassword1' }, E)).s === 200, 'password changed');
    ok((await call('POST', '/employees', { name: 'n', email: 'n@a.com' }, E)).s === 400, 'employee cannot create employees');
    ok((await call('GET', '/employees', null, B)).j.length === 1, 'tenant B cannot see tenant A employees');
    ok((await call('POST', `/employees/${e.j.id}/increment`, { new_ctc: 720000 }, A)).j.new_ctc === 720000, 'salary increment applied');

    // 3. Attendance (selfie + breaks)
    ok((await call('POST', '/attendance/check-in', { selfie: 'data:image/jpeg;base64,abc' }, E)).s === 200, 'check-in with selfie');
    ok((await call('POST', '/attendance/break-start', null, E)).s === 200, 'break started');
    ok((await call('POST', '/attendance/break-end', null, E)).j.total_break_mins >= 1, 'break ended');
    ok((await call('POST', '/attendance/check-out', null, E)).s === 200, 'check-out');

    // 4. Leaves (half-day, balances, comp-off, approval)
    const l = await call('POST', '/leaves', { type: 'unpaid', from_date: '2026-11-02', to_date: '2026-11-04' }, E);
    ok(l.j.days === 3, 'unpaid leave applied');
    const lh = await call('POST', '/leaves', { type: 'casual', from_date: '2026-11-10', to_date: '2026-11-10', half_day: true }, E);
    ok(lh.j.days === 0.5, 'half-day leave applied');
    ok((await call('POST', `/leaves/${l.j.id}/decision`, { decision: 'approved' }, E)).s === 400, 'cannot self-approve');
    ok((await call('POST', `/leaves/${l.j.id}/decision`, { decision: 'approved' }, B)).s === 404, 'other tenant cannot approve');
    ok((await call('POST', `/leaves/${l.j.id}/decision`, { decision: 'approved' }, A)).s === 200, 'admin approves unpaid leave');
    ok((await call('POST', '/leaves/credit', { emp_id: e.j.id, days: 1.5, reason: 'Weekend release' }, A)).s === 200, 'comp-off credited');
    ok((await call('GET', '/leaves/balance', null, E)).j.compOff === 1.5, 'leave balance reflects comp-off');

    // 5. Settings, Holidays & Dual-mode Payroll + Lock
    ok((await call('PUT', '/settings', { esic_enabled: true, pf_enabled: true, work_pattern: '6-day' }, A)).s === 200, 'org settings updated');
    ok((await call('POST', '/holidays', { day: '2026-11-15', name: 'Founder Day' }, A)).s === 200, 'holiday added');
    ok((await call('POST', '/payroll/run', { month: '2026-11', mode: 'leave' }, A)).j.processed === 2, 'leave-based payroll run');
    ok((await call('POST', '/payroll/lock', { month: '2026-11', locked: true }, A)).j.locked === true, 'payroll month locked');
    ok((await call('POST', '/payroll/run', { month: '2026-11', mode: 'leave' }, A)).s === 400, 'locked payroll blocks rerun');
    ok((await call('POST', '/payroll/lock', { month: '2026-11', locked: false }, A)).j.locked === false, 'payroll unlocked');
    ok((await call('POST', '/payroll/run', { month: '2026-11', mode: 'attendance' }, A)).j.mode === 'attendance', 'attendance-based payroll run');
    const esicSlip = computePayslip({ annual_ctc: 216000 }, '2026-11', 0, 30, { pfEnabled: true, esicEnabled: true });
    ok(esicSlip.deductions.esic > 0, 'ESIC calculated under cap');

    // 6. Projects, Tasks with Dependencies, Comments & Daily Work
    const proj = await call('POST', '/projects', { name: 'Portal Revamp', client_name: 'Globex' }, A);
    const t1 = await call('POST', '/tasks', { project_id: proj.j.id, title: 'Design DB', assignee_id: e.j.id }, A);
    const t2 = await call('POST', '/tasks', { project_id: proj.j.id, title: 'Build API', assignee_id: e.j.id, depends_on_id: t1.j.id }, A);
    ok((await call('PUT', `/tasks/${t2.j.id}`, { status: 'In Progress' }, E)).s === 400, 'dependent task blocked until upstream done');
    ok((await call('PUT', `/tasks/${t1.j.id}`, { status: 'Done' }, E)).s === 200, 'upstream task completed');
    ok((await call('PUT', `/tasks/${t2.j.id}`, { status: 'In Progress' }, E)).s === 200, 'dependent task unblocked');
    ok((await call('POST', `/tasks/${t2.j.id}/comments`, { body: 'Working on endpoints' }, E)).j.id > 0, 'task comment added');
    ok((await call('POST', '/daily-work', { project_id: proj.j.id, title: 'API endpoints', hours: 4.5 }, E)).j.id > 0, 'daily work logged');

    // 7. Recruitment & Public Career Page
    const orgA = (await call('GET', '/me', null, A)).j.org.id;
    ok((await call('POST', `/public/apply/${orgA}`, { name: 'Jane Dev', email: 'jane@dev.com', role_applied: 'Backend Eng' })).j.ok, 'public career application submitted');
    ok((await call('GET', '/candidates', null, A)).j.length === 1, 'HR sees public applicant');
    ok((await call('GET', '/candidates', null, B)).j.length === 0, 'tenant B cannot see tenant A candidates');

    // 8. Chat & Announcements
    ok((await call('POST', '/announcements', { title: 'Townhall', body: 'Friday 4 PM' }, A)).j.id > 0, 'announcement posted');
    const chs = (await call('GET', '/chat/channels', null, E)).j;
    ok(chs.length >= 1, 'default #general chat channel exists');
    ok((await call('POST', `/chat/channels/${chs[0].id}/messages`, { body: 'Hello team!' }, E)).j.id > 0, 'chat message sent');
    ok((await call('GET', `/chat/channels/${chs[0].id}/messages`, null, B)).s === 404, 'tenant B cannot read tenant A chat');

    // 9. CRM (Leads, CSV import, 1-click Convert, Interactions)
    const lead = await call('POST', '/leads', { company: 'Initech', contact_name: 'Bill', email: 'bill@initech.com', budget: 150000 }, A);
    ok((await call('POST', '/leads/import', { rows: [{ company: 'Hooli', contact_name: 'Gavin', budget: 50000 }] }, A)).j.imported === 1, 'CSV lead import works');
    const conv = await call('POST', `/leads/${lead.j.id}/convert`, null, A);
    ok(conv.j.client_id > 0, '1-click lead-to-client conversion');
    ok((await call('POST', '/crm/interactions', { entity_type: 'client', entity_id: conv.j.client_id, kind: 'Call', summary: 'Kickoff call' }, A)).j.id > 0, 'CRM interaction logged');
    ok((await call('GET', '/crm/summary', null, A)).j.wonLeads === 1, 'CRM summary reflects won deal');
    ok((await call('GET', '/clients', null, B)).j.length === 0, 'tenant B cannot see tenant A clients');

    // 10. Support Tickets & Audit Trail
    const tk = await call('POST', '/tickets', { subject: 'Payslip query', description: 'Check HRA', priority: 'High' }, E);
    ok((await call('PUT', `/tickets/${tk.j.id}`, { status: 'Resolved' }, A)).s === 200, 'support ticket resolved');
    ok((await call('GET', '/audit', null, A)).j.length >= 5, 'audit trail populated');

    console.log(`\nAll ${pass} checks passed`);
  } catch (err) {
    console.error('FAIL', err.message);
    process.exitCode = 1;
  }
  server.close();
});
