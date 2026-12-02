// Sends steady traffic through Caddy during a deploy and reports every failure. Used to prove that a deploy
// (deploy/deploy.sh) causes no failed requests. Run it, then deploy within the time given:
//   node traffic.mjs 150        (seconds; BASE defaults to Caddy's local test address)
// Mix: GET health, GET the home page, POST logout (200 without a session: proves POSTs get through).
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; // Caddy's local test certificate
const BASE = process.env.BASE ?? 'https://localhost:8443';
const seconds = Number(process.argv[2] ?? 120);
const end = Date.now() + seconds * 1000;
const counts = {};
const failures = [];
let slowest = 0;
let total = 0;
const requests = [
  ['GET', '/api/health', [200]],
  ['GET', '/', [200]],
  ['POST', '/api/auth/logout', [200]],
];

async function worker(id) {
  let i = id;
  while (Date.now() < end) {
    const [method, path, ok] = requests[i++ % requests.length];
    const t = Date.now();
    const at = new Date(t).toISOString().slice(11, 19);
    try {
      const res = await fetch(BASE + path, { method });
      await res.arrayBuffer();
      const ms = Date.now() - t;
      slowest = Math.max(slowest, ms);
      counts[`${method} ${path} ${res.status}`] = (counts[`${method} ${path} ${res.status}`] ?? 0) + 1;
      if (!ok.includes(res.status)) failures.push(`${at} ${method} ${path} → ${res.status}`);
      if (ms > 1000) failures.push(`${at} ${method} ${path} slow but OK: ${ms} ms (${res.status})`);
    } catch (e) {
      failures.push(`${at} ${method} ${path} → network error ${e.cause?.code ?? e.message}`);
    }
    total++;
    await new Promise((r) => setTimeout(r, 100));
  }
}

await Promise.all([0, 1, 2].map(worker));
console.log(`requests: ${total}, slowest: ${slowest} ms`);
console.log(counts);
console.log(failures.length ? failures.join('\n') : 'no failures');
