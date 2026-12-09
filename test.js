// Run: node test.js  (uses a temp DB, starts server on a random port)
process.env.DB_FILE = ':memory:';
const assert = require('assert');
const { server, computePayslip } = require('./server');
server.listen(0, async () => {
  const base = 'http://localhost:' + server.address().port + '/api';
  const call = async (m, p, b, t) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json() }; };
  let pass = 0; const ok = (c, n) => { assert(c, n); pass++; console.log('ok -', n); };
  try {
    const A = (await call('POST', '/signup', { company: 'Acme', name: 'Ann', email: 'ann@a.com', password: 'password1' })).j.token;
    const B = (await call('POST', '/signup', { company: 'Beta', name: 'Bob', email: 'bob@b.com', password: 'password1' })).j.token;
    ok(A && B, 'two tenants sign up');
    ok((await call('POST', '/signup', { company: 'X', name: 'x', email: 'ann@a.com', password: 'password1' })).s === 400, 'duplicate email rejected');
    ok((await call('POST', '/login', { email: 'ann@a.com', password: 'wrong' })).s === 401, 'bad login rejected');
    const e = await call('POST', '/employees', { name: 'Emp One', email: 'e1@a.com', annual_ctc: 600000, department: 'IT' }, A);
    ok(e.j.code === 'EMP002', 'employee created');
    const E = (await call('POST', '/login', { email: 'e1@a.com', password: e.j.tempPassword })).j.token;
    ok((await call('POST', '/employees', { name: 'n', email: 'n@a.com' }, E)).s === 400, 'employee cannot create employees');
    ok((await call('GET', '/employees', null, B)).j.length === 1, 'tenant B cannot see tenant A employees');
    ok((await call('GET', '/employees', null, E)).j.length === 1, 'employee sees only self');
    ok((await call('POST', '/attendance/check-in', null, E)).s === 200, 'check-in');
    ok((await call('POST', '/attendance/check-in', null, E)).s === 400, 'double check-in blocked');
    const l = await call('POST', '/leaves', { type: 'unpaid', from_date: '2026-11-02', to_date: '2026-11-04' }, E);
    ok(l.j.id, 'leave applied');
    ok((await call('POST', '/leaves', { type: 'sick', from_date: '2026-11-03', to_date: '2026-11-03' }, E)).s === 400, 'overlapping leave blocked');
    ok((await call('POST', `/leaves/${l.j.id}/decision`, { decision: 'approved' }, E)).s === 400, 'cannot self-approve');
    ok((await call('POST', `/leaves/${l.j.id}/decision`, { decision: 'approved' }, B)).s === 404, 'other tenant cannot approve');
    ok((await call('POST', `/leaves/${l.j.id}/decision`, { decision: 'approved' }, A)).s === 200, 'admin approves');
    ok((await call('POST', '/payroll/run', { month: '2026-11' }, A)).j.processed === 2, 'payroll run');
    const ps = (await call('GET', '/payslips', null, E)).j;
    ok(ps.length === 1 && ps[0].data.lopDays === 3, 'payslip has 3 LOP days');
    const full = computePayslip({ annual_ctc: 600000 }, '2026-11', 0, 30);
    ok(full.earnings.gross + full.employerPF - full.employerPF > 0 && full.net < full.earnings.gross, 'payslip math sane');
    ok(ps[0].data.net < full.net, 'LOP reduces net pay');
    console.log(`\nAll ${pass} checks passed`);
  } catch (err) { console.error('FAIL', err.message); process.exitCode = 1; }
  server.close();
});
