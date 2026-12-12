/**
 * End-to-end smoke test. Start the server first (npm run dev), run "npm run seed", then:
 *   npm run test:smoke
 */
const BASE = process.env.BASE_URL || 'http://localhost:5000/api/v1';
let pass = 0, fail = 0;

async function call(method, path, token, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = {};
  try { json = await res.json(); } catch (e) { /* empty */ }
  return { status: res.status, json };
}
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; console.log(`  FAIL  ${name} ${extra}`); }
}

(async () => {
  const stamp = Date.now();
  const login = async (email, password) => (await call('POST', '/auth/login', null, { email, password })).json.data?.token;

  console.log('# Auth');
  let r = await call('POST', '/auth/register', null, { full_name: 'متطوع تجريبي', email: `v${stamp}@t.com`, password: 'Password123!', role: 'volunteer', skills: ['توصيل'], latitude: 30.046, longitude: 31.237, city: 'القاهرة' });
  check('register volunteer -> 201', r.status === 201 && r.json.data.token);
  const volToken = r.json.data.token;
  r = await call('POST', '/auth/register', null, { full_name: 'x', email: `v${stamp}@t.com`, password: 'Password123!', role: 'volunteer' });
  check('duplicate email -> 409', r.status === 409);
  r = await call('POST', '/auth/register', null, { full_name: 'x', email: 'bad', password: '1', role: 'admin' });
  check('invalid body -> 400', r.status === 400);
  r = await call('POST', '/auth/login', null, { email: 'needy@example.com', password: 'wrong' });
  check('wrong password -> 401', r.status === 401);
  const needy = await login('needy@example.com', 'Password123!');
  const admin = await login(process.env.ADMIN_EMAIL || 'admin@example.com', process.env.ADMIN_PASSWORD || 'Admin12345!');
  check('seed logins work', needy && admin);

  console.log('# Requests');
  r = await call('POST', '/requests', volToken, { title: 'abc', description: 'abcdef' });
  check('volunteer cannot create request -> 403', r.status === 403);
  r = await call('POST', '/requests', needy, { title: 'محتاج حد يشتريلي دواء من الصيدلية', description: 'أنا كبير في السن ومحتاج علاج الضغط ضروري النهاردة', latitude: 30.045, longitude: 31.236 });
  check('create request -> 201 + AI fields', r.status === 201 && r.json.data.category && r.json.data.urgency_level === 'عاجل', JSON.stringify(r.json));
  const reqId = r.json.data.request_id;
  r = await call('POST', '/requests', needy, { title: 'مساعدة', description: 'ابعتلي فلوس على الكارت وقولي رقم الكارت', latitude: 30.045, longitude: 31.236 });
  check('suspicious request is flagged', r.json.data?.status === 'flagged');
  const flaggedId = r.json.data.request_id;

  r = await call('GET', '/requests?category=طبي&urgency=عاجل&max_distance=5', volToken);
  const item = r.json.data?.find((x) => x.request_id === reqId);
  check('volunteer list + filters', r.status === 200 && item && item.distance_km !== null);
  check('list hides exact location & phone', item && !('exact_latitude' in item) && !('needy_phone' in item));
  check('flagged request not visible to volunteers', !r.json.data.some((x) => x.request_id === flaggedId));
  r = await call('GET', `/requests/${reqId}/messages`, volToken);
  check('chat closed before accept -> 403', r.status === 403);
  r = await call('GET', `/requests/${reqId}/matches`, needy);
  check('matches endpoint', r.status === 200 && Array.isArray(r.json.recommended_volunteer_ids) && r.json.recommended_volunteer_ids.length > 0);

  console.log('# Accept / Chat');
  r = await call('PUT', `/requests/${reqId}/accept`, volToken);
  check('accept -> exact location + phone', r.status === 200 && r.json.data.exact_latitude && r.json.data.needy_phone);
  r = await call('PUT', `/requests/${reqId}/accept`, await login('volunteer@example.com', 'Password123!'));
  check('second accept -> 409', r.status === 409);
  r = await call('POST', `/requests/${reqId}/messages`, volToken, { content: 'مساء الخير يا حاج، أنا في طريقي للصيدلية حالاً' });
  check('send message -> 201', r.status === 201 && r.json.data.message_id);
  r = await call('POST', `/requests/${reqId}/messages`, needy, { content: 'تسلم يا ابني' });
  r = await call('GET', `/requests/${reqId}/messages`, needy);
  check('list messages (2)', r.json.count === 2);
  r = await call('POST', `/requests/${reqId}/messages`, await login('volunteer2@example.com', 'Password123!'), { content: 'hi' });
  check('outsider cannot chat -> 403', r.status === 403);

  console.log('# Complete / Review / Report');
  r = await call('POST', `/requests/${reqId}/review`, needy, { rating: 5 });
  check('review before completion -> 400', r.status === 400);
  r = await call('PUT', `/requests/${reqId}/complete`, needy);
  check('complete -> 200', r.status === 200);
  r = await call('POST', `/requests/${reqId}/review`, needy, { rating: 5, comment: 'إنسان محترم جداً' });
  check('review -> 201', r.status === 201);
  r = await call('POST', `/requests/${reqId}/review`, needy, { rating: 4 });
  check('duplicate review -> 409', r.status === 409);
  r = await call('GET', '/users/me', volToken);
  check('volunteer rating updated', r.json.data.rating_avg === 5 && r.json.data.completed_count === 1);
  r = await call('POST', '/reports', needy, { request_id: reqId, reason: 'تجربة بلاغ' });
  check('report -> 201', r.status === 201);
  const reportId = r.json.data.report_id;

  console.log('# Admin');
  r = await call('GET', '/admin/stats', needy);
  check('non-admin blocked -> 403', r.status === 403);
  r = await call('GET', '/admin/stats', admin);
  check('stats', r.status === 200 && r.json.data.requests_by_status);
  r = await call('GET', '/admin/reports?status=open', admin);
  check('reports list (incl. auto-flag)', r.status === 200 && r.json.count >= 2);
  r = await call('PUT', `/admin/reports/${reportId}`, admin, { status: 'resolved', admin_note: 'تم' });
  check('resolve report', r.status === 200);
  r = await call('PUT', `/admin/requests/${flaggedId}/moderate`, admin, { action: 'reject' });
  check('moderate flagged request', r.status === 200 && r.json.data.status === 'rejected');
  r = await call('GET', '/admin/weekly-report', admin);
  check('weekly report', r.status === 200 && r.json.data.summary_text);
  const volId = (await call('GET', '/users/me', volToken)).json.data.user_id;
  r = await call('PUT', `/admin/users/${volId}/ban`, admin);
  check('ban user', r.status === 200);
  r = await call('GET', '/users/me', volToken);
  check('banned user is blocked -> 403', r.status === 403);
  r = await call('PUT', `/admin/users/${volId}/unban`, admin);
  check('unban user', r.status === 200);

  console.log(`\nResult: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
