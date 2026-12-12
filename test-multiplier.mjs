// test-multiplier.mjs - runner probe: play an attempt to 5, then fire 50 starts
// and 50 submits in the same tick and read the overview.
const RESMAN = 'https://www.naukri.com/cloudgateway-mynaukri/resman-aggregator-services/v0';
const PROFILE = 'https://www.naukri.com/cloudgateway-ncjobseeker/fn-jobseeker-profile-services/v0';
const ASSESS = 'https://www.naukri.com/cloudgateway-ncjobseeker/fn-assessment-services/v0';
const H309 = { 'Content-Type': 'application/json', appid: '309', systemid: '104' };
const H801 = { 'Content-Type': 'application/json', AppId: '801', SystemId: 'nc-jobseeker' };
const HC = { 'Content-Type': 'application/json', appid: '309', systemid: 'naukri-campus' };
const TRACKING = 'e2000132-rBDEHTE-pses';
const log = (...a) => console.log('[mult]', ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => Math.floor(a + Math.random() * (b - a));

async function api(url, { method = 'GET', headers = {}, body, cookie = '' } = {}) {
  try {
    const r = await fetch(url, { method, headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch (e) {}
    return { status: r.status, json, text, setCookie: (r.headers.getSetCookie ? r.headers.getSetCookie() : []).map((c) => c.split(';')[0]).join('; ') };
  } catch (e) { return { status: 'ERR', json: null, text: String(e).slice(0, 100), setCookie: '' }; }
}

let ck = '';
for (let i = 0; i < 5 && !ck.includes('nauk_at'); i++) {
  const tag = `${Date.now().toString().slice(-7)}${rnd(10, 99)}`;
  const c = await api(`${RESMAN}/account`, { method: 'POST', headers: H309, body: { name: 'Mult User', email: `mult.${tag}@gmail.com`, password: 'Campus@2027', mobile: `9${tag}00`.slice(0, 10), userType: 'fresher', cityId: '17', isFresher: true } });
  ck = c.setCookie;
  if (!ck.includes('nauk_at')) await sleep(8000);
}
if (!ck.includes('nauk_at')) { log('SESSION FAILED'); process.exit(1); }

await api(`${PROFILE}/users/self/profile-complete?flowId=mobile-mnj`, {
  method: 'POST', cookie: ck, headers: { ...H801, 'X-HTTP-Method-Override': 'PUT' },
  body: { jobseekerData: { educationDetails: { graduationDetails: [{ instituteLabel: 'Jawaharlal Nehru Technological University (JNTU)', institute: '1043', id: '', eduType: '1', eduTypeLabel: 'Graduation/Diploma', course: '12', courseLabel: 'B.Tech / B.E.', specLabel: 'Computer Science and Engineering (CSE)', spec: '550', courseType: 'F', yearOfStart: '2023', yearOfCompletion: '2027', scoreType: '1', scoreTypeLabel: 'Scale 10 Grading System', score: '8.0', courseTypeLabel: 'Full Time' }] } } }
});
await api(`${ASSESS}/assessment/contests/2000132/registration/users/self`, { method: 'POST', headers: H801, cookie: ck, body: { tracking: { trackingType: 'referral', trackingData: TRACKING } } });

const cur = await api(`${ASSESS}/quests/aiq26/users/self/attempts/current`, { headers: HC, cookie: ck });
const id = cur.json?.attemptId;
const start = () => api(`${ASSESS}/quests/aiq26/users/self/attempts/${id}/start`, { method: 'POST', headers: HC, cookie: ck, body: {} });
const submit = () => api(`${ASSESS}/quests/aiq26/users/self/attempts/${id}/submit`, { method: 'POST', headers: HC, cookie: ck, body: {} });
const ov = async () => (await api(`${ASSESS}/quests/aiq26/users/self/overview`, { method: 'POST', headers: HC, cookie: ck, body: {} })).json?.campaignAttemptStatus;
log('attempt', id, 'cycle', cur.json?.cycle);

await start(); await sleep(2500);
const peek = await submit();
const sec = peek.json?.attempts?.stage01?.sections?.[0];
const qs = sec?.categories?.[0]?.questions || [];
await start(); await sleep(2500);
for (const q of qs) {
  const correct = q.solution?.correct_options?.[0];
  if (!correct) continue;
  const opt = q.grading?.options?.find((x) => x.value === correct);
  await api(`${ASSESS}/quests/aiq26/users/self/attempts/${id}/responses`, { method: 'POST', headers: HC, cookie: ck, body: { sectionName: sec.name, questionId: q.id, categoryId: '1', response: /\(/.test(correct) && opt ? [opt.optionId] : [correct] } });
  await sleep(800);
}
const first = await submit();
log('first submit', first.json?.status, 'score', first.json?.attempts?.stage01?.scoreObtained);
const before = await ov();
log('BEFORE', JSON.stringify(before));

const jobs = [];
for (let i = 0; i < 50; i++) jobs.push(start());
for (let i = 0; i < 50; i++) jobs.push(submit());
const rs = await Promise.all(jobs);
const codes = {};
for (const r of rs) codes[r.status] = (codes[r.status] || 0) + 1;
log('burst codes', JSON.stringify(codes));

const after = await ov();
log('AFTER ', JSON.stringify(after));
const att = await api(`${ASSESS}/quests/aiq26/users/self/attempts/${id}`, { headers: HC, cookie: ck });
log('attempt status', att.json?.data?.status || att.json?.status, 'score', att.json?.data?.attempts?.stage01?.scoreObtained || att.json?.attempts?.stage01?.scoreObtained);
