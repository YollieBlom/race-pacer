/* =====================================================================
   GPX → COURSE HILLS for the race pacer
   ---------------------------------------------------------------------
   Drop a GPX file of a race route into the gpx/ folder, named
       <race-id>_<km>.gpx      e.g.  elands_42.2.gpx   jock-of-the-bushveld_21.1.gpx
   (the race id is the part after ?race= in the pacer link; km is the distance as the pacer shows it).
   GitHub then runs this by itself (.github/workflows/race-pages.yml) and writes profiles.js,
   which the pacer loads after the race list. To run it yourself:  node tools/gpx-to-profile.js

   What it does for each file:
     1. reads the track points (latitude, longitude, height) from the GPX
     2. measures the distance along the track and stretches it to the official race distance
     3. smooths out GPS height wobble, then keeps a light, accurate outline of the hills
     4. works out the total climb
   Files that don't match a race and distance in the race list are skipped with a message.
   ===================================================================== */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'gpx');
const OUT = path.join(ROOT, 'profiles.js');

global.window = {};
require(path.join(ROOT, 'races.js'));
require(path.join(ROOT, 'races-calendar.js'));
const RACES = window.RACES;

const R = 6371.0088;
const rad = d => d * Math.PI / 180;
const hav = (a, b) => { const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon); const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };

/* track points: <trkpt> (recorded runs) or <rtept> (planned routes), each with <ele> */
function readPoints(xml) {
  const pts = [], re = /<(trkpt|rtept)\b([^>]*)>([\s\S]*?)<\/\1>/g;
  let m;
  while ((m = re.exec(xml))) {
    const lat = parseFloat((m[2].match(/lat="([^"]+)"/) || [])[1]), lon = parseFloat((m[2].match(/lon="([^"]+)"/) || [])[1]);
    const ele = parseFloat((m[3].match(/<ele>([^<]+)<\/ele>/) || [])[1]);
    if (isFinite(lat) && isFinite(lon) && isFinite(ele)) pts.push({ lat, lon, ele });
  }
  return pts;
}

/* height at distance x along (dist, ele) arrays */
const at = (xs, ys, x) => {
  if (x <= xs[0]) return ys[0];
  if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
  let lo = 0, hi = xs.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] <= x) lo = mid; else hi = mid; }
  const t = xs[hi] === xs[lo] ? 0 : (x - xs[lo]) / (xs[hi] - xs[lo]);
  return ys[lo] + t * (ys[hi] - ys[lo]);
};

/* keep only the points that matter: drop a point when the straight line between its
   neighbours is within `tol` metres of it (Douglas–Peucker) */
function simplify(p, tol) {
  if (p.length < 3) return p;
  const keep = new Array(p.length).fill(false); keep[0] = keep[p.length - 1] = true;
  const stack = [[0, p.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const t = (p[i][0] - p[a][0]) / ((p[b][0] - p[a][0]) || 1), y = p[a][1] + t * (p[b][1] - p[a][1]), d = Math.abs(p[i][1] - y);
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = true; stack.push([a, bi], [bi, b]); }
  }
  return p.filter((_, i) => keep[i]);
}

function convert(file, D) {
  const pts = readPoints(fs.readFileSync(file, 'utf8'));
  if (pts.length < 20) throw new Error('fewer than 20 track points with a height (<ele>) in the file');
  { const e = pts.map(p => p.ele); if (Math.max(...e) - Math.min(...e) < 2) throw new Error('the file has no real heights (they are all the same). Export it from Strava, Garmin Connect or another app that records elevation'); }
  /* distance along the track, skipping GPS jumps of zero length */
  const xs = [0], ys = [pts[0].ele];
  for (let i = 1; i < pts.length; i++) { const d = hav(pts[i - 1], pts[i]); if (d < 1e-5) continue; xs.push(xs[xs.length - 1] + d); ys.push(pts[i].ele); }
  const len = xs[xs.length - 1];
  if (Math.abs(len / D - 1) > 0.25) throw new Error(`the track is ${len.toFixed(2)} km but the race is ${D} km (more than 25% apart: wrong file or wrong name?)`);
  const k = D / len;                                           // stretch to the official distance
  /* resample every 25 m, then smooth with a 250 m moving average to remove GPS height wobble */
  const step = 0.025, n = Math.round(D / step) + 1, raw = [];
  for (let i = 0; i < n; i++) raw.push(at(xs, ys, i * step / k));
  const half = Math.max(1, Math.round(0.125 / step)), sm = raw.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - half); j <= Math.min(n - 1, i + half); j++) { s += raw[j]; c++; } return s / c; });
  /* total climb with a 3 m dead-band, so wobble doesn't add up */
  let climb = 0, base = sm[0];
  for (const v of sm) { if (v > base + 3) { climb += v - base; base = v; } else if (v < base) base = v; }
  const tol = D <= 10 ? 1.5 : D <= 25 ? 2 : D <= 45 ? 3 : 5;  // metres of allowed error in the outline
  const profile = simplify(sm.map((v, i) => [+(i * step).toFixed(2), Math.round(v)]), tol);
  profile[profile.length - 1][0] = D;
  return { profile, climb: Math.round(climb), points: pts.length, trackKm: +len.toFixed(2) };
}

const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(f => /\.gpx$/i.test(f)).sort() : [];
const out = {}, msgs = [];
for (const f of files) {
  const m = f.replace(/\.gpx$/i, '').match(/^(.+?)[_ ]([\d.]+)(?:\s*km)?$/i);
  if (!m) { msgs.push(`SKIPPED ${f}: name it <race-id>_<km>.gpx, e.g. elands_42.2.gpx`); continue; }
  const id = m[1].toLowerCase(), D = parseFloat(m[2]);
  const race = RACES.find(r => r.id === id);
  if (!race) { msgs.push(`SKIPPED ${f}: no race with id "${id}" in the race list`); continue; }
  const dist = (race.distances || []).find(d => Math.abs(d.km - D) < 0.051);
  if (!dist) { msgs.push(`SKIPPED ${f}: ${race.name} has no ${D} km distance (it has ${(race.distances || []).map(d => d.km).join(', ')} km)`); continue; }
  try {
    const r = convert(path.join(DIR, f), dist.km);
    out[id + '|' + dist.km] = { profile: r.profile, climb: r.climb, file: f };
    msgs.push(`OK ${f}: ${race.name} ${dist.km} km · ${r.points} points (${r.trackKm} km on the GPS) · ${r.profile.length} profile points · climb ${r.climb} m`);
  } catch (e) { msgs.push(`SKIPPED ${f}: ${e.message}`); }
}

const js = `/* =====================================================================
   COURSE HILLS FROM GPX FILES — made by tools/gpx-to-profile.js. Don't edit by hand:
   add or replace a file in the gpx/ folder instead (see gpx/README.md).
   Loaded after races.js and races-calendar.js; it swaps the flat or rough course
   of each listed race distance for the mapped one.
   ===================================================================== */
window.ROUTE_PROFILES = ${JSON.stringify(out)};
(function () {
  const P = window.ROUTE_PROFILES, rough = /not mapped|drawn as|rough outline|rough shape|steady drop|drawn flat|real course also|m of climbing/i;
  (window.RACES || []).forEach(r => (r.distances || []).forEach(d => {
    const p = P[r.id + '|' + d.km]; if (!p) return;
    d.profile = p.profile; d.climb = p.climb; d.estimated = false; d.outline = false; d.mapped = true;
    const keep = String(d.note || '').split(/(?<=\\.)\\s+/).filter(s => s && !rough.test(s));
    d.note = ['Hills mapped from a GPS recording of the route (about ' + p.climb.toLocaleString('en-ZA') + ' m of climbing).'].concat(keep).join(' ');
  }));
})();
`;
fs.writeFileSync(OUT, js);
console.log(msgs.length ? msgs.join('\n') : 'No GPX files in gpx/ yet.');
console.log(`profiles.js: ${Object.keys(out).length} mapped course${Object.keys(out).length === 1 ? '' : 's'}`);
