/* =====================================================================
   Builds the Google-friendly race pages from the race list.
   Runs by itself on GitHub after every change (.github/workflows/race-pages.yml),
   so you never edit these files by hand. To run it yourself:  node tools/build-race-pages.js
   Makes:
     race/<race-id>/index.html   one page per race (title, date, venue, distances, start times, cut-offs)
     races/index.html            all races by month and province
     sitemap.xml                 the list of pages for Google
   ===================================================================== */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SITE = 'https://pacer.runnersplayground.com';
global.window = {};
require(path.join(ROOT, 'races.js'));
require(path.join(ROOT, 'races-calendar.js'));
require(path.join(ROOT, 'profiles.js'));          /* mapped course hills from gpx/ */
const RACES = window.RACES.filter(r => r.id && r.date).sort((a, b) => a.date.localeCompare(b.date));
const PROV = { MP: 'Mpumalanga', GP: 'Gauteng', WC: 'Western Cape', KZN: 'KwaZulu-Natal', EC: 'Eastern Cape', FS: 'Free State', NW: 'North West', NC: 'Northern Cape', LP: 'Limpopo' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg' }).format(new Date());

const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const d8 = iso => new Date(iso + 'T12:00:00Z');
const longDate = iso => { const d = d8(iso); return DAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
const year = iso => iso.slice(0, 4);
const kmName = d => d.label || (d.km === 42.2 ? 'Marathon (42.2 km)' : d.km === 21.1 ? 'Half marathon (21.1 km)' : (Math.round(d.km * 10) / 10) + ' km');
const shortKm = d => d.km === 42.2 ? 'marathon' : d.km === 21.1 ? 'half marathon' : (Math.round(d.km * 10) / 10) + ' km';
const town = r => { const v = String(r.venue || '').replace(/\s*\(.*?\)\s*/g, ' ').trim(); const p = v.split(/\s*(?:,|→|↔)\s*/).filter(Boolean); return p.length ? p[p.length - 1] : ''; };
const dists = r => (r.distances || []).slice().sort((a, b) => b.km - a.km);
const isTrail = r => r.kind === 'trail' || (dists(r).length && dists(r).every(d => d.kind === 'trail'));
const hasName = (r, ...w) => w.some(x => r.name.toLowerCase().includes(x));
const entryState = r => {
  if (r.entries === 'full') return 'Entries are full.';
  if (r.entries === 'closed') return 'Entries are closed.';
  if (r.entriesClose) return r.entriesClose >= today ? 'Entries close ' + longDate(r.entriesClose) + '.' : 'Entries closed on ' + longDate(r.entriesClose) + '.';
  return '';
};

const titleOf = r => {
  const y = year(r.date), what = isTrail(r) ? 'pace plan' : 'pace chart';
  const nm = r.name.includes(y) ? r.name : r.name + ' ' + y;
  return `${nm} ${what} & finish time predictor`;
};
const descOf = r => {
  const ds = dists(r).map(shortKm).join(', ');
  const t = town(r), p = PROV[r.province] || '';
  return `${r.name}, ${longDate(r.date)}${t ? ', ' + t : ''}${p ? ' (' + p + ')' : ''}: ${ds}. Free race pacer: predict your finish time, get km splits, start times${dists(r).some(d => d.cutoff) ? ', cut-offs' : ''} and a pacing plan.`.slice(0, 300);
};

const CSS = `:root{--tq:#2EC4B6;--tq-l:#E6FAF8;--ye:#FFD23F;--ye-l:#FFF6D1;--pk:#FF5C8A;--pk-l:#FFE3EC;--ink:#0F2236;--slate:#3D4F63}
*{box-sizing:border-box}body{margin:0;background:#F3FBFA;color:var(--ink);font:16px/1.55 'Nunito',system-ui,sans-serif}
h1,h2{font-family:'Fredoka',sans-serif;line-height:1.1;margin:0 0 10px}a{color:var(--ink)}
.top{background:#fff;border-bottom:3px solid var(--ink)}.top .in,.wrap,.foot .in{max-width:860px;margin:0 auto;padding:10px 16px}
.top .in{display:flex;justify-content:space-between;align-items:center;gap:10px}.brand{font-family:'Fredoka',sans-serif;font-weight:700;text-decoration:none;font-size:18px}
.top nav a{font-weight:800;margin-left:12px;text-decoration:none}
.hero{background:var(--tq);border:3px solid var(--ink);border-radius:22px;box-shadow:5px 5px 0 var(--ink);padding:20px;margin:18px 0}
.hero small{font-weight:900;text-transform:uppercase;letter-spacing:.06em}.hero h1{font-size:clamp(28px,6vw,42px);margin-top:4px}
.facts{list-style:none;padding:0;margin:8px 0 0;font-weight:800}.facts li{margin:3px 0}
.cta{display:inline-block;margin-top:14px;background:var(--ye);border:3px solid var(--ink);border-radius:999px;box-shadow:3px 3px 0 var(--ink);padding:10px 20px;font-weight:900;text-decoration:none;font-size:17px}
.card{background:#fff;border:3px solid var(--ink);border-radius:18px;padding:16px;margin:16px 0}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:8px 6px;border-bottom:2px solid #E3EEF3}th{font-size:13px;text-transform:uppercase;letter-spacing:.04em}
.note{background:var(--ye-l);border-left:6px solid var(--ye);padding:10px 12px;border-radius:10px;margin:10px 0}
.done{background:var(--pk-l);border-left:6px solid var(--pk);padding:10px 12px;border-radius:10px;margin:10px 0;font-weight:800}
.list a{display:flex;justify-content:space-between;gap:10px;padding:9px 4px;border-bottom:2px solid #E3EEF3;text-decoration:none}.list a span{color:var(--slate);font-size:14px;white-space:nowrap}
.list a b{font-weight:800}.foot{background:var(--ink);color:#fff;margin-top:28px}.foot a{color:#fff;margin-right:14px;font-weight:700}`;

const page = ({ title, desc, url, body, jsonld }) => `<!DOCTYPE html>
<html lang="en-ZA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png">
<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png">
<title>${esc(title)} | The Runners Playground</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#2EC4B6">
<meta property="og:type" content="website">
<meta property="og:site_name" content="The Runners Playground">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/share.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Nunito:wght@400;700;800;900&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
<style>${CSS}</style>
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<header class="top"><div class="in"><a class="brand" href="https://runnersplayground.com/">🏃 The Runners Playground</a><nav><a href="${SITE}/races/">All races</a><a href="${SITE}/">Race pacer</a></nav></div></header>
<main class="wrap">
${body}
</main>
<div id="ad-slot" hidden></div>
<footer class="foot"><div class="in"><p><a href="https://runnersplayground.com/">Home</a><a href="https://runnersplayground.com/about.html">About</a><a href="https://runnersplayground.com/contact.html">Contact</a><a href="https://runnersplayground.com/privacy.html">Privacy</a></p><p>© ${year(today)} The Runners Playground. All rights reserved.</p></div></footer>
<script src="/ad.js" defer></script>
</body>
</html>
`;

const racePage = r => {
  const url = `${SITE}/race/${r.id}/`, past = r.date < today, t = town(r), p = PROV[r.province] || '';
  const ds = dists(r), anyCut = ds.some(d => d.cutoff), anyStart = ds.some(d => d.start);
  const rows = ds.map(d => `<tr><td><b>${esc(kmName(d))}</b>${d.kind === 'trail' && !isTrail(r) ? ' (trail)' : ''}</td>${anyStart ? `<td>${esc(d.start || 'TBC')}</td>` : ''}${anyCut ? `<td>${esc(d.cutoff ? d.cutoff + ' h' : '–')}</td>` : ''}${d.climb ? `<td>${d.climb} m up</td>` : anyCut || anyStart ? '<td></td>' : ''}</tr>`).join('');
  const notes = [r.note, ...ds.filter(d => d.note).map(d => kmName(d) + ': ' + d.note)].filter(Boolean);
  const same = RACES.filter(x => x.id !== r.id && x.province === r.province && x.date >= today).slice(0, 6);
  const entry = entryState(r);
  const body = `
<section class="hero">
 <small>${isTrail(r) ? 'Trail race' : 'Road race'}${p ? ' · ' + esc(p) : ''}</small>
 <h1>${esc(r.name)} ${r.name.includes(year(r.date)) ? '' : year(r.date)}</h1>
 <ul class="facts"><li>📅 ${esc(longDate(r.date))}</li><li>📍 ${esc(r.venue || t)}</li><li>🏃 ${esc(ds.map(kmName).join(' · '))}</li>${entry ? `<li>🎟️ ${esc(entry)}</li>` : ''}</ul>
 <a class="cta" href="${SITE}/?race=${encodeURIComponent(r.id)}">⏱️ Predict my finish time & km splits →</a>
</section>
${past ? `<p class="done">This race is done. Its pacer stays up so you can look back on it, or pick your next race from <a href="${SITE}/races/">all races</a>.</p>` : ''}
<section class="card">
 <h2>Distances${anyStart ? ', start times' : ''}${anyCut ? ' and cut-offs' : ''}</h2>
 <table><thead><tr><th>Distance</th>${anyStart ? '<th>Start</th>' : ''}${anyCut ? '<th>Cut-off</th>' : ''}${anyCut || anyStart ? '<th></th>' : ''}</tr></thead><tbody>${rows}</tbody></table>
 ${notes.map(n => `<p class="note">${esc(n)}</p>`).join('')}
 ${r.entryUrl || r.infoUrl ? `<p>${r.entryUrl ? `<a href="${esc(r.entryUrl)}" rel="noopener">Enter the race</a>` : ''}${r.entryUrl && r.infoUrl ? ' · ' : ''}${r.infoUrl ? `<a href="${esc(r.infoUrl)}" rel="noopener">Official race info</a>` : ''}</p>` : ''}
 <p style="font-size:14px;color:var(--slate)">Details can change: always check with the organisers before race week.</p>
</section>
<section class="card">
 <h2>Your ${esc(r.name)} pace plan</h2>
 <p>Tell the free race pacer a recent race time (or your goal) and in 30 seconds you get your predicted ${esc(r.name)} finish time, a split for every km${ds.some(d => d.profile && !d.outline && d.profile.length > 2) ? ' adjusted for the hills on the course' : ''}, how to spread your effort, the race-morning heat, and a wrist band to print.</p>
 <a class="cta" href="${SITE}/?race=${encodeURIComponent(r.id)}">Open the ${esc(r.name)} pacer →</a>
</section>
${same.length ? `<section class="card"><h2>More races in ${esc(p)}</h2><div class="list">${same.map(x => `<a href="${SITE}/race/${x.id}/"><b>${esc(x.name)}</b><span>${esc(longDate(x.date).replace(/^\w+ /, ''))}</span></a>`).join('')}</div></section>` : ''}`;
  const jsonld = {
    '@context': 'https://schema.org', '@type': 'SportsEvent', name: r.name, sport: 'Running',
    startDate: r.date + (ds.find(d => d.start) ? 'T' + ds.find(d => d.start).start + ':00+02:00' : ''),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', eventStatus: 'https://schema.org/EventScheduled',
    location: { '@type': 'Place', name: r.venue || t, address: { '@type': 'PostalAddress', addressLocality: t, addressRegion: p, addressCountry: 'ZA' }, ...(r.coords ? { geo: { '@type': 'GeoCoordinates', latitude: r.coords[0], longitude: r.coords[1] } } : {}) },
    description: descOf(r), url
  };
  return page({ title: titleOf(r), desc: descOf(r), url, body, jsonld });
};

const listPage = () => {
  const up = RACES.filter(r => r.date >= today), past = RACES.filter(r => r.date < today).reverse();
  const byMonth = {};
  up.forEach(r => { const k = r.date.slice(0, 7); (byMonth[k] = byMonth[k] || []).push(r); });
  const row = r => `<a href="${SITE}/race/${r.id}/"><b>${esc(r.name)}</b><span>${esc(d8(r.date).getUTCDate() + ' ' + MONTHS[d8(r.date).getUTCMonth()].slice(0, 3))} · ${esc(r.province)} · ${esc(dists(r).map(shortKm).join(', '))}</span></a>`;
  const body = `
<section class="hero"><small>South Africa</small><h1>South African running races ${esc(year(today))}–${esc(+year(today) + 1)}</h1>
<p style="font-weight:700;margin:0">${up.length} upcoming road and trail races in all nine provinces, each with a free race pacer: predict your finish time, get km splits and a pacing plan.</p>
<a class="cta" href="${SITE}/">Open the race pacer →</a></section>
${Object.keys(byMonth).map(k => `<section class="card"><h2>${MONTHS[+k.slice(5) - 1]} ${k.slice(0, 4)}</h2><div class="list">${byMonth[k].map(row).join('')}</div></section>`).join('')}
${past.length ? `<section class="card"><h2>Past races</h2><div class="list">${past.map(row).join('')}</div></section>` : ''}`;
  return page({ title: `South African running races ${year(today)}–${+year(today) + 1}: race calendar & pace charts`, desc: `${up.length} upcoming South African road and trail races by month and province, from parkrun-length fun runs to Comrades. Free pace charts, km splits and finish time predictions for every race.`, url: `${SITE}/races/`, body });
};

/* write everything, and only touch files whose content changed (keeps "last changed" dates honest for Google) */
const write = (rel, text) => { const f = path.join(ROOT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== text) { fs.writeFileSync(f, text); return true; } return false; };
const ids = new Set(RACES.map(r => r.id));
if (fs.existsSync(path.join(ROOT, 'race'))) fs.readdirSync(path.join(ROOT, 'race')).forEach(id => { if (!ids.has(id)) fs.rmSync(path.join(ROOT, 'race', id), { recursive: true }); });
let changed = 0;
RACES.forEach(r => { if (write(`race/${r.id}/index.html`, racePage(r))) changed++; });
if (write('races/index.html', listPage())) changed++;
const urls = [[`${SITE}/`, '0.9'], [`${SITE}/races/`, '0.9'], ...RACES.map(r => [`${SITE}/race/${r.id}/`, r.date >= today ? '0.8' : '0.3'])];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, p]) => `  <url><loc>${u}</loc><priority>${p}</priority></url>`).join('\n')}\n</urlset>\n`);
console.log(`${RACES.length} races, ${changed} pages updated`);
