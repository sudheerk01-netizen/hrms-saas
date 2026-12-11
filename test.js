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

    // 11. Geofenced Attendance Location
    ok((await call('POST', '/locations', { name: 'HQ Hyderabad', lat: 17.385, lng: 78.4867, radius_m: 300 }, A)).j.id > 0, 'geofence site created');
    const ci = await call('POST', '/attendance/check-in', { lat: 17.3851, lng: 78.4868 }, A);
    ok(ci.j.in_geofence === true && ci.j.location_name === 'HQ Hyderabad', 'geofenced check-in verified inside radius');

    // 12. 1-Click Hire -> Employee + 6-Stage Onboarding
    const candsA = (await call('GET', '/candidates', null, A)).j;
    const hired = await call('POST', `/candidates/${candsA[0].id}/hire`, { annual_ctc: 900000, department: 'Engineering' }, A);
    ok(hired.j.employee_id > 0 && hired.j.code === 'EMP003', '1-click hire created employee');
    const obs = (await call('GET', '/onboarding', null, A)).j;
    ok(obs.length === 1 && obs[0].stage === 'Invite Sent', 'onboarding card auto-created');
    ok((await call('PUT', `/onboarding/${obs[0].id}`, { stage: 'Buddy Paired', health_submitted: true, id_verified: true }, A)).s === 200, 'onboarding stage updated');

    // 13. Goals/OKRs, Peer Kudos & Pulse Surveys
    const goal = await call('POST', '/goals', { emp_id: e.j.id, title: 'Ship v2 API', quarter: 'Q2' }, A);
    ok((await call('PUT', `/goals/${goal.j.id}`, { progress: 75, self_rating: 4, manager_rating: 5 }, A)).s === 200, 'goal progress & ratings updated');
    ok((await call('POST', '/kudos', { to_emp_id: e.j.id, badge: 'Star Performer', message: 'Great release!' }, A)).j.id > 0, 'peer kudos sent');
    const surv = await call('POST', '/surveys', { question: 'How happy are you this week?' }, A);
    ok((await call('POST', `/surveys/${surv.j.id}/respond`, { score: 2 }, E)).s === 200, 'pulse survey response saved');

    // 14. Workforce Analytics (Bradford Factor & Explainable Attrition Risk)
    const wf = (await call('GET', '/analytics/workforce', null, A)).j;
    const empRow = wf.find((r) => r.id === e.j.id);
    ok(empRow && empRow.bradford >= 3 && empRow.reasons.length > 0, 'Bradford Factor & explainable attrition risk computed');

    // 15. Compliance Expiry Register, CPD Hours & Policy Library
    ok((await call('POST', '/compliance', { emp_id: e.j.id, doc_type: 'ISO Safety Cert', expiry_date: '2020-01-01' }, A)).j.id > 0, 'compliance doc added');
    ok((await call('GET', '/compliance', null, A)).j[0].alert === 'Expired', 'expired compliance doc flagged');
    ok((await call('POST', '/cpd', { topic: 'Security Fundamentals', hours: 3 }, E)).j.id > 0, 'CPD hours logged');
    ok((await call('POST', '/policies', { title: 'Remote Work Policy', category: 'HR', content: 'Hybrid 3 days/week' }, A)).j.id > 0, 'policy published');

    // 16. Expenses, Loans & Confidential Concerns
    const exp = await call('POST', '/expenses', { category: 'Travel', amount: 2500, note: 'Client visit' }, E);
    ok((await call('POST', `/expenses/${exp.j.id}/decision`, { decision: 'approved' }, A)).s === 200, 'expense approved');
    ok((await call('POST', '/loans', { emp_id: e.j.id, amount: 60000, emi_months: 6 }, A)).j.monthly_emi === 10000, 'salary loan EMI computed');
    ok((await call('POST', '/concerns', { category: 'Workplace', anonymous: true, details: 'Need better ergonomics' }, E)).j.id > 0, 'anonymous concern submitted');
    ok((await call('GET', '/concerns', null, A)).j[0].reporter_emp_id === null, 'anonymous concern hides reporter ID from HR');

    // 17. Country Preset & Read-Only Tenant API Keys
    ok((await call('POST', '/settings/preset', { country: 'UK', industry: 'Healthcare' }, A)).j.preset.currency === '£', 'UK country preset applied');
    const ak = await call('POST', '/api-keys', { name: 'External BI' }, A);
    ok(ak.j.apiKey && ak.j.apiKey.startsWith('hrms_ro_'), 'read-only API key generated');
    const dirRes = await fetch(base + '/v1/directory', { headers: { 'X-API-Key': ak.j.apiKey } });
    const dirJson = await dirRes.json();
    ok(dirRes.status === 200 && dirJson.employees.length === 3, 'read-only API key fetches tenant directory');
    ok((await call('DELETE', `/api-keys/${ak.j.id}`, null, A)).s === 200, 'API key revoked');
    const revRes = await fetch(base + '/v1/directory', { headers: { 'X-API-Key': ak.j.apiKey } });
    ok(revRes.status === 401, 'revoked API key rejected');

    // 18. Shifts & Roster
    const sh = await call('POST', '/shifts', { name: 'General', start_time: '09:00', end_time: '18:00', days: 'Mon-Fri' }, A);
    ok(sh.j.id > 0, 'shift template created');
    ok((await call('POST', '/roster', { emp_id: e.j.id, shift_id: sh.j.id, week_start: '2026-12-14' }, A)).j.id > 0, 'employee assigned to shift roster');

    // 19. LMS Courses, Auto-Scored Quiz & Certificate
    const crs = await call('POST', '/courses', { title: 'Data Privacy 101', category: 'Compliance', content: 'Always lock screens.', quiz_question: 'Lock screens? (yes/no)', quiz_answer: 'yes' }, A);
    ok((await call('POST', `/courses/${crs.j.id}/complete`, { answer: 'no' }, E)).s === 400, 'wrong quiz answer rejected');
    const comp = await call('POST', `/courses/${crs.j.id}/complete`, { answer: 'yes' }, E);
    ok(comp.s === 200 && comp.j.cert_serial.startsWith('KH-'), 'course completed & certificate issued');

    // 20. E-Sign & Document Vault
    const es = await call('POST', '/esign', { emp_id: e.j.id, title: 'NDA Agreement', body: 'Confidentiality terms...' }, A);
    ok((await call('POST', `/esign/${es.j.id}/sign`, { signature_name: 'Ann' }, A)).s === 400, 'only assigned recipient can sign');
    ok((await call('POST', `/esign/${es.j.id}/sign`, { signature_name: 'Emp One' }, E)).s === 200, 'recipient digitally signed document');
    ok((await call('POST', '/vault', { folder: 'HR', title: 'Salary Band Sheet', visibility: 'hr', content: 'Confidential' }, A)).j.id > 0, 'HR-only vault item stored');
    ok((await call('POST', '/vault', { folder: 'SOP', title: 'Handbook', visibility: 'all', content: 'Welcome!' }, A)).j.id > 0, 'public vault item stored');
    ok((await call('GET', '/vault', null, E)).j.length === 1, 'employee sees only all-staff vault items');

    // 21. Task Templates & Full & Final (FnF) Settlement
    const tpl = await call('POST', '/task-templates', { name: 'New Hire IT', tasks: ['Create email', 'Ship laptop'] }, A);
    ok((await call('POST', `/task-templates/${tpl.j.id}/apply`, { assignee_id: e.j.id }, A)).j.created === 2, 'task template created 2 tasks');
    const fnf = await call('POST', '/payroll/fnf', { emp_id: e.j.id, exit_date: '2026-12-20', worked_days: 20, unused_leave_days: 5 }, A);
    ok(fnf.s === 200 && fnf.j.data.leaveEncashment > 0 && fnf.j.data.loanRecovery === 60000, 'FnF computed prorated pay, leave encashment & loan recovery');

    console.log(`\nAll ${pass} checks passed`);
  } catch (err) {
    console.error('FAIL', err.message);
    process.exitCode = 1;
  }
  server.close();
});
