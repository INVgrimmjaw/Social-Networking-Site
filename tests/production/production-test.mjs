// Checks the production behaviour of a backend started with NODE_ENV=production, FRONTEND_DIR set and
// rate limits on (http://localhost:3998): health, headers, compression, frontend serving, cookies, limits.
const ORIGIN = process.env.ORIGIN ?? 'http://localhost:3998';
const API = `${ORIGIN}/api`;
let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? '   ' + detail : ''}`);
  if (!ok) failures++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 60; i++) { try { await fetch(`${API}/health`); break; } catch { await wait(500); } }

// ---------- Health
let res = await fetch(`${API}/health`);
let json = await res.json();
check('GET /api/health → 200 {status: ok, database: ok}', res.status === 200 && json.data.status === 'ok' && json.data.database === 'ok', JSON.stringify(json));

// ---------- Security headers
const h = res.headers;
check('no X-Powered-By header (the framework is not advertised)', !h.has('x-powered-by'));
check('X-Content-Type-Options: nosniff', h.get('x-content-type-options') === 'nosniff');
check('X-Frame-Options: DENY', h.get('x-frame-options') === 'DENY');
check('Referrer-Policy set', h.get('referrer-policy') === 'strict-origin-when-cross-origin');
check('HSTS set in production', (h.get('strict-transport-security') ?? '').includes('max-age=31536000'));

// ---------- Compression
res = await fetch(`${API}/feed/public?limit=20`, { headers: { 'Accept-Encoding': 'gzip' } });
await res.arrayBuffer();
check('API responses are gzip-compressed', res.headers.get('content-encoding') === 'gzip', res.headers.get('content-encoding'));

// ---------- The frontend from the same address
res = await fetch(`${ORIGIN}/`);
let html = await res.text();
check('GET / serves the app (index.html)', res.status === 200 && html.includes('<div id="root">'));
check('index.html is never cached stale (no-cache)', res.headers.get('cache-control') === 'no-cache', res.headers.get('cache-control'));
res = await fetch(`${ORIGIN}/u/someone?tab=1`);
html = await res.text();
check('a deep link like /u/someone also gets the app', res.status === 200 && html.includes('<div id="root">'));
const asset = /src="(\/assets\/[^"]+\.js)"/.exec(html)?.[1];
res = await fetch(`${ORIGIN}${asset}`, { headers: { 'Accept-Encoding': 'gzip' } });
const body = await res.arrayBuffer();
check('hashed JS bundle is cached for a year (immutable)', res.status === 200 && res.headers.get('cache-control') === 'public, max-age=31536000, immutable', res.headers.get('cache-control'));
check('…and gzip-compressed', res.headers.get('content-encoding') === 'gzip', `${res.headers.get('content-encoding')} ${body.byteLength} bytes`);
res = await fetch(`${ORIGIN}/logo.svg`);
check('other public files cached for an hour', res.status === 200 && res.headers.get('cache-control') === 'public, max-age=3600', res.headers.get('cache-control'));

// ---------- Search engines and link previews
res = await fetch(`${ORIGIN}/`);
html = await res.text();
const metaContent = (attr, name) => new RegExp(`<meta\\s+${attr}="${name}"\\s+content="([^"]+)"`).exec(html.replace(/\s+/g, ' '))?.[1];
check('index.html has a title and a search description', /<title>InspyreX – .+<\/title>/.test(html) && (metaContent('name', 'description')?.length ?? 0) > 50);
check('…and link-preview tags with a full image address and a large card',
  metaContent('property', 'og:title')?.startsWith('InspyreX') && metaContent('property', 'og:image') === 'https://inspyrex.com/og-image.jpg' &&
  metaContent('name', 'twitter:card') === 'summary_large_image', metaContent('property', 'og:image'));
res = await fetch(`${ORIGIN}/og-image.jpg`);
const ogImage = Buffer.from(await res.arrayBuffer());
check('the preview image is a JPEG, small enough for WhatsApp (under 300 KB)',
  res.status === 200 && res.headers.get('content-type') === 'image/jpeg' && ogImage[0] === 0xff && ogImage[1] === 0xd8 && ogImage.length < 300_000,
  `${res.status} ${res.headers.get('content-type')} ${ogImage.length} bytes`);
res = await fetch(`${ORIGIN}/robots.txt`);
const robots = await res.text();
check('robots.txt is a real text file, not the app, and names the sitemap',
  res.status === 200 && res.headers.get('content-type')?.startsWith('text/plain') && /^Sitemap: https:\/\/inspyrex\.com\/sitemap\.xml$/m.test(robots),
  `${res.headers.get('content-type')} ${robots.slice(0, 40)}`);
res = await fetch(`${ORIGIN}/sitemap.xml`);
const sitemap = await res.text();
check('sitemap.xml is XML listing the home and stories pages',
  res.status === 200 && /xml/.test(res.headers.get('content-type') ?? '') &&
  sitemap.includes('<loc>https://inspyrex.com/</loc>') && sitemap.includes('<loc>https://inspyrex.com/stories</loc>'),
  `${res.headers.get('content-type')}`);
res = await fetch(`${API}/no-such-route`);
json = await res.json().catch(() => null);
check('an unknown /api route is still a JSON 404, not the app', res.status === 404 && json?.success === false, `${res.status}`);

// ---------- Cookies in production
const run = Date.now().toString(36).slice(-5);
res = await fetch(`${API}/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: `prod_${run}`, email: `prod_${run}@example.com`, realName: 'Prod Check', password: 'supersecret1' }) });
const cookies = res.headers.getSetCookie();
check('sign-up works in production', res.status === 201, String(res.status));
check('session cookies are Secure, HttpOnly and SameSite=Lax', cookies.length === 2 && cookies.every((c) => /;\s*Secure/i.test(c) && /;\s*HttpOnly/i.test(c) && /SameSite=Lax/i.test(c)), cookies.join(' | '));
check('the refresh cookie is only sent to /api/auth', cookies.some((c) => c.startsWith('refreshToken=') && /Path=\/api\/auth/i.test(c)));

// ---------- Request size limit
const big = JSON.stringify({ username: 'x', password: 'y'.repeat(200_000) });
res = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: big });
check('a 200 KB JSON body is refused (413)', res.status === 413, String(res.status));

// ---------- Rate limits (sign-in: 30 per 15 minutes per address; the sign-up above and the big body count)
let firstLimited = 0;
let retryAfter = null;
let limitedMessage = '';
for (let i = 1; i <= 40; i++) {
  res = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'nobody_here', password: 'wrong-password' }) });
  if (res.status === 429 && !firstLimited) {
    firstLimited = i;
    retryAfter = res.headers.get('retry-after');
    limitedMessage = (await res.json()).message;
  } else await res.arrayBuffer();
}
check('repeated log-in attempts are cut off with 429 after the limit', firstLimited > 0 && firstLimited <= 30, `first 429 at attempt ${firstLimited}`);
check('…with a Retry-After header and a readable message', Number(retryAfter) > 0 && /try again in \d+ minutes?/i.test(limitedMessage), `${retryAfter} ${limitedMessage}`);
res = await fetch(`${API}/health`);
check('other endpoints keep working for that address', res.status === 200);

// ---------- Contact box: logged in only, 5 messages a day per user. CONTACT_EMAIL_TO isn't set here, so the
// allowed ones answer 503 ("can't be sent right now") without emailing anyone; the 6th is over the limit.
const contact = (cookie) => fetch(`${API}/contact`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify({ message: 'Limit check' }) });
res = await contact();
check('the Contact box needs a login (401)', res.status === 401, String(res.status));
const sessionCookie = cookies.map((c) => c.split(';')[0]).join('; ');
const contactStatuses = [];
let contactMessage = '';
for (let i = 1; i <= 6; i++) {
  res = await contact(sessionCookie);
  contactStatuses.push(res.status);
  if (res.status === 429) contactMessage = (await res.json()).message;
  else await res.arrayBuffer();
}
check('each user can send 5 contact messages a day; the 6th gets 429', contactStatuses.slice(0, 5).every((status) => status === 503) && contactStatuses[5] === 429, contactStatuses.join(','));
check('…and is told to try again in 24 hours', /try again in 24 hours/.test(contactMessage), contactMessage);

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exitCode = failures ? 1 : 0;
