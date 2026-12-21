/* =====================================================================
   THE RUNNERS PLAYGROUND — RACE PACER ENGINE
   One dashboard for every race in races.js. You normally don't need
   to edit this file. Combines the Kaapsehoop pacer (terrain model,
   quad load, cadence, reshape, ghost pacer, WhatsApp) and the Mataffin
   estimator (pace slider, wrist band, goals, live leaderboard), plus
   club/group filters on the leaderboard.
   ===================================================================== */
{
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
const N = 220;

/* ---------- formatting ---------- */
const fmtPace = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + pad2(s % 60); };
const fmtDur = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? h + ':' + pad2(m) + ':' + pad2(x) : m + ':' + pad2(x); };
const fmtHMS = s => { s = Math.round(s); return pad2(Math.floor(s / 3600)) + ':' + pad2(Math.floor(s % 3600 / 60)) + ':' + pad2(s % 60); };
const fmtTod = s => { s = Math.round(s); return pad2(Math.floor(s / 3600) % 24) + ':' + pad2(Math.floor(s % 3600 / 60)); };
const parseT = raw => {
  if (raw == null) return null;
  const p = String(raw).trim().replace(/^'+/, '').split(':').map(Number);
  if (!p.length || p.some(n => isNaN(n) || n < 0)) return null;
  const t = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : null;
  return t > 0 ? t : null;
};
const toast = msg => { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3000); };
const store = { get(k) { try { return JSON.parse(localStorage.getItem('trp-pacer-' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('trp-pacer-' + k, JSON.stringify(v)); } catch (e) {} } };
const copy = async (text, okMsg) => { try { await navigator.clipboard.writeText(text); toast(okMsg); } catch (e) { toast('Copy is blocked here. Select the text and copy it yourself.'); } };

/* ---------- physiology (from the Kaapsehoop pacer) ---------- */
const minettiCr = g => { const i = Math.max(-0.4, Math.min(0.4, g)); return 155.4 * i ** 5 - 30.4 * i ** 4 - 43.3 * i ** 3 + 46.3 * i ** 2 + 19.5 * i + 3.6; };
const gapFactor = pct => pct < 0 ? Math.max(0.78, Math.min(1.16, 1 - 0.033 * pct - 0.0022 * pct ** 2)) : Math.max(0.45, Math.pow(3.6 / minettiCr(pct / 100), 0.72));
/* heat: temperature + dew point (°F) rule */
const dewPoint = (t, rh) => { const a = 17.62, b = 243.12, g = Math.log(rh / 100) + a * t / (b + t); return b * g / (a - g); };
const HEAT = [[100, 0], [110, 0.5], [120, 1], [130, 2], [140, 3], [150, 4.5], [160, 6], [170, 8], [180, 10]];
const heatCost = (t, rh) => { const sum = (t * 9 / 5 + 32) + (dewPoint(t, rh) * 9 / 5 + 32); if (sum <= 100) return 0; for (let i = 1; i < HEAT.length; i++) if (sum <= HEAT[i][0]) { const [x0, y0] = HEAT[i - 1], [x1, y1] = HEAT[i]; return y0 + (y1 - y0) * (sum - x0) / (x1 - x0); } return Math.min(15, 10 + (sum - 180) * 0.2); };

const STRAT_HELP = {
  effort: 'Same effort all the way: slower up the hills, faster down them. Best for most runners.',
  flat: 'The same pace every km, like a metronome. Simple to follow, but hills will feel harder.',
  negative: 'Start a little easier and finish faster than you started. Great for a strong finish.',
  quadsaver: 'Hold back on the steep downhills to save your thigh muscles for the end.',
  bank: 'Run the early downhills hard to bank time. Risky: your legs may pay later.'
};
const SURF = { tar: { name: 'Tar', mult: 1, bg: '#fff' }, dirt: { name: 'Dirt', mult: 1.012, bg: '#FFF6D1' }, mixed: { name: 'Mixed', mult: 1.006, bg: '#E6FAF8' }, trail: { name: 'Trail', mult: 1.03, bg: '#FFE3EC' } };

/* ---------- state ---------- */
const RACES = window.RACES || [];
const S = { race: null, dist: null, watch: false, goal: 3300, strat: 'effort', mass: 70, cad: 176, bus: '', nodes: [], base: [], splits: [], hover: 0, sel: null, mode: 'inspect', down: false, ghost: null, wx: null,
  lb: { entries: [], dist: 'all', clubs: new Set(store.get('clubs') || []), sex: '', age: '', groups: null, rank: 'fastest', editing: null }, shareAll: false };

const km = () => S.watch && S.dist.watchKm ? S.dist.watchKm : S.dist.km;
const raceDate = () => S.race.date ? new Date(S.race.date + 'T00:00:00') : null;
const startSec = () => { const t = S.dist.start; if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 3600 + m * 60; };
const isDone = r => { if (r.finished) return true; if (!r.date) return false; const t = new Date(); t.setHours(0, 0, 0, 0); return new Date(r.date + 'T00:00:00') < t; };
const lbUrl = r => { const u = (r.leaderboard || {}).url; return u === 'USE_DEFAULT' ? (window.LEADERBOARD_URL || '') : (u || ''); };

/* ---------- course ---------- */
const interp = (x, pts) => {
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (x >= x0 && x <= x1) { const t = x1 === x0 ? 0 : (x - x0) / (x1 - x0); return y0 + (1 - Math.cos(t * Math.PI)) / 2 * (y1 - y0); } }
  return pts[0][1];
};
const profile = () => S.dist.profile || [[0, 600], [S.dist.km, 600]];
const loadNodes = () => {
  const pts = profile(), end = pts[pts.length - 1][0] || 1;
  S.base = Array.from({ length: N }, (_, i) => interp(i / (N - 1) * end, pts));
  S.nodes = S.base.slice();
};
const landmarkFor = kmv => { const lm = (S.dist.landmarks || []).filter(l => Math.abs(l.km - kmv) <= 0.6).sort((a, b) => Math.abs(a.km - kmv) - Math.abs(b.km - kmv))[0]; return lm ? lm.label : null; };

/* ---------- the plan ---------- */
const compute = () => {
  const D = km(), target = Math.max(300, S.goal), avg = target / D, segsCfg = S.dist.segments || [];
  const segs = [];
  for (let a = 0; a < D - 1e-6;) {
    const b = Math.min(D, Math.floor(a + 1.0001)), len = +(b - a).toFixed(3);
    const i0 = Math.round(a / D * (N - 1)), i1 = Math.round(b / D * (N - 1));
    let gain = 0, loss = 0;
    for (let i = i0; i < i1; i++) { const d = S.nodes[i + 1] - S.nodes[i]; if (d > 0) gain += d; else loss -= d; }
    const grade = (S.nodes[i1] - S.nodes[i0]) / (len * 1000) * 100;
    segs.push({ a, b, len, i0, i1, gain, loss, grade, cfg: segsCfg[segs.length] || null });
    a = b;
  }
  let quad = 0, raw = 0;
  const brake = S.strat === 'quadsaver' ? 0.86 : S.strat === 'bank' ? 1.24 : 1;
  segs.forEach(s => {
    const p = s.b / D, g = s.grade, gf = gapFactor(g), surf = s.cfg && SURF[s.cfg.surface] ? SURF[s.cfg.surface].mult : 1;
    if (s.loss > 0) quad += S.mass * 9.81 * s.loss * 0.42 * brake * (g < -4.5 ? 1.35 : 1) / 1000;
    s.quad = quad;
    let m = surf / gf;
    if (S.strat === 'flat') m = 1;
    else if (S.strat === 'negative') m = m * (1 + 0.03 * (0.5 - (s.a + s.len / 2) / D));
    else if (S.strat === 'quadsaver') { if (g < -3 && p < 0.55) m *= 1.032; else if (p > 0.78) m *= 0.985; }
    else if (S.strat === 'bank' && g < -2 && p < 0.6) m *= 0.95;
    let fat = 0;
    if (S.strat !== 'flat' && p > 0.65) fat = Math.max(0, (quad - 140) / 280) * 8.5 * (g > 0.5 ? 2.4 : 0.7) * (S.strat === 'quadsaver' ? 0.55 : S.strat === 'bank' ? 1.65 : 1);
    s.fat = fat; s.raw = avg * m + fat; raw += s.raw * s.len;
  });
  const norm = target / raw, st = startSec();
  let el = 0, kcal = 0, gapSum = 0, G = 0, L = 0;
  S.splits = segs.map((s, idx) => {
    const pace = s.raw * norm; el += pace * s.len; G += s.gain; L += s.loss;
    gapSum += pace * gapFactor(s.grade) * s.len;
    kcal += minettiCr(s.grade / 100) * S.mass * s.len * 1000 / 4184;
    const spd = 1000 / pace;
    let cad = S.cad; if (s.grade < -2) cad += Math.min(8, Math.abs(s.grade) * 0.95) + (S.strat === 'quadsaver' ? 2 : 0); else if (s.grade > 1.5) cad += Math.min(6, s.grade * 0.8);
    const p = s.b / D;
    const rpe = s.cfg && s.cfg.rpe != null ? s.cfg.rpe : Math.max(4, Math.min(10, Math.round((5.2 + 3.8 * p + Math.max(0, s.grade) * 0.5 - Math.max(0, -s.grade) * 0.15) * 2) / 2));
    const label = Math.abs(s.b - Math.round(s.b)) < 0.01 ? String(Math.round(s.b)) : s.b.toFixed(1);
    const lmIn = (S.dist.landmarks || []).find(l => (l.km > s.a || (s.a === 0 && l.km === 0)) && l.km <= s.b + 0.001);
    const title = s.cfg && s.cfg.title ? s.cfg.title : (lmIn ? lmIn.label : 'Km ' + label);
    const cue = s.cfg && s.cfg.cue ? s.cfg.cue : autoCue(s.grade, p, idx, segs.length);
    const turn = S.dist.turnaround != null && S.dist.turnaround > s.a && S.dist.turnaround <= s.b + 0.001;
    return { ...s, idx, label, title, cue, turn, pace, diff: pace - avg, el, tod: st != null ? st + el : null, cadence: Math.round(cad), stride: (spd * 60 / cad).toFixed(2), rpe };
  });
  return { G, L, net: Math.round(S.nodes[N - 1] - S.nodes[0]), gap: gapSum / D, quad, kcal, avg, target };
};
const autoCue = (g, p, i, n) => {
  if (i === 0) return 'Start controlled. Let the crowd settle before you find your rhythm.';
  if (i === n - 1) return 'Last stretch: lift your knees, pump your arms and empty the tank!';
  if (g > 2.5) return 'Proper climb: shorten your stride, stay tall and keep the effort steady.';
  if (g > 0.8) return 'Gentle rise: keep the effort the same and let the pace drop a touch.';
  if (g < -2.5) return 'Downhill: quick light feet, lean slightly forward and let gravity work.';
  if (g < -0.8) return 'Slight drop: free speed. Relax your shoulders and roll.';
  if (p > 0.7) return 'Flat and late in the race: focus on form and pick off runners ahead.';
  return 'Flat section: settle into your goal pace and stay relaxed.';
};

/* ---------- render ---------- */
let R = null;
/* ---------- training partner: "Train for this goal" opens the plan setup on the main site ---------- */
const tpLink = () => {
  const b = $('tp-go'); if (!b || !S.race || !S.dist) return;
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg' }).format(new Date());
  const up = S.race.date && S.race.date >= day;
  b.hidden = false;
  b.querySelector('.txt b').textContent = up ? 'Train for this goal' : 'Train for your next race';
  $('tp-go-txt').textContent = up ? 'A free day-by-day plan to this finish time' : 'This race is done: pick your next one and get a free plan';
  b.dataset.next = up ? '' : '1';
  if (!up) { b.href = '#'; return; }
  const p = new URLSearchParams({ tp: 1, race: S.race.id, rn: S.race.name, rd: S.race.date, km: S.dist.km, dl: S.dist.label || '', goal: Math.round(S.goal) });
  b.href = (window.TRP_MAIN || 'https://runnersplayground.com/') + '?' + p + '#diary';
};
/* main splits: a handful of stretches ending at landmarks / quarter points, instead of every km */
const keyGroups = () => {
  const n = S.splits.length; if (!n) return [];
  if (n <= 6) return S.splits.map(sp => ({ a: sp.idx, b: sp.idx }));
  const ends = new Set([n - 1]);
  (S.dist.landmarks || []).forEach(l => { const i = Math.ceil(l.km - 0.001) - 1; if (i > 0 && i < n - 1) ends.add(i); });
  if (S.dist.turnaround != null) { const i = Math.ceil(S.dist.turnaround - 0.001) - 1; if (i > 0 && i < n - 1) ends.add(i); }
  if (ends.size > 9) { const keep = [...ends].sort((x, y) => x - y), step = keep.length / 8; ends.clear(); for (let k = 1; k <= 8; k++) ends.add(keep[Math.min(keep.length - 1, Math.round(k * step) - 1)]); ends.add(n - 1); }
  if (ends.size < 4) [0.25, 0.5, 0.75].forEach(f => { const i = Math.round(f * n) - 1; if (i > 0) ends.add(i); });
  const list = [...ends].sort((x, y) => x - y); let a = 0;
  return list.map(b => { const g = { a, b }; a = b + 1; return g; }).filter(g => g.a <= g.b);
};
const groupInfo = g => {
  const ss = S.splits.slice(g.a, g.b + 1), len = ss.reduce((t, x) => t + x.len, 0), last = ss[ss.length - 1];
  const time = ss.reduce((t, x) => t + x.pace * x.len, 0), first = ss[0];
  const grade = (S.nodes[last.i1] - S.nodes[first.i0]) / (len * 1000) * 100;
  const from = g.a === 0 ? 'Start' : 'km ' + S.splits[g.a - 1].label;
  return { from, to: last.label, kms: g.a === g.b ? 'km ' + last.label : (g.a === 0 ? '0' : S.splits[g.a - 1].label) + '–' + last.label, title: last.title, cue: (ss.find(x => x.turn) || ss.reduce((m, x) => Math.abs(x.grade) > Math.abs(m.grade) ? x : m, ss[0])).cue, pace: time / len, el: last.el, tod: last.tod, grade, turn: ss.some(x => x.turn), last };
};
const renderSplits = () => {
  const gc = g => g >= 1.5 ? 'up' : g <= -1.5 ? 'down' : '';
  const arrow = g => g >= 1.5 ? '⬆️ ' : g <= -1.5 ? '⬇️ ' : '';
  $('sp-key').setAttribute('aria-pressed', !S.spAll); $('sp-all').setAttribute('aria-pressed', !!S.spAll);
  if (S.spAll) {
    $('sp-body').innerHTML = S.splits.map(sp => `<tr data-a="${sp.idx}" data-i="${sp.idx}" class="${sp.idx === S.sel ? 'sel' : ''} ${sp.turn ? 'turn' : ''}"><td><b>${esc(sp.label)}</b></td><td><b>${arrow(sp.grade)}${esc(sp.title)}</b>${sp.turn ? ' <span class="badge slow">turnaround</span>' : ''}</td><td><b>${fmtPace(sp.pace)}</b></td><td>${fmtDur(sp.el)}</td><td class="hide-sm">${sp.tod != null ? fmtTod(sp.tod) : '–'}</td></tr>`).join('');
    return;
  }
  $('sp-body').innerHTML = keyGroups().map(g => {
    const k = groupInfo(g);
    return `<tr class="key ${g.b === S.sel ? 'sel' : ''} ${k.turn ? 'turn' : ''}" data-a="${g.a}" data-i="${g.b}"><td><b>${esc(k.kms)}</b></td><td><b>${arrow(k.grade)}${esc(k.title)}</b>${k.turn ? ' <span class="badge slow">turnaround</span>' : ''}<span class="cue">${esc(k.cue)}</span></td><td class="${gc(k.grade)}"><b>${fmtPace(k.pace)}</b></td><td>${fmtDur(k.el)}</td><td class="hide-sm">${k.tod != null ? fmtTod(k.tod) : '–'}</td></tr>`;
  }).join('');
};
const courseTitle = () => {
  const n0 = Math.round(S.nodes[0]), n1 = Math.round(S.nodes[N - 1]), top = Math.round(Math.max(...S.nodes));
  const lm = S.dist.landmarks || [], st = lm.find(l => l.km <= 0.05), fin = lm.find(l => l.km >= km() - 0.3);
  $('c-title').textContent = S.dist.estimated ? (S.race.venue || 'The course') + ' · hills not mapped yet'
    : (st ? st.label : 'Start') + ' (~' + n0 + ' m) → ' + (fin ? fin.label : 'Finish') + ' (~' + n1 + ' m)' + (top > Math.max(n0, n1) + 15 ? ' · top ' + top + ' m' : '');
};
$('tp-go').addEventListener('click', e => { if (!$('tp-go').dataset.next) return; e.preventDefault(); $('race-btn').click(); setTimeout(() => { const u = document.querySelector('#ch-when [data-when=up]'); if (u && u.getAttribute('aria-pressed') !== 'true') u.click(); }, 50); });
const render = () => {
  tpLink();
  R = compute();
  const D = km();
  $('o-pace').textContent = fmtPace(R.avg);
  $('o-speed').textContent = (3600 / R.avg).toFixed(1) + ' km/h';
  $('o-tod').textContent = startSec() != null ? fmtTod(startSec() + R.target) : 'not set';
  const h = Math.floor(R.target / 3600), m = Math.floor(R.target % 3600 / 60), s = Math.round(R.target % 60);
  if (document.activeElement !== $('g-h')) $('g-h').value = h;
  if (document.activeElement !== $('g-m')) $('g-m').value = pad2(m);
  if (document.activeElement !== $('g-s')) $('g-s').value = pad2(s);
  const pr = Math.round(R.avg);
  if (document.activeElement !== $('p-m')) $('p-m').value = Math.floor(pr / 60);
  if (document.activeElement !== $('p-s')) $('p-s').value = pad2(pr % 60);
  $('p-slider').value = Math.min(900, Math.max(180, pr));
  $('mass-v').textContent = '· ' + S.mass + ' kg'; $('cad-v').textContent = '· ' + S.cad + ' steps/min';
  document.querySelectorAll('[data-strat]').forEach(c => c.setAttribute('aria-pressed', c.dataset.strat === S.strat));
  $('o-dist').textContent = D.toFixed(1).replace(/\.0$/, '') + ' km';
  courseTitle();
  $('strat-help').textContent = STRAT_HELP[S.strat];
  document.querySelectorAll('#goal-chips .chip').forEach(c => c.setAttribute('aria-pressed', parseT(c.dataset.t) === Math.round(R.target)));
  $('k-elev').textContent = '+' + Math.round(R.G) + ' / −' + Math.round(R.L) + ' m';
  $('k-net').textContent = 'climb / drop · net ' + (R.net > 0 ? '+' : '') + R.net + ' m';
  $('k-gap').textContent = fmtPace(R.gap) + ' /km';
  $('k-quad').textContent = Math.round(R.quad) + ' kJ';
  const last = S.splits[S.splits.length - 1];
  $('k-quad2').textContent = 'quad load · last km +' + Math.round(last ? last.fat : 0) + 's';
  $('k-cal').textContent = Math.round(R.kcal).toLocaleString() + ' kcal';
  renderHeat();
  $('sp-chip').textContent = D.toFixed(1) + ' km · ' + fmtDur(R.target);
  renderSplits();
  $('sp-full').innerHTML = S.splits.map(sp => {
    const gc = sp.grade >= 1.5 ? 'up' : sp.grade <= -1.5 ? 'down' : '';
    const sf = sp.cfg && SURF[sp.cfg.surface] ? `<span class="surf" style="background:${SURF[sp.cfg.surface].bg}">${SURF[sp.cfg.surface].name}</span>` : '';
    const d = Math.round(sp.diff);
    return `<tr data-i="${sp.idx}" class="${sp.idx === S.sel ? 'sel' : ''} ${sp.turn ? 'turn' : ''}"><td><b>${esc(sp.label)}</b></td><td>${sf}<b>${esc(sp.title)}</b>${sp.turn ? ' <span class="badge slow">turnaround</span>' : ''}<span class="cue">${esc(sp.cue)}</span></td><td class="${gc}">${sp.grade > 0 ? '+' : ''}${sp.grade.toFixed(1)}%</td><td><b>${fmtPace(sp.pace)}</b></td><td class="${d < 0 ? 'down' : d > 0 ? 'up' : ''}">${d === 0 ? 'even' : (d > 0 ? '+' : '') + d + 's'}</td><td>${fmtDur(sp.el)}</td><td>${sp.tod != null ? fmtTod(sp.tod) : '–'}</td><td>${sp.rpe}/10<span class="rpe"><i style="width:${sp.rpe * 10}%"></i></span></td><td>${sp.cadence}</td><td>${Math.round(sp.quad)} kJ</td></tr>`;
  }).join('');
  $('f-summary').textContent = S.dist.label + ' · goal ' + fmtDur(R.target) + ' (' + fmtPace(R.avg) + '/km)';
  tele(S.hover); draw(); saveLocal();
  if (window.BUNCH_READY) renderBunch();
};
const renderHeat = () => {
  if (!S.wx) { $('k-heat').textContent = '–'; $('k-heat2').textContent = S.race.coords ? 'race-morning weather · forecast appears about 2 weeks out' : 'race-morning weather'; return; }
  const st = startSec() || 6 * 3600, t0 = wxAt(st), t1 = wxAt(st + R.target);
  const cost = (heatCost(t0.t, t0.rh) + heatCost(t1.t, t1.rh)) / 2;
  $('k-heat').textContent = Math.round(t0.t) + '→' + Math.round(t1.t) + ' °C';
  $('k-heat2').textContent = Math.round(t0.rh) + '% humidity · heat may cost about +' + cost.toFixed(1) + '% (≈ +' + fmtDur(R.target * cost / 100) + ')';
};
const wxAt = sec => { const h = sec / 3600, i = Math.max(0, Math.min(22, Math.floor(h))), f = h - i; const T = S.wx.t, H = S.wx.rh; return { t: T[i] + (T[i + 1] - T[i]) * f, rh: H[i] + (H[i + 1] - H[i]) * f }; };

/* ---------- canvas ---------- */
const cv = $('cv'), ctx = cv.getContext('2d'), box = $('chart'), PADC = { t: 44, r: 18, b: 30, l: 46 };
/* the course picture: bright gradient bands (pink up, yellow flat, turquoise down), flags, landmarks and a little runner */
const gradCol = g => g > 1.5 ? [255, 92, 138] : g < -1.5 ? [46, 196, 182] : [255, 210, 63];
const draw = () => {
  const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
  const D = km(), pw = w - PADC.l - PADC.r, ph = h - PADC.t - PADC.b, base = PADC.t + ph;
  let lo = Math.min(...S.nodes), hi = Math.max(...S.nodes); const span = Math.max(30, hi - lo); lo -= span * 0.35; hi += span * 0.25;
  const X = i => PADC.l + i / (N - 1) * pw, Y = e => PADC.t + ph - (e - lo) / (hi - lo) * ph;
  const segM = D * 1000 / (N - 1);
  // grid + axis labels
  ctx.font = "800 11px Nunito, sans-serif"; ctx.fillStyle = '#3D4F63'; ctx.strokeStyle = 'rgba(15,34,54,.08)'; ctx.lineWidth = 1;
  const stepE = [5, 10, 20, 25, 50, 100, 200, 250, 500].find(s => (hi - lo) / s <= 5) || 500;
  for (let e = Math.ceil(lo / stepE) * stepE; e < hi; e += stepE) { const y = Y(e); ctx.beginPath(); ctx.moveTo(PADC.l, y); ctx.lineTo(w - PADC.r, y); ctx.stroke(); ctx.fillText(e + 'm', 4, y + 4); }
  // selected stretch
  if (S.sel != null && S.splits[S.sel]) { const a = S.splits[S.selFrom != null && S.selFrom <= S.sel ? S.selFrom : S.sel], sp = S.splits[S.sel]; ctx.fillStyle = 'rgba(15,34,54,.10)'; ctx.fillRect(X(a.i0), PADC.t - 6, X(sp.i1) - X(a.i0), ph + 6); }
  // coloured bands under the line
  for (let i = 0; i < N - 1; i++) {
    const g = (S.nodes[i + 1] - S.nodes[i]) / segM * 100, c = gradCol(g);
    const y0 = Math.min(Y(S.nodes[i]), Y(S.nodes[i + 1])), gr = ctx.createLinearGradient(0, y0, 0, base);
    gr.addColorStop(0, `rgba(${c},.95)`); gr.addColorStop(1, `rgba(${c},.25)`);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(X(i), base); ctx.lineTo(X(i), Y(S.nodes[i])); ctx.lineTo(X(i + 1) + 0.6, Y(S.nodes[i + 1])); ctx.lineTo(X(i + 1) + 0.6, base); ctx.closePath(); ctx.fill();
  }
  // km ticks along the ground
  const stepK = D > 60 ? 10 : D > 25 ? 5 : D > 12 ? 2 : 1;
  ctx.textAlign = 'center'; ctx.fillStyle = '#0F2236'; ctx.font = "800 11px Nunito, sans-serif";
  for (let k = 0; k <= D + 1e-6; k += stepK) { const x = X(k / D * (N - 1)); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, Y(S.nodes[Math.round(k / D * (N - 1))])); ctx.stroke(); ctx.setLineDash([]); ctx.fillText(k + (k === 0 ? ' km' : ''), x, h - 10); }
  ctx.textAlign = 'left';
  // the road: thick navy line with a white edge
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); for (let i = 0; i < N; i++) i ? ctx.lineTo(X(i), Y(S.nodes[i])) : ctx.moveTo(X(i), Y(S.nodes[i]));
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = '#0F2236'; ctx.lineWidth = 4; ctx.stroke();
  // landmarks (pins), turnaround, start + finish flags
  const lms = (S.dist.landmarks || []).filter(l => l.km > 0.3 && l.km < D - 0.3);
  if (lms.length && lms.length <= 10 && w > 360) lms.forEach((l, j) => {
    const i = Math.round(l.km / D * (N - 1)), x = X(i), y = Y(S.nodes[i]), up = j % 2 ? 22 : 40;
    ctx.strokeStyle = '#0F2236'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x, Math.max(PADC.t - 26, y - up)); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
    label(x, Math.max(PADC.t - 22, y - up), l.label.length > 22 ? l.label.slice(0, 21) + '…' : l.label, w, '#fff', '#0F2236');
  });
  if (S.dist.turnaround != null) { const tx = X(S.dist.turnaround / D * (N - 1)); ctx.setLineDash([5, 5]); ctx.strokeStyle = '#0F2236'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx, PADC.t - 8); ctx.lineTo(tx, base); ctx.stroke(); ctx.setLineDash([]); label(tx, PADC.t - 14, '↩ TURNAROUND', w); }
  ctx.font = "22px sans-serif"; ctx.textAlign = 'center';
  ctx.fillText('🚩', X(0) + 10, Y(S.nodes[0]) - 10); ctx.fillText('🏁', X(N - 1) - 10, Y(S.nodes[N - 1]) - 10);
  // the runner + pace bubble
  const hx = X(S.hover), hy = Y(S.nodes[S.hover]);
  ctx.strokeStyle = 'rgba(15,34,54,.5)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, base); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(hx, hy, 9, 0, Math.PI * 2); ctx.fillStyle = '#FFD23F'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#0F2236'; ctx.stroke();
  ctx.save(); ctx.translate(hx, hy - 22); ctx.scale(-1, 1); ctx.font = "28px sans-serif"; ctx.textAlign = 'center'; ctx.fillText('🏃', 0, 8); ctx.restore();
  const at = S.hover / (N - 1) * D, sp = S.splits[Math.min(S.splits.length - 1, Math.floor(at))];
  if (sp) label(hx, hy - 44, fmtPace(sp.pace) + '/km · ' + fmtDur(sp.el - sp.pace * (sp.b - at)), w, '#FF5C8A', '#0F2236', 12);
  ctx.textAlign = 'left';
};
const label = (x, y, text, w, bg = '#0F2236', fg = '#fff', size = 10) => { ctx.save(); ctx.textAlign = 'left'; ctx.font = `900 ${size}px Nunito, sans-serif`; const tw = ctx.measureText(text).width + 14, hgt = size + 9; const lx = Math.max(4, Math.min(w - 4 - tw, x - tw / 2)); ctx.fillStyle = bg; ctx.strokeStyle = '#0F2236'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(lx, y - hgt + 4, tw, hgt, 8) : ctx.rect(lx, y - hgt + 4, tw, hgt); ctx.fill(); if (bg !== '#0F2236') ctx.stroke(); ctx.fillStyle = bg === '#0F2236' ? '#fff' : fg; ctx.fillText(text, lx + 7, y - 1); ctx.restore(); };
const tele = i => {
  S.hover = i; $('scrub').value = i;
  const D = km(), at = i / (N - 1) * D, sp = S.splits[Math.min(S.splits.length - 1, Math.floor(at))]; if (!sp) return;
  $('t-km').textContent = 'km ' + at.toFixed(1) + ' · ' + Math.round(S.nodes[i]) + ' m';
  $('t-grade').textContent = (sp.grade > 0 ? '+' : '') + sp.grade.toFixed(1) + '%';
  $('t-pace').textContent = fmtPace(sp.pace) + ' /km';
  $('t-bio').textContent = sp.cadence + ' · ' + sp.stride + ' m';
  if (S.wx) { const tsec = (startSec() || 6 * 3600) + sp.el - sp.pace * (sp.b - at); const w = wxAt(tsec); $('t-wx').textContent = Math.round(w.t) + ' °C · ' + Math.round(w.rh) + '%'; } else $('t-wx').textContent = '–';
  $('banner').innerHTML = `<span class="pill ink">KM ${esc(sp.label)}</span> <h3 style="display:inline">${esc(sp.title)}</h3><p style="margin:8px 0 6px">${esc(sp.cue)}</p><div class="row" style="font-weight:800"><span class="pill">${fmtPace(sp.pace)}/km</span><span class="pill">at ${fmtDur(sp.el)}</span><span class="pill">${sp.grade > 0 ? '+' : ''}${sp.grade.toFixed(1)}% · ${Math.round(sp.gain)}m up ${Math.round(sp.loss)}m down</span><span class="pill pk">effort ${sp.rpe}/10</span></div>`;
};
const pointer = e => {
  const r = cv.getBoundingClientRect(), pt = e.touches ? e.touches[0] : e, pw = r.width - PADC.l - PADC.r, ph = r.height - PADC.t - PADC.b;
  const rx = Math.max(0, Math.min(pw, pt.clientX - r.left - PADC.l)), ry = Math.max(0, Math.min(ph, pt.clientY - r.top - PADC.t));
  const i = Math.round(rx / pw * (N - 1));
  if (S.down && S.mode === 'sculpt') {
    let lo = Math.min(...S.nodes), hi = Math.max(...S.nodes); const span = Math.max(30, hi - lo); lo -= span * 0.35; hi += span * 0.25;
    const target = hi - ry / ph * (hi - lo), brush = 12;
    for (let j = Math.max(0, i - brush); j <= Math.min(N - 1, i + brush); j++) { const wgt = Math.cos(Math.abs(j - i) / brush * Math.PI / 2) * 0.35; S.nodes[j] = S.nodes[j] * (1 - wgt) + target * wgt; }
    S.hover = i; render();
  } else { tele(i); draw(); }
};
cv.addEventListener('mousedown', e => { S.down = true; pointer(e); });
cv.addEventListener('mousemove', e => { if (S.down || S.mode === 'inspect') pointer(e); });
window.addEventListener('mouseup', () => { S.down = false; });
cv.addEventListener('touchstart', e => { S.down = true; pointer(e); }, { passive: true });
cv.addEventListener('touchmove', e => { if (S.mode === 'sculpt') e.preventDefault(); pointer(e); }, { passive: false });
cv.addEventListener('touchend', () => { S.down = false; });
$('scrub').addEventListener('input', e => { tele(+e.target.value); draw(); });
const setMode = m => { S.mode = m; $('m-inspect').setAttribute('aria-pressed', m === 'inspect'); $('m-sculpt').setAttribute('aria-pressed', m === 'sculpt'); box.classList.toggle('sculpt', m === 'sculpt'); if (m === 'sculpt') toast('Drag on the chart to reshape the course. Tap Reset to undo.'); };
$('m-inspect').addEventListener('click', () => setMode('inspect'));
$('m-sculpt').addEventListener('click', () => setMode('sculpt'));
$('b-reset').addEventListener('click', () => { S.nodes = S.base.slice(); render(); toast('Course reset.'); });
$('b-ghost').addEventListener('click', () => {
  if (S.ghost) { cancelAnimationFrame(S.ghost); S.ghost = null; $('b-ghost').textContent = '▶ Run my race'; return; }
  $('b-ghost').textContent = '⏸ Stop';
  let p = S.hover / (N - 1);
  if (p > 0.97) p = 0;
  const step = () => { p += 0.003; if (p >= 1) { tele(N - 1); draw(); S.ghost = null; $('b-ghost').textContent = '🔁 Run it again'; toast('🏁 Finish! Goal ' + fmtDur(R.target)); return; } tele(Math.floor(p * (N - 1))); draw(); S.ghost = requestAnimationFrame(step); };
  S.ghost = requestAnimationFrame(step);
});
new ResizeObserver(draw).observe(box);

/* ---------- inputs ---------- */
const setGoal = sec => { S.goal = Math.max(300, Math.min(30 * 3600, Math.round(sec))); render(); };
const readHMS = () => setGoal((+$('g-h').value || 0) * 3600 + (+$('g-m').value || 0) * 60 + (+$('g-s').value || 0));
['g-h', 'g-m', 'g-s'].forEach(id => $(id).addEventListener('change', readHMS));
document.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => { const f = { h: 3600, m: 60, s: 1 }[b.dataset.st]; setGoal(S.goal + f * +b.dataset.d); }));
const readPace = () => setGoal(((+$('p-m').value || 0) * 60 + (+$('p-s').value || 0)) * km());
['p-m', 'p-s'].forEach(id => $(id).addEventListener('change', readPace));
$('p-slider').addEventListener('input', e => setGoal(+e.target.value * km()));
document.querySelectorAll('[data-nudge]').forEach(b => b.addEventListener('click', () => setGoal((Math.round(S.goal / km()) + +b.dataset.nudge) * km())));
$('goal-chips').addEventListener('click', e => { const c = e.target.closest('[data-t]'); if (c) setGoal(parseT(c.dataset.t)); });
['strat-chips', 'strat-more'].forEach(id => $(id).addEventListener('click', e => { const c = e.target.closest('[data-strat]'); if (c) { S.strat = c.dataset.strat; render(); } }));
$('sp-key').addEventListener('click', () => { S.spAll = false; renderSplits(); });
$('sp-all').addEventListener('click', () => { S.spAll = true; renderSplits(); });
$('mass').addEventListener('input', e => { S.mass = +e.target.value; render(); });
$('cad').addEventListener('input', e => { S.cad = +e.target.value; render(); });
$('bus').addEventListener('input', e => { S.bus = e.target.value; saveLocal(); });
const pickSplit = e => {
  const tr = e.target.closest('tr[data-i]'); if (!tr) return;
  const b = S.splits[+tr.dataset.i], a = S.splits[tr.dataset.a != null ? +tr.dataset.a : +tr.dataset.i];
  S.sel = b.idx; S.selFrom = a.idx; S.hover = Math.round((a.i0 + b.i1) / 2); render();
  showTab('p-course');
};
$('sp-body').addEventListener('click', pickSplit);
$('sp-full').addEventListener('click', pickSplit);

/* ---------- race & distance ---------- */
const fmtDate = d => d ? d.toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : '';
const setupRace = (id, distKey) => {
  S.race = RACES.find(r => r.id === id) || RACES[0];
  S.dist = S.race.distances.find(d => d.key === distKey) || S.race.distances[0];
  $('race-sel').value = S.race.id;
  document.title = S.race.name + ' · Race Pacer';
  $('r-name').textContent = S.race.name;
  const d = raceDate(), today = new Date(); today.setHours(0, 0, 0, 0);
  const days = d ? Math.round((d - today) / 864e5) : null;
  const done = isDone(S.race);
  $('r-status').textContent = done ? 'Past race · see the results' : days === 0 ? 'Race day! Good luck' : days != null ? days + (days === 1 ? ' day to go' : ' days to go') : 'Race pacer';
  $('r-status').className = 'pill ' + (done ? 'pk' : 'ye');
  const PROV = window.PROVINCES || {};
  $('r-meta').innerHTML = [d ? esc(fmtDate(d)) : '', esc(S.race.venue || ''), S.race.province && PROV[S.race.province] ? esc(PROV[S.race.province]) : '', S.race.entryUrl ? `<a href="${esc(S.race.entryUrl)}" target="_blank" rel="noopener">Race entries</a>` : '', S.race.infoUrl ? `<a href="${esc(S.race.infoUrl)}" target="_blank" rel="noopener">Race info</a>` : '']
    .filter(Boolean).join(' · ');
  $('dist-seg').innerHTML = S.race.distances.map(x => `<button type="button" data-dist="${esc(x.key)}" aria-pressed="${x.key === S.dist.key}">${esc(x.label)}${x.start ? ' · ' + esc(x.start) : ''}</button>`).join('');
  setupDistance();
  loadWeather(); setupBoard(); showPred(); paintSave();
};
/* finished race: "I ran it" sends the race to Playground Quest, which stamps the runner's race passport */
const ranLink = () => {
  const b = $('ran-btn'); if (!b) return;
  b.hidden = !isDone(S.race) || !S.race.date;
  const q = new URLSearchParams({ ran: S.race.id, km: S.dist.km, n: S.race.name || '', dt: S.race.date || '', p: S.race.province || '', dl: S.dist.label || '' });
  b.href = 'https://runnersplayground.com/quest.html?' + q.toString();
};
const setupDistance = () => {
  ranLink();
  if (!S.dist.watchKm) S.watch = false;
  $('pr-race').textContent = (S.race.name || 'this race') + ' (' + S.dist.label + ')';
  $('watch-seg').hidden = !S.dist.watchKm;
  if (S.dist.watchKm) $('watch-seg').innerHTML = `<button type="button" data-w="0" aria-pressed="${!S.watch}">Official ${S.dist.km} km</button><button type="button" data-w="1" aria-pressed="${S.watch}">My watch says ${S.dist.watchKm.toFixed(1)} km</button>`;
  document.querySelectorAll('#dist-seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.dist === S.dist.key));
  $('goal-chips').innerHTML = (S.dist.goals || []).map(t => `<button type="button" class="chip tq" data-t="${esc(t)}">${esc(fmtDur(parseT(t)))}</button>`).join('');
  const notes = [];
  if (S.race.note) notes.push(S.race.note);
  if (S.dist.note) notes.push(S.dist.note);
  if (S.dist.estimated) notes.push('Heads up: the hills for this course are not mapped yet, so the profile is drawn flat' + ((S.dist.landmarks || []).length ? ' and the landmark distances are approximate.' : '. Got a GPX of the route? Send it in and we\'ll map it.'));
  if (S.dist.kind === 'trail') notes.push('Trail race: treat the splits as a rough guide, because footing and steep climbs change your pace a lot.');
  $('r-notice').hidden = !notes.length; $('r-notice').firstElementChild.textContent = notes.join(' ');
  S.sel = null; S.selFrom = null; S.hover = 0;
  loadNodes();
  render();
};
$('race-sel').addEventListener('change', e => { const r = RACES.find(x => x.id === e.target.value); S.goal = parseT(r.distances[0].goal) || 3600; setupRace(r.id); history.replaceState(null, '', '?race=' + r.id); });
$('dist-seg').addEventListener('click', e => { const b = e.target.closest('[data-dist]'); if (!b) return; S.dist = S.race.distances.find(x => x.key === b.dataset.dist); S.goal = parseT(S.dist.goal) || S.goal; setupDistance(); setupBoardForm(); });
$('watch-seg').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; const pace = S.goal / km(); S.watch = b.dataset.w === '1'; S.goal = pace * km(); setupDistance(); });

/* ---------- weather forecast (Open-Meteo, free) ---------- */
const loadWeather = async () => {
  S.wx = null; renderHeat();
  const d = raceDate(); if (!d || !S.race.coords) return;
  const days = (d - Date.now()) / 864e5; if (days > 15 || days < -60) return;
  const ds = S.race.date, raceId = S.race.id;
  try {
    const host = days < -1 ? 'https://archive-api.open-meteo.com/v1/archive' : 'https://api.open-meteo.com/v1/forecast';
    const r = await fetch(`${host}?latitude=${S.race.coords[0]}&longitude=${S.race.coords[1]}&hourly=temperature_2m,relative_humidity_2m&timezone=Africa%2FJohannesburg&start_date=${ds}&end_date=${ds}`);
    const j = await r.json();
    if (S.race.id !== raceId || !j.hourly) return;
    S.wx = { t: j.hourly.temperature_2m, rh: j.hourly.relative_humidity_2m };
    if (S.wx.t.some(v => v == null)) S.wx = null;
    render();
  } catch (e) { /* forecast is a bonus; ignore */ }
};

/* ---------- tabs (phones) ---------- */
/* phones show every section in one long page; this just scrolls to a section */
const showTab = id => { const el = id === 'p-course' ? $('chart') : $(id); if (el && window.openCard) window.openCard(el.matches('.panel') ? el.querySelector('.card-body') : el); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (id === 'p-course') requestAnimationFrame(draw); };

/* ---------- sharing ---------- */
const shareUrl = () => { const u = new URL(location.href.split('?')[0]); const p = new URLSearchParams({ race: S.race.id, d: S.dist.key, t: fmtHMS(S.goal), s: S.strat, w: S.watch ? 1 : 0, kg: S.mass, cad: S.cad }); if (S.bus.trim()) p.set('bus', S.bus.trim()); return u + '?' + p; };
const keyIdx = () => { const n = S.splits.length; const want = new Set([0, n - 1]); (S.dist.landmarks || []).forEach(l => want.add(Math.min(n - 1, Math.max(0, Math.ceil(l.km - 0.001) - 1)))); if (want.size < 4) [0.25, 0.5, 0.75].forEach(f => want.add(Math.round(f * (n - 1)))); return [...want].sort((a, b) => a - b); };
const message = all => {
  const lines = [`🏃 *${S.race.name.toUpperCase()} · PACE PLAN*`, `🏷️ ${S.bus.trim() || 'My race plan'} · ${S.dist.label}`, `⏱️ Goal ${fmtDur(R.target)} (${fmtPace(R.avg)}/km)${startSec() != null ? ' · finish about ' + fmtTod(startSec() + R.target) : ''}`, `📈 Course +${Math.round(R.G)} m / −${Math.round(R.L)} m · ${STRAT_HELP[S.strat].split('.')[0]}`, ''];
  lines.push(all ? '📊 *EVERY KM*' : '📍 *KEY POINTS*');
  if (all) S.splits.forEach(sp => lines.push(`• km ${sp.label}: ${fmtPace(sp.pace)}/km → ${fmtDur(sp.el)}`));
  else keyGroups().forEach(g => { const k = groupInfo(g); lines.push(`• ${k.from} → km ${k.to} (${k.title}): ${fmtPace(k.pace)}/km → ${fmtDur(k.el)}`); });
  lines.push('', '🔗 Open my plan: ' + shareUrl());
  return lines.join('\n');
};
const openModal = id => { $(id).classList.add('open'); const f = $(id).querySelector('button,a,input,textarea'); if (f) f.focus(); };
document.querySelectorAll('.modal').forEach(m => { m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) m.classList.remove('open'); }); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.modal.open').forEach(m => m.classList.remove('open')); });
const paintShr = () => { ['sh-key', 'shr-key'].forEach(id => $(id).setAttribute('aria-pressed', !S.shareAll)); ['sh-all', 'shr-all'].forEach(id => $(id).setAttribute('aria-pressed', S.shareAll)); };
const fillShare = () => { const t = message(S.shareAll); $('sh-text').value = t; $('sh-wa').href = 'https://wa.me/?text=' + encodeURIComponent(t); paintShr(); };
$('shr-key').addEventListener('click', () => { S.shareAll = false; paintShr(); });
$('shr-all').addEventListener('click', () => { S.shareAll = true; paintShr(); });
$('b-share').addEventListener('click', () => { fillShare(); openModal('mo-share'); });
$('sh-key').addEventListener('click', () => { S.shareAll = false; fillShare(); });
$('sh-all').addEventListener('click', () => { S.shareAll = true; fillShare(); });
$('sh-text').addEventListener('input', () => { $('sh-wa').href = 'https://wa.me/?text=' + encodeURIComponent($('sh-text').value); });
$('sh-copy').addEventListener('click', () => copy($('sh-text').value, 'Copied! Paste it in WhatsApp.'));
$('b-copy').addEventListener('click', () => copy(message(S.shareAll), 'Plan copied!'));
$('b-link').addEventListener('click', () => copy(shareUrl(), 'Link copied!'));
$('b-band').addEventListener('click', () => {
  $('band-head').textContent = S.race.name + ' · ' + S.dist.label;
  $('band-sub').textContent = 'Goal ' + fmtDur(R.target) + ' · ' + fmtPace(R.avg) + '/km · ' + (document.querySelector('[data-strat][aria-pressed=true]') || { textContent: '' }).textContent.replace(/^\W+\s*/, '');
  $('band-body').innerHTML = S.shareAll ? S.splits.map(sp => `<tr><td>km ${esc(sp.label)}</td><td>${fmtPace(sp.pace)}</td><td>${fmtDur(sp.el)}</td></tr>`).join('')
    : keyGroups().map(g => { const k = groupInfo(g); return `<tr><td>km ${esc(k.to)}<br><small>${esc(k.title)}</small></td><td>${fmtPace(k.pace)}</td><td>${fmtDur(k.el)}</td></tr>`; }).join('');
  openModal('mo-band');
});
$('band-print-btn').addEventListener('click', () => { try { window.print(); } catch (e) { toast('Printing is blocked here. Try on the live site.'); } });

/* ---------- leaderboard ---------- */
const distOfEntry = e => {
  const s = String(e.distance || '').toLowerCase(), list = S.race.distances;
  return list.find(d => s === d.label.toLowerCase() || s === d.key.toLowerCase()) || list.find(d => s.includes(String(d.km))) || list.find(d => d.watchKm && s.includes(String(d.watchKm))) || list.find(d => s.includes(String(Math.round(d.km)))) || null;
};
const setupBoard = () => {
  const url = lbUrl(S.race);
  $('lb-on').hidden = !url; $('lb-off').hidden = !!url;
  document.querySelector('.lb').hidden = !url;
  if (!url) { $('lb-off-msg').textContent = S.race.leaderboard && S.race.leaderboard.url === 'USE_DEFAULT' ? 'The leaderboard for this race opens as soon as your Google Sheet is connected (see SETUP.txt). Your plan above already works.' : 'There is no leaderboard for this race.'; return; }
  setupBoardForm();
  $('lb-dist').innerHTML = [['all', 'All']].concat(S.race.distances.map(d => [d.key, d.label])).map(([k, l]) => `<button type="button" class="chip" data-ld="${esc(k)}" aria-pressed="${S.lb.dist === k}">${esc(l)}</button>`).join('');
  S.lb.entries = []; S.lb.loaded = false; renderBoard(); loadBoard();
};
/* clubs & groups: only the approved list from the "Groups" tab can be picked */
const SEX_L = { F: 'Female', M: 'Male' };
const AGE_L = { JUN: 'Junior', SEN: 'Senior', VET: 'Veteran', MAS: 'Master', GM: 'Grand Master', GGM: 'Great Grand Master' };
const groupNames = () => S.lb.groups || [...new Set(boardEntries().filter(e => !e.example).map(e => String(e.club || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
const fillGroupSelect = (sel, want, extra) => {
  const names = groupNames();
  const opts = [['', 'Not in a club or group']].concat(names.map(n => [n, n]));
  if (extra && !names.includes(extra)) opts.push([extra, extra + ' (waiting for approval)']);
  if (sel.id === 'f-club') opts.push(['__new', '➕ My group isn\'t listed']);
  sel.innerHTML = opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
  sel.value = opts.some(o => o[0] === want) ? want : '';
  comboFor(sel).sync();
};
/* type-to-find for the club dropdowns: a search box that filters the list as you type.
   The real <select> stays (hidden) underneath, so everything else keeps reading its value. */
const COMBO = {};
const comboFor = sel => {
  if (COMBO[sel.id]) return COMBO[sel.id];
  const wrap = document.createElement('div'); wrap.className = 'combo';
  const inp = document.createElement('input'); inp.type = 'search'; inp.className = 'combo-in'; inp.autocomplete = 'off';
  inp.placeholder = 'Start typing your club, e.g. Legogote'; inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-expanded', 'false');
  const list = document.createElement('ul'); list.className = 'combo-list'; list.id = sel.id + '-list'; list.setAttribute('role', 'listbox'); list.hidden = true;
  inp.setAttribute('aria-controls', list.id);
  sel.parentNode.insertBefore(wrap, sel); wrap.append(inp, list, sel); sel.hidden = true; sel.tabIndex = -1;
  const lab = document.querySelector('label[for="' + sel.id + '"]'); if (lab) { inp.id = sel.id + '-q'; lab.htmlFor = inp.id; }
  const opts = () => [...sel.options].map(o => ({ v: o.value, l: o.textContent }));
  const labelOf = v => { const o = opts().find(x => x.v === v); return o && v ? o.l : ''; };
  const pick = v => { sel.value = v; inp.value = labelOf(v); close(); sel.dispatchEvent(new Event('change', { bubbles: true })); };
  const close = () => { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); };
  let hi = 0;
  const show = () => {
    const q = norm(inp.value).trim(), words = q.split(/\s+/).filter(Boolean);
    const all = opts(), special = all.filter(o => o.v === '' || o.v === '__new');
    const hits = all.filter(o => o.v && o.v !== '__new' && words.every(w => norm(o.l).includes(w)))
      .sort((a, b) => (norm(b.l).startsWith(q) - norm(a.l).startsWith(q)) || a.l.localeCompare(b.l)).slice(0, 8);
    const rows = (q ? hits : all.filter(o => o.v && o.v !== '__new').slice(0, 8)).concat(special.filter(o => o.v === '__new' || !q));
    hi = Math.min(hi, rows.length - 1);
    list.innerHTML = rows.length ? rows.map((o, i) => `<li role="option" data-v="${esc(o.v)}" aria-selected="${i === hi}">${esc(o.l)}</li>`).join('')
      + (q && !hits.length ? '<li class="none">No club by that name yet</li>' : '') : '';
    list.hidden = false; inp.setAttribute('aria-expanded', 'true');
  };
  inp.addEventListener('input', () => { hi = 0; show(); });
  inp.addEventListener('focus', () => { inp.select(); show(); });
  inp.addEventListener('keydown', e => {
    const items = [...list.querySelectorAll('li[data-v]')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.hidden) show(); hi = (hi + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); items.forEach((li, i) => li.setAttribute('aria-selected', i === hi)); }
    else if (e.key === 'Enter') { if (!list.hidden && items[hi]) { e.preventDefault(); pick(items[hi].dataset.v); } }
    else if (e.key === 'Escape') { close(); inp.value = labelOf(sel.value); }
  });
  list.addEventListener('mousedown', e => e.preventDefault());           /* keep focus while tapping a row */
  list.addEventListener('click', e => { const li = e.target.closest('li[data-v]'); if (li) pick(li.dataset.v); });
  inp.addEventListener('blur', () => setTimeout(() => {
    close();
    if (!inp.value.trim()) { if (sel.value && sel.value !== '__new') pick(''); return; }
    const exact = opts().find(o => o.v && norm(o.l) === norm(inp.value).trim());
    if (exact) { if (exact.v !== sel.value) pick(exact.v); else inp.value = exact.l; } else inp.value = labelOf(sel.value);
  }, 120));
  return (COMBO[sel.id] = { sync: () => { inp.value = labelOf(sel.value); } });
};
const fillFormGroups = () => { const sel = $('f-club'); fillGroupSelect(sel, sel.dataset.want != null ? sel.dataset.want : (store.get('myclub') || '')); $('f-newgrp').hidden = sel.value !== '__new'; };
$('f-club').addEventListener('change', e => { e.target.dataset.want = e.target.value; $('f-newgrp').hidden = e.target.value !== '__new'; if (e.target.value === '__new') $('f-ng-name').focus(); });
const setupBoardForm = () => {
  $('f-done').hidden = true; fillFormGroups(); showNamed();
  if (!$('f-sex').dataset.set) { $('f-sex').value = store.get('mysex') || ''; $('f-age').value = store.get('myage') || ''; $('f-sex').dataset.set = 1; }
  const done = isDone(S.race);
  $('lb-title').textContent = done ? '👟 Who ran my pace?' : '👟 Who\'s running my pace?';
  $('f-head').textContent = done ? 'Ran it? Add your time' : 'Count me in';
  $('f-sub').innerHTML = done ? 'Add your finish time to the count. <b>Nobody sees your name</b> unless you choose to show it.' : 'Add your goal to the count. <b>Nobody sees your name</b> unless you choose to show it.';
  $('f-actual').hidden = !done; $('f-cal').hidden = done;
  $('f-go').textContent = done ? 'Add my result' : 'Count me in';
};
/* Anonymous by default: hidden entries are saved with the name "(hidden)" and never shown to others. */
const HIDDEN = '(hidden)';
const isHidden = e => String(e.name || '').trim() === HIDDEN;
const showNamed = () => {
  const on = $('f-show').checked;
  $('f-named').hidden = !on;
  $('f-privacy').innerHTML = (on ? 'Your name, club and times show on the public brag board. A first name or nickname is fine.' : 'Your time is only counted in the pace bunches, with no name attached. Your club only shows as a runner count.') + ' <a href="https://runnersplayground.com/privacy.html">Privacy policy</a>';
  if (on) $('f-name').focus({ preventScroll: true });
};
$('f-show').addEventListener('change', showNamed);
$('e-show').addEventListener('change', () => { $('e-named').hidden = !$('e-show').checked; });
/* pace bunches: how many runners planned (or ran) this distance, grouped in time bands, no names */
function renderBunch() {
  const box = $('bunch'); if (!box || !S.race || !S.dist) return;
  const done = isDone(S.race), D = S.dist.km;
  const all = S.lb.entries.filter(e => !e.example);
  const list = all.filter(e => { const d = distOfEntry(e); return d && d.key === S.dist.key; })
    .map(e => ({ e, t: (done && parseT(e.actualTime)) || parseT(e.goalTime) })).filter(x => x.t);
  const size = (D <= 10 ? 5 : D <= 25 ? 10 : D <= 45 ? 15 : 30) * 60;
  const band = t => Math.floor(t / size) * size;
  const hm = t => { const h = Math.floor(t / 3600), m = Math.round(t % 3600 / 60); return h ? h + ':' + pad2(m) : String(m); };
  const lbl = b => (b + size <= 3600 ? hm(b) + '–' + hm(b + size) + ' min' : hm(b) + '–' + hm(b + size));
  const meB = S.goal ? band(S.goal) : null;
  const counts = {}; list.forEach(x => { const b = band(x.t); counts[b] = (counts[b] || 0) + 1; });
  const mineHere = list.filter(x => mineOf(x.e.id));
  const n = list.length, verb = done ? 'ran' : 'have planned';
  let html = `<h3>👟 ${n ? n + ' runner' + (n === 1 ? '' : 's') + ' ' + (n === 1 ? (done ? 'ran' : 'has planned') : verb) : 'Nobody has added a ' + (done ? 'time' : 'goal') + ' yet for'} ${esc(S.dist.label)}</h3>`;
  if (meB != null) {
    const k = (counts[meB] || 0) - mineHere.filter(x => band(x.t) === meB).length;
    html += `<p class="you">Your ${done ? 'time' : 'goal'} of ${fmtDur(S.goal)} puts you in the <mark>${lbl(meB)}</mark> bunch${k > 0 ? ' with ' + k + ' other' + (k === 1 ? '' : 's') + '.' : '. Be the first one in it!'}</p>`;
  }
  if (n) {
    const keys = Object.keys(counts).map(Number).concat(meB != null ? [meB] : []);
    let lo = Math.min(...keys), hi = Math.max(...keys);
    const MAX = 12;
    if ((hi - lo) / size + 1 > MAX) {
      const c = band(list.map(x => x.t).sort((a, b) => a - b)[Math.floor(n / 2)]);   /* centre on the crowd */
      lo = Math.max(lo, c - Math.floor(MAX / 2) * size); hi = lo + (MAX - 1) * size;
      if (hi > Math.max(...keys)) { hi = Math.max(...keys); lo = hi - (MAX - 1) * size; }
    }
    const meBar = meB == null ? null : Math.min(hi, Math.max(lo, meB));   /* far from the crowd: your end bar lights up */
    const rows = [];
    for (let b = lo; b <= hi; b += size) {
      let c = counts[b] || 0, name = lbl(b);
      if (b === lo) { const under = keys.filter(k => k < lo).reduce((a, k) => a + (counts[k] || 0), 0); if (under || (meB != null && meB < lo)) { c += under; name = 'under ' + hm(lo + size) + (lo + size <= 3600 ? ' min' : ''); } }
      if (b === hi) { const over = keys.filter(k => k > hi).reduce((a, k) => a + (counts[k] || 0), 0); if (over || (meB != null && meB > hi)) { c += over; name = hm(hi) + (hi <= 3600 ? ' min' : '') + ' +'; } }
      rows.push({ b, c, name });
    }
    const top = Math.max(1, ...rows.map(r => r.c));
    html += '<div class="bars" role="img" aria-label="Runners per time band">' + rows.map(r => `<div class="bar${r.b === meBar ? ' me' : ''}"><span>${r.name}</span><i style="width:${r.c ? Math.max(4, r.c / top * 100) : 0}%"></i><b>${r.c}</b></div>`).join('') + '</div>';
  } else html += '<p class="muted" style="margin:0">Add yours below, and you\'ll see the bunches fill up as your friends join in.</p>';
  const byClub = {}; all.forEach(e => { const c = String(e.club || '').trim(); if (c) byClub[c] = (byClub[c] || 0) + 1; });
  const clubs = Object.entries(byClub).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5);
  if (clubs.length) html += `<div class="clubs-out"><b>🏆 Clubs out in force${S.race.distances.length > 1 ? ' (all distances)' : ''}</b><ol>${clubs.map(([c, k]) => `<li>${esc(c)} · ${k} runner${k === 1 ? '' : 's'}</li>`).join('')}</ol></div>`;
  box.innerHTML = html;
}
const loadBoard = async () => {
  const url = lbUrl(S.race); if (!url) return;
  $('lb-refresh').textContent = 'Loading…';
  try {
    const legacy = (S.race.leaderboard || {}).legacy;
    const res = await fetch(legacy ? url : url + (url.includes('?') ? '&' : '?') + 'race=' + encodeURIComponent(S.race.id));
    const data = await res.json();
    let list = Array.isArray(data) ? data : (data.entries || []);
    if (!legacy) list = list.filter(e => !e.race || e.race === S.race.id);
    S.lb.groups = !Array.isArray(data) && Array.isArray(data.groups) ? data.groups : null;
    S.lb.entries = list; S.lb.loaded = true; fillFormGroups(); renderBoard();
  } catch (e) { $('lb-body').innerHTML = '<tr><td colspan="6">Could not load the leaderboard. Check your connection and tap Refresh.</td></tr>'; }
  finally { $('lb-refresh').textContent = 'Refresh'; }
};
const boardEntries = () => S.lb.entries.length ? S.lb.entries : (S.lb.loaded && isDone(S.race) ? (S.race.examples || []).map((e, i) => ({ ...e, id: 'ex' + i, example: true })) : []);
const renderBoard = () => {
  renderBunch();
  const all = boardEntries().filter(e => !isHidden(e) || mineOf(e.id));
  $('lb-example').hidden = !all.some(e => e.example);
  const used = new Set(all.map(e => String(e.club || '').trim()).filter(Boolean));
  const clubs = groupNames().filter(c => used.has(c)).concat([...used].filter(c => !groupNames().includes(c))).sort((a, b) => a.localeCompare(b));
  $('lb-sex').innerHTML = [['', 'Open (everyone)'], ['F', 'Female'], ['M', 'Male']].map(([k, l]) => `<button type="button" class="chip tq" data-ls="${k}" aria-pressed="${S.lb.sex === k}">${l}</button>`).join('');
  $('lb-age').innerHTML = [['', 'All ages']].concat(Object.entries(AGE_L)).map(([k, l]) => `<button type="button" class="chip tq" data-la="${k}" aria-pressed="${S.lb.age === k}">${l}</button>`).join('');
  [...S.lb.clubs].forEach(c => { if (!clubs.includes(c) && all.length) S.lb.clubs.delete(c); });
  $('lb-clubs').innerHTML = `<button type="button" class="chip tq" data-lc="" aria-pressed="${S.lb.clubs.size === 0}">All runners</button>` + clubs.map(c => `<button type="button" class="chip tq" data-lc="${esc(c)}" aria-pressed="${S.lb.clubs.has(c)}">${esc(c)}</button>`).join('') + (clubs.length ? '' : '<span class="muted">Clubs appear here once runners add them.</span>');
  document.querySelectorAll('#lb-dist .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.ld === S.lb.dist));
  $('r-fast').setAttribute('aria-pressed', S.lb.rank === 'fastest'); $('r-pace').setAttribute('aria-pressed', S.lb.rank === 'pacing');
  $('lb-note').textContent = S.lb.rank === 'pacing' ? 'Pacing champion: closest to their own goal wins. Beating your goal wins a tie.' : S.lb.dist === 'all' ? 'Fastest: ranked by average pace, so different distances compare fairly.' : 'Fastest: ranked by finish time.';
  const rows = all.map(e => {
    const d = distOfEntry(e), dk = d ? d.km : parseFloat(e.distance) || null;
    const g = parseT(e.goalTime), a = parseT(e.actualTime);
    return { e, d, dk, g, a, ap: a && dk ? a / dk : null, gp: g && dk ? g / dk : null, diff: a && g ? a - g : null, club: String(e.club || '').trim() };
  }).filter(r => (S.lb.dist === 'all' || (r.d && r.d.key === S.lb.dist)) && (S.lb.clubs.size === 0 || S.lb.clubs.has(r.club)) && (!S.lb.sex || r.e.sex === S.lb.sex) && (!S.lb.age || r.e.age === S.lb.age));
  const fin = rows.filter(r => r.a), pend = rows.filter(r => !r.a);
  if (S.lb.rank === 'fastest') fin.sort((x, y) => S.lb.dist === 'all' ? x.ap - y.ap : x.a - y.a);
  else fin.sort((x, y) => (Math.abs(x.diff ?? 1e9) - Math.abs(y.diff ?? 1e9)) || ((x.diff ?? 1e9) - (y.diff ?? 1e9)));
  if (!rows.length) { $('lb-body').innerHTML = `<tr><td colspan="6">${all.length ? 'Nobody matches these filters yet.' : 'Nobody has chosen to show their name yet. Brave enough to be first? 😎'}</td></tr>`; return; }
  const who = r => `<b>${isHidden(r.e) ? 'You' : esc(r.e.name || 'Runner')}</b>${isHidden(r.e) ? ' <span class="badge slow">hidden from others</span>' : ''}${r.e.example ? ' <span class="badge slow">Example</span>' : ''}${mineOf(r.e.id) ? ` <span class="badge good">you</span> <button type="button" class="edit-me" data-edit="${esc(r.e.id)}">Edit</button>` : ''}${r.club ? `<br><span class="club">${esc(r.club)}</span>` : ''}`;
  const medal = i => i < 3 ? `<span class="medal" style="background:${['#FFD23F', '#E4EEF6', '#FFC2D4'][i]}">${i + 1}</span>` : '#' + (i + 1);
  let html = fin.map((r, i) => {
    const vs = r.diff == null ? '–' : `<span class="badge ${r.diff <= 0 ? 'good' : 'slow'}">${r.diff <= 0 ? '−' : '+'}${fmtDur(Math.abs(r.diff))}</span>`;
    return `<tr><td>${medal(i)}</td><td>${who(r)}</td><td>${esc(r.d ? r.d.label : r.e.distance)}</td><td>${r.g ? fmtDur(r.g) : '–'}<br><span class="muted">${r.gp ? fmtPace(r.gp) + '/km' : ''}</span></td><td><b>${fmtDur(r.a)}</b><br><span class="muted">${r.ap ? fmtPace(r.ap) + '/km' : ''}</span></td><td>${vs}</td></tr>`;
  }).join('');
  if (fin.length && pend.length) html += `<tr><td colspan="6" class="muted" style="text-align:left;font-weight:900">Still to log their time (${pend.length})</td></tr>`;
  html += pend.map(r => `<tr><td>–</td><td>${who(r)}</td><td>${esc(r.d ? r.d.label : r.e.distance)}</td><td>${r.g ? fmtDur(r.g) : '–'}<br><span class="muted">${r.gp ? fmtPace(r.gp) + '/km' : ''}</span></td><td>${r.e.example || (r.e.locked && !mineOf(r.e.id)) ? '–' : `<button type="button" class="btn sm pk" data-log="${esc(r.e.id)}">Log time</button>`}</td><td class="muted">pending</td></tr>`).join('');
  $('lb-body').innerHTML = html;
};
$('lb-dist').addEventListener('click', e => { const c = e.target.closest('[data-ld]'); if (c) { S.lb.dist = c.dataset.ld; renderBoard(); } });
$('lb-clubs').addEventListener('click', e => {
  const c = e.target.closest('[data-lc]'); if (!c) return;
  if (!c.dataset.lc) S.lb.clubs.clear(); else S.lb.clubs.has(c.dataset.lc) ? S.lb.clubs.delete(c.dataset.lc) : S.lb.clubs.add(c.dataset.lc);
  store.set('clubs', [...S.lb.clubs]); renderBoard();
});
$('lb-sex').addEventListener('click', e => { const c = e.target.closest('[data-ls]'); if (c) { S.lb.sex = c.dataset.ls; renderBoard(); } });
$('lb-age').addEventListener('click', e => { const c = e.target.closest('[data-la]'); if (c) { S.lb.age = c.dataset.la; renderBoard(); } });
$('r-fast').addEventListener('click', () => { S.lb.rank = 'fastest'; renderBoard(); });
$('r-pace').addEventListener('click', () => { S.lb.rank = 'pacing'; renderBoard(); });
$('lb-refresh').addEventListener('click', loadBoard);
window.BUNCH_READY = true;
/* entries added from this device: [{ id, key, race }] — the key lets only this device edit or remove them */
const mine = () => store.get('mine') || [];
const mineOf = id => mine().find(m => String(m.id) === String(id));
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const post = body => fetch(lbUrl(S.race), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
$('goal-form').addEventListener('submit', async e => {
  e.preventDefault();
  const show = $('f-show').checked, name = show ? $('f-name').value.trim() : HIDDEN, isNew = $('f-club').value === '__new';
  const club = isNew ? $('f-ng-name').value.trim() : $('f-club').value, sex = show ? $('f-sex').value : '', age = show ? $('f-age').value : '';
  if (!name) { toast('Please add your name, or untick "Show my name".'); $('f-name').focus(); return; }
  if (isNew && !club) { toast('Please add the name of your group.'); $('f-ng-name').focus(); return; }
  const done = isDone(S.race);
  const actual = (+$('fa-h').value || 0) * 3600 + (+$('fa-m').value || 0) * 60 + (+$('fa-s').value || 0);
  if (done && actual <= 0) { toast('Please add your actual finish time.'); return; }
  $('f-go').disabled = true; $('f-go').textContent = 'Saving…';
  try {
    const id = String(Date.now()), key = newKey();
    await post({ action: 'add_goal', race: S.race.id, id, key, name, club, sex, age, distance: S.dist.label, goalTime: fmtHMS(S.goal) });
    store.set('mine', mine().concat(isNew ? { id, key, race: S.race.id, pending: club } : { id, key, race: S.race.id }));
    if (acct()) acct().saveEntry({ id, key, race: S.race.id }).catch(() => {});
    if (isNew) { post({ action: 'group_request', group: club, town: $('f-ng-town').value.trim(), name }).catch(() => {}); $('f-ng-name').value = ''; $('f-ng-town').value = ''; $('f-club').dataset.want = ''; fillFormGroups(); }
    if (show) { store.set('mysex', sex); store.set('myage', age); }
    if (done) await post({ action: 'log_actual', race: S.race.id, id, key, actualTime: fmtHMS(actual) });
    if (!isNew) store.set('myclub', club);
    $('f-done-msg').textContent = done ? `${show ? name + ' is' : 'You\'re'} counted: ${fmtDur(actual)} for ${S.dist.label}. Well run!` : `${show ? name + ' is' : 'You\'re'} in the ${S.dist.label} bunch at ${fmtDur(S.goal)}${show ? '' : ' (no name shown)'}! Set a reminder to log your real time after the race.`;
    $('f-gcal').href = gcalUrl(); $('f-done').hidden = false; $('f-name').value = '';
    toast(show ? 'You\'re on the brag board!' : 'You\'re counted in your bunch!'); await loadBoard();
  } catch (err) { toast('Could not save. Check your connection and try again.'); }
  finally { $('f-go').disabled = false; $('f-go').textContent = isDone(S.race) ? 'Add my result' : 'Add my goal'; }
});
/* ---------- edit or remove my own leaderboard entry ---------- */
const hmsTo = p => (+$(p + '-h').value || 0) * 3600 + (+$(p + '-m').value || 0) * 60 + (+$(p + '-s').value || 0);
const hmsFrom = (p, t) => { $(p + '-h').value = t ? Math.floor(t / 3600) : ''; $(p + '-m').value = t ? pad2(Math.floor(t % 3600 / 60)) : ''; $(p + '-s').value = t ? pad2(t % 60) : ''; };
$('lb-body').addEventListener('click', e => {
  const b = e.target.closest('[data-edit]'); if (!b) return;
  const en = S.lb.entries.find(x => String(x.id) === b.dataset.edit); if (!en) return;
  S.lb.editing = en.id;
  $('e-show').checked = !isHidden(en); $('e-named').hidden = isHidden(en);
  $('e-name').value = isHidden(en) ? '' : (en.name || '');
  const pend = (mineOf(en.id) || {}).pending;
  fillGroupSelect($('e-club'), en.club || (pend || ''), en.club ? '' : pend);
  $('e-sex').value = en.sex || ''; $('e-age').value = en.age || '';
  $('e-dist').textContent = en.distance || '';
  hmsFrom('eg', parseT(en.goalTime)); hmsFrom('ea', parseT(en.actualTime));
  $('e-msg').textContent = '';
  openModal('mo-edit');
});
const entryCall = async body => { const r = await post(body); const j = await r.json().catch(() => ({})); if (!j.ok) throw new Error(j.error || 'Could not save.'); return j; };
$('e-save').addEventListener('click', async () => {
  const m = mineOf(S.lb.editing); if (!m) return;
  const name = $('e-show').checked ? $('e-name').value.trim() : HIDDEN, g = hmsTo('eg'), a = hmsTo('ea');
  if (!name) { $('e-msg').textContent = 'Please add your name, or untick "Show my name".'; return; }
  if (g <= 0) { $('e-msg').textContent = 'Please add your goal time.'; return; }
  $('e-save').disabled = true;
  try { await entryCall({ action: 'edit_entry', id: m.id, key: m.key, name, club: $('e-club').value, sex: $('e-sex').value, age: $('e-age').value, goalTime: fmtHMS(g), actualTime: a > 0 ? fmtHMS(a) : '' }); $('mo-edit').classList.remove('open'); toast('Your entry is updated.'); await loadBoard(); }
  catch (err) { $('e-msg').textContent = err.message; }
  finally { $('e-save').disabled = false; }
});
$('e-del').addEventListener('click', async () => {
  const m = mineOf(S.lb.editing); if (!m) return;
  if (!confirm('Remove yourself from this leaderboard? This cannot be undone.')) return;
  $('e-del').disabled = true;
  try { await entryCall({ action: 'delete_entry', id: m.id, key: m.key }); store.set('mine', mine().filter(x => String(x.id) !== String(m.id))); if (acct()) acct().removeEntry(m.id).catch(() => {}); $('mo-edit').classList.remove('open'); toast('Your entry has been removed.'); await loadBoard(); }
  catch (err) { $('e-msg').textContent = err.message; }
  finally { $('e-del').disabled = false; }
});

/* ---------- delete everything this pacer saved on this device ---------- */
$('wipe').addEventListener('click', async () => {
  const list = mine();
  if (!confirm('Delete your pacer data from this device' + (list.length ? ` and remove your ${list.length} leaderboard ${list.length === 1 ? 'entry' : 'entries'}` : '') + '? This cannot be undone.')) return;
  for (const m of list) {
    const race = RACES.find(r => r.id === m.race) || S.race;
    try { await fetch(lbUrl(race), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'delete_entry', id: m.id, key: m.key }) }); } catch (e) {}
  }
  try { Object.keys(localStorage).filter(k => k.indexOf('trp-pacer-') === 0).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  alert('Done. Your pacer data has been deleted from this device.'); location.href = location.pathname + '?race=' + S.race.id;
});

const reminderUTC = () => { const [h, m] = (S.race.logReminder || '13:00').split(':').map(Number); const d = raceDate() || new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), h - 2, m)); };
const icsStamp = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const gcalUrl = () => { const a = reminderUTC(), b = new Date(a.getTime() + 30 * 60000); return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('Log my ' + S.race.name + ' time') + '&dates=' + icsStamp(a) + '/' + icsStamp(b) + '&details=' + encodeURIComponent('Log your actual finish time on the leaderboard: ' + location.href.split('#')[0]) + '&location=' + encodeURIComponent(S.race.venue || ''); };
$('f-ics').addEventListener('click', () => {
  const a = reminderUTC(), b = new Date(a.getTime() + 30 * 60000);
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Runners Playground//Race Pacer//EN', 'BEGIN:VEVENT', 'UID:' + S.race.id + '-' + Date.now() + '@runnersplayground', 'DTSTAMP:' + icsStamp(new Date()), 'DTSTART:' + icsStamp(a), 'DTEND:' + icsStamp(b), 'SUMMARY:Log my ' + S.race.name + ' time', 'DESCRIPTION:Log your actual finish time: ' + location.href.split('#')[0], 'LOCATION:' + (S.race.venue || ''), 'BEGIN:VALARM', 'TRIGGER:-PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Log your race time', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), link = document.createElement('a');
  link.href = url; link.download = S.race.id + '-reminder.ics'; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$('lb-body').addEventListener('click', e => {
  const b = e.target.closest('[data-log]'); if (!b) return;
  const en = S.lb.entries.find(x => String(x.id) === b.dataset.log); if (!en) return;
  S.lb.editing = en.id; const g = parseT(en.goalTime) || 3600;
  $('a-who').textContent = en.name + ' · ' + en.distance + ' · goal ' + fmtDur(g);
  $('a-h').value = Math.floor(g / 3600); $('a-m').value = pad2(Math.floor(g % 3600 / 60)); $('a-s').value = pad2(g % 60);
  openModal('mo-actual');
});
$('a-save').addEventListener('click', async () => {
  const t = (+$('a-h').value || 0) * 3600 + (+$('a-m').value || 0) * 60 + (+$('a-s').value || 0);
  if (t <= 0) { toast('Enter your finish time.'); return; }
  $('a-save').disabled = true; $('a-save').textContent = 'Saving…';
  try { await post({ action: 'log_actual', race: S.race.id, id: S.lb.editing, key: (mineOf(S.lb.editing) || {}).key || '', actualTime: fmtHMS(t) }); $('mo-actual').classList.remove('open'); toast('Time logged. Well run!'); await loadBoard(); }
  catch (e) { toast('Could not save. Try again.'); }
  finally { $('a-save').disabled = false; $('a-save').textContent = 'Save my time'; }
});

/* ---------- route requests ---------- */
$('req-form').addEventListener('submit', async e => {
  e.preventDefault();
  const url = window.LEADERBOARD_URL, msg = $('q-msg');
  if (!url) { msg.textContent = 'Requests open as soon as the Google Sheet is connected. Please try again soon.'; return; }
  const f = $('q-gpx').files[0];
  if (f && f.size > 2 * 1024 * 1024) { msg.textContent = 'That file is over 2 MB. Please send a smaller GPX.'; return; }
  const mail = $('q-mail').value.trim();
  if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { msg.textContent = 'Please check the email address, or leave it empty.'; return; }
  $('q-go').disabled = true; $('q-go').textContent = 'Sending…'; msg.textContent = '';
  try {
    const gpx = f ? await f.text() : '';
    if (gpx && !/<gpx[\s>]/i.test(gpx)) throw new Error('That file does not look like a GPX route.');
    await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'route_request', race: $('q-race').value.trim(), date: $('q-date').value, distances: $('q-dist').value.trim(), place: $('q-place').value.trim(), name: $('q-name').value.trim(), email: mail, note: $('q-note').value.trim(), gpxName: f ? f.name : '', gpx }) });
    $('req-form').reset(); msg.textContent = 'Thank you! Your request is in. Watch this page for your race.'; toast('Route request sent!');
  } catch (err) { msg.textContent = (err.message && err.message.startsWith('That file') ? err.message : 'Could not send. Check your connection and try again.'); }
  finally { $('q-go').disabled = false; $('q-go').textContent = 'Send request'; }
});


/* ---------- member login (shared with the main site) ----------
   Logged-in members: leaderboard entries follow them to any device, their name is filled in,
   and "Use my diary runs" fills Predict my time from their Run Diary. */
const acct = () => window.TRP_ACCOUNT && window.TRP_ACCOUNT.user ? window.TRP_ACCOUNT : null;
window.addEventListener('trp-auth', async e => {
  const u = e.detail && e.detail.user, prof = e.detail && e.detail.profile;
  if (!u) return;
  if (prof && prof.name && !$('f-name').value) $('f-name').value = prof.name;
  try {
    const theirs = await acct().entries(), have = new Set(mine().map(m => String(m.id)));
    const add = theirs.filter(x => x.id && x.key && !have.has(String(x.id))).map(x => ({ id: String(x.id), key: x.key, race: x.race }));
    const known = new Set(theirs.map(x => String(x.id)));
    mine().filter(m => !known.has(String(m.id))).forEach(m => acct().saveEntry(m).catch(() => {})); /* entries made on this device before logging in */
    if (add.length) { store.set('mine', mine().concat(add)); renderBoard(); }
  } catch (err) { /* leaderboard still works with this device's entries */ }
});
/* ---------- personal race prediction ----------
   Runner enters recent runs: distance, time, effort, optional climb.
   1. Each run becomes a flat-road race effort (climb removed, easy runs scaled up to race effort).
   2. Riegel's formula stretches it to this race's distance, but the slow-down grows with distance
      (real club runners fade more than elite runners): ^1.06 up to a half, ^1.08 from half to
      marathon, ^1.12 beyond the marathon (walk breaks, eating, the last 30 km of an ultra).
   3. Runs are blended: races & hard runs and runs close to the race distance count most.
   4. Long-race fitness: for races over 15 km the prediction is slowed when the longest recent run
      or the weekly km (last 6 weeks) is short of what that distance needs (up to about +16%).
   5. This course's hills (the pacer's own terrain model) and the race-morning heat forecast are added. */
const EFFORT = { race: { f: 1, w: 4, name: 'Race / time trial' }, hard: { f: 0.975, w: 3, name: 'Hard' }, steady: { f: 0.93, w: 2, name: 'Steady' }, easy: { f: 0.87, w: 1, name: 'Easy' } };
const P = { runs: store.get('runs') || [{}, {}, {}], on: false, res: null, base: store.get('base') || null };
const readTime = raw => { const v = String(raw || '').trim().replace(/[hms ]+/g, ':').replace(/:+$/, ''); if (/^\d+(\.\d+)?$/.test(v)) return +v * 60; return parseT(v); };
/* Runs come only from the Run Diary (no typing here). The runs used are shown as small chips. */
const validRuns = () => P.runs.filter(r => parseFloat(String(r.d || '').replace(',', '.')) > 0 && readTime(r.t));
function drawRuns() {
  const list = validRuns();
  $('pr-runs').innerHTML = list.length ? '<span class="muted" style="font-weight:800;font-size:14px">Using:</span>' + list.map(r => `<span class="pr-chip">${esc(r.d)} km · ${esc(r.t)}${r.e && r.e !== 'steady' ? ' · ' + esc(EFFORT[r.e] ? EFFORT[r.e].name.split(' ')[0] : r.e) : ''}</span>`).join('') : '';
  $('pr-runs').hidden = !list.length;
}
/* time ratio for stretching a run of d km to D km, with the slow-down growing per distance band */
const STRETCH = [[0, 1.06], [21.1, 1.08], [42.2, 1.12]];
function stretch(d, D) {
  if (D <= d) return Math.pow(D / d, 1.06);
  let f = 1, a = d;
  STRETCH.forEach(([from, k], i) => {
    const to = i + 1 < STRETCH.length ? STRETCH[i + 1][0] : Infinity;
    const lo = Math.max(a, from), hi = Math.min(D, to);
    if (hi > lo) { f *= Math.pow(hi / lo, k); }
  });
  return f;
}
/* long-race fitness from the last 6 weeks: longest run and average weekly km */
function baseFit(list) {
  const now = Date.now(), runs = (list || []).filter(r => r.km > 0 && (now - new Date(r.d + 'T12:00:00')) / 864e5 <= 42);
  if (!runs.length) return null;
  const first = runs.reduce((a, r) => r.d < a ? r.d : a, runs[0].d);
  const weeks = Math.min(6, Math.max(2, (now - new Date(first + 'T12:00:00')) / (7 * 864e5)));
  return { longest: Math.max(...runs.map(r => r.km)), weekly: runs.reduce((a, r) => a + r.km, 0) / weeks };
}
function fitCost(D, b) {
  if (!b || D < 15) return null;
  const longNeed = D <= 42.2 ? Math.min(32, D * 0.75) : Math.min(50, 32 + (D - 42.2) * 0.4);
  const weekNeed = D <= 25 ? 25 : D <= 42.2 ? 25 + (D - 25) * 1.45 : Math.min(80, 50 + (D - 42.2) * 0.6);
  const scale = D < 25 ? (D - 15) / 10 : 1;
  const pLong = 0.10 * Math.max(0, 1 - b.longest / longNeed), pWeek = 0.06 * Math.max(0, 1 - b.weekly / weekNeed);
  return { pct: (pLong + pWeek) * scale * 100, longNeed, weekNeed };
}
function predictFlat() {
  const D = S.dist.km, out = [];
  P.runs.forEach(r => {
    const d = parseFloat(String(r.d || '').replace(',', '.')), t = readTime(r.t), e = EFFORT[r.e || 'steady'];
    if (!(d >= 0.8 && d <= 60) || !t) return;
    const pace = t / d; if (pace < 150 || pace > 1080) return;          // between 2:30 and 18:00 per km
    const climb = Math.max(0, Math.min(2000, parseFloat(r.c) || 0));
    const flat = Math.max(t * 0.85, t - climb * 0.5);                   // about 50 s per 100 m of climbing
    const pred = flat * e.f * stretch(d, D);
    out.push({ pred, w: e.w / (1 + Math.abs(Math.log(D / d))) / (D / d > 8 ? 2 : 1), hard: e.w >= 3 });
  });
  if (!out.length) return null;
  const W = out.reduce((a, x) => a + x.w, 0), mu = out.reduce((a, x) => a + x.w * Math.log(x.pred), 0) / W;
  const sd = Math.sqrt(out.reduce((a, x) => a + x.w * (Math.log(x.pred) - mu) ** 2, 0) / W);
  const far = Math.max(0, Math.log(D / Math.max(...P.runs.map(r => parseFloat(String(r.d || '').replace(',', '.')) || 0))) / Math.log(8));
  const band = Math.min(0.14, Math.max(out.some(x => x.hard) ? 0.025 : 0.05, sd) + 0.03 * far);
  const fit = fitCost(D, P.base);
  return { flat: Math.exp(mu) * (1 + (fit ? fit.pct : 0) / 100), band, n: out.length, fit };
}
function showPred() {
  if (!P.on || !R) return;
  const f = predictFlat(); if (!f) { $('pr-out').hidden = true; return; }
  const k = R.gap > 0 ? R.target / (R.gap * km()) : 1;                  // this course vs a flat road
  const course = f.flat * (S.watch && S.dist.watchKm ? S.dist.watchKm / S.dist.km : 1) * k;
  let cost = null;
  if (S.wx) { const st = startSec() || 6 * 3600, a = wxAt(st), b = wxAt(st + course); cost = (heatCost(a.t, a.rh) + heatCost(b.t, b.rh)) / 2; }
  const fin = course * (1 + (cost || 0) / 100);
  P.res = fin;
  $('pr-lab').textContent = 'Your predicted ' + S.dist.label + ' time';
  $('pr-final').textContent = fmtDur(fin);
  $('pr-pace').textContent = fmtPace(fin / km()) + ' /km';
  $('pr-range').textContent = 'Likely between ' + fmtDur(fin * (1 - f.band)) + ' and ' + fmtDur(fin * (1 + f.band)) + ' · ' + fmtPace(fin / km()) + ' /km · from ' + f.n + (f.n === 1 ? ' run' : ' runs');
  $('pr-flat').textContent = fmtDur(f.flat);
  $('pr-fit').innerHTML = !f.fit ? '' : f.fit.pct < 0.5
    ? '💪 Your recent long runs and weekly km are ready for ' + esc(S.dist.label) + ': no slow-down added.'
    : '🐢 <b>+' + f.fit.pct.toFixed(1) + '%</b> added for long-race fitness. Last 6 weeks: longest run ' + Math.round(P.base.longest) + ' km (aim for about ' + Math.round(f.fit.longNeed) + '), about ' + Math.round(P.base.weekly) + ' km a week (aim for about ' + Math.round(f.fit.weekNeed) + '). It drops as your long runs grow.';
  $('pr-fit').hidden = !f.fit;
  const dh = course - f.flat;
  $('pr-hill').textContent = fmtDur(course);
  $('pr-hill2').textContent = S.dist.estimated ? 'course hills not mapped yet' : 'with this course\'s hills (' + (dh >= 0 ? '+' : '−') + fmtDur(Math.abs(dh)) + ')';
  $('pr-heat').textContent = cost == null ? '–' : fmtDur(fin);
  $('pr-heat2').textContent = cost == null ? 'heat added when the forecast appears (about 2 weeks out)' : cost > 0 ? 'with race-morning heat (+' + cost.toFixed(1) + '%)' : 'race morning looks cool: no heat penalty';
  $('pr-out').hidden = false;
}
/* One recent run (no diary needed): pick a distance, type the time, get the prediction.
   The run counts as a race effort. Remembered on this phone only. */
const ONE = store.get('one') || { km: '5', t: '' };
const oneKm = () => ONE.km === 'other' ? parseFloat(String($('pr-other').value).replace(',', '.')) : parseFloat(ONE.km);
function drawOne() {
  document.querySelectorAll('#pr-km .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.km === ONE.km));
  $('pr-other-wrap').hidden = ONE.km !== 'other';
  $('pr-time').placeholder = { '5': '28:30', '10': '58:00', '21.1': '2:05:00' }[ONE.km] || '45:00';
}
$('pr-km').addEventListener('click', e => { const c = e.target.closest('[data-km]'); if (!c) return; ONE.km = c.dataset.km; drawOne(); (ONE.km === 'other' ? $('pr-other') : $('pr-time')).focus(); });
function predictOne() {
  const info = $('pr-info'), err = $('pr-err'); err.textContent = ''; info.textContent = '';
  const d = oneKm(), raw = $('pr-time').value.trim(), t = readTime(raw);
  if (!(d >= 1 && d <= 60)) { err.textContent = 'Type the distance of your run in km (1 to 60).'; $('pr-other').focus(); return; }
  if (!t) { err.textContent = 'Type your time, e.g. 28:30 or 1:58:20.'; $('pr-time').focus(); return; }
  const pace = t / d;
  if (pace < 150 || pace > 1080) { err.textContent = 'That time looks off for ' + d + ' km. Check the minutes and seconds (use h:mm:ss for an hour or more).'; $('pr-time').focus(); return; }
  ONE.t = raw; if (ONE.km === 'other') ONE.other = String(d); store.set('one', ONE);
  P.runs = [{ d: String(d), t: fmtDur(t), e: 'race', c: '' }]; P.base = null; store.set('runs', P.runs); store.set('base', null);
  drawRuns(); P.on = true; showPred();
  info.textContent = S.dist.km / d > 4
    ? 'That\'s a big jump from ' + d + ' km to ' + S.dist.label + ', so treat this as a rough guide. A recent longer run (like a 21.1 km) gives a better guess.'
    : 'Tap "Use this pace" to set your splits.';
}
$('pr-go').addEventListener('click', predictOne);
['pr-time', 'pr-other'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); predictOne(); } }));
if (ONE.t) $('pr-time').value = ONE.t;
if (ONE.other) $('pr-other').value = ONE.other;
drawOne();
$('pr-use').addEventListener('click', () => { if (!P.res) return; setGoal(P.res); toast('Goal set to ' + fmtDur(P.res) + '. Your splits are ready!'); });
drawRuns(); if (validRuns().length) P.on = true;

/* ---------- race chooser (search + province filter) ---------- */
const CH = { prov: store.get('prov') || 'all', when: 'up', q: '' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const drawChooser = () => {
  const PROV = window.PROVINCES || {};
  const pool = RACES.filter(r => CH.when === 'past' ? isDone(r) : !isDone(r));
  const counts = {}; pool.forEach(r => { counts[r.province || '?'] = (counts[r.province || '?'] || 0) + 1; });
  $('ch-prov').innerHTML = `<button type="button" data-p="all" aria-pressed="${CH.prov === 'all'}">All SA <span>${pool.length}</span></button>` +
    Object.keys(PROV).filter(k => counts[k]).map(k => `<button type="button" data-p="${k}" aria-pressed="${CH.prov === k}" title="${esc(PROV[k])}">${esc(PROV[k])} <span>${counts[k]}</span></button>`).join('');
  const words = norm(CH.q).split(/\s+/).filter(Boolean);
  const list = pool.filter(r => CH.prov === 'all' || r.province === CH.prov)
    .filter(r => { const hay = norm([r.name, r.venue, PROV[r.province], r.distances.map(x => x.label).join(' ')].join(' ')); return words.every(w => hay.includes(w)); })
    .sort((a, b) => CH.when === 'past' ? String(b.date).localeCompare(String(a.date)) : String(a.date || '9').localeCompare(String(b.date || '9')));
  let month = '';
  $('ch-list').innerHTML = list.length ? list.map(r => {
    const dt = r.date ? new Date(r.date + 'T00:00:00') : null;
    const m = dt ? MONTHS[dt.getMonth()] + ' ' + dt.getFullYear() : 'Date TBC';
    const head = m !== month ? (month = m, `<h3 class="ch-month">${esc(m)}</h3>`) : '';
    const dists = r.distances.map(x => x.label.replace(/ \(.*\)$/, '')).join(' · ');
    return head + `<button type="button" class="ch-item${S.race && r.id === S.race.id ? ' on' : ''}" data-id="${esc(r.id)}">
      <span class="ch-date"><b>${dt ? dt.getDate() : '?'}</b>${dt ? esc(MONTHS[dt.getMonth()].slice(0, 3)) : ''}</span>
      <span class="ch-txt"><b>${esc(r.name)}</b><small>${esc(r.venue || '')}</small><small class="ch-d">${esc(dists)}</small></span>
      <span class="ch-tag">${esc(r.province || '')}</span></button>`;
  }).join('') : `<p class="ch-none">No races match. Try another province or search word.</p>`;
  document.querySelectorAll('#ch-when button').forEach(b => b.setAttribute('aria-pressed', b.dataset.when === CH.when));
};
const openChooser = () => { CH.when = S.race && isDone(S.race) ? 'past' : 'up'; $('ch-q').value = CH.q = ''; drawChooser(); $('chooser').hidden = false; document.body.style.overflow = 'hidden'; const on = document.querySelector('.ch-item.on'); if (on) on.scrollIntoView({ block: 'center' }); setTimeout(() => $('ch-q').focus({ preventScroll: true }), 50); };
const closeChooser = () => { $('chooser').hidden = true; document.body.style.overflow = ''; $('race-btn').focus(); };
$('race-btn').addEventListener('click', openChooser);
$('ch-close').addEventListener('click', closeChooser);
$('chooser').addEventListener('click', e => { if (e.target === $('chooser')) closeChooser(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('chooser').hidden) closeChooser(); });
$('ch-q').addEventListener('input', e => { CH.q = e.target.value; drawChooser(); });
$('ch-prov').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; CH.prov = b.dataset.p; store.set('prov', CH.prov); drawChooser(); });
$('ch-when').addEventListener('click', e => { const b = e.target.closest('[data-when]'); if (!b) return; CH.when = b.dataset.when; drawChooser(); });
$('ch-list').addEventListener('click', e => {
  const b = e.target.closest('[data-id]'); if (!b) return;
  const sel = $('race-sel'); sel.value = b.dataset.id; sel.dispatchEvent(new Event('change'));
  closeChooser(); window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* ---------- fold-away cards: heading at the top, tap to open/close ----------
   Every card starts closed on every visit, so the page always looks neat.
   (Open/closed is no longer remembered.) */
(() => {
  try { localStorage.removeItem('trp-pacer-folds'); } catch (e) {}   /* old remembered state */
  const cards = [...document.querySelectorAll('main .card.fold')];
  const slug = t => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
  const setOpen = (c, open) => {
    c.classList.toggle('shut', !open);
    c.querySelector('.card-tog').setAttribute('aria-expanded', open);
    c.querySelector('.card-tog').setAttribute('aria-label', (open ? 'Close ' : 'Open ') + c.dataset.title);
    if (open && c.id === 'pr-card' && $('pr-out').hidden && !c.dataset.tried) { c.dataset.tried = 1; setTimeout(() => $('pr-time').focus({ preventScroll: true }), 50); }
  };
  cards.forEach((c, i) => {
    const h = c.querySelector('h2'); if (!h) return;
    const key = c.id === 'pr-card' ? 'predict-my-time' : (c.closest('section') || {}).id + '-' + i;
    c.dataset.fold = key; c.dataset.title = (h.firstChild ? h.firstChild.textContent : h.textContent).trim() || 'section';
    const body = document.createElement('div'); body.className = 'card-body'; body.id = 'fold-' + i;
    while (c.firstChild) body.appendChild(c.firstChild);
    h.remove();
    const top = document.createElement('div'); top.className = 'card-top';
    top.innerHTML = `<button type="button" class="card-tog" aria-controls="${body.id}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7l6 6 6-6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
    top.prepend(h);
    c.append(top, body);
    top.addEventListener('click', e => { if (e.target.closest('a,input,select')) return; setOpen(c, c.classList.contains('shut')); });
    setOpen(c, false);
  });
  window.openCard = el => { const c = el && el.closest && el.closest('.card'); if (c && c.classList.contains('shut')) setOpen(c, true); };
  if ($('fold-all')) $('fold-all').addEventListener('click', e => { const b = e.target.closest('[data-fold]'); if (!b) return; cards.forEach(c => c.dataset.fold && setOpen(c, b.dataset.fold === 'open')); });
  // a link or jump to something inside a closed (or hidden, like the request form) card opens that card first
  const reveal = t => { const c = t.closest('.card'); if (c && c.hidden) c.hidden = false; window.openCard(t.matches('.card') ? t.firstElementChild : t); };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const t = document.getElementById(a.getAttribute('href').slice(1)); if (t) reveal(t); }, true);
  if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) reveal(t); }
  // keep the current page visible in the top menu on phones
  const cur = document.querySelector('.trp-links [aria-current]');
  if (cur) { const bar = cur.parentElement, over = cur.offsetLeft - bar.offsetLeft + cur.offsetWidth - bar.clientWidth; if (over > 0) bar.scrollLeft = over + 8; }
})();

/* ---------- remember + boot ---------- */
/* ---------- saved races: "☆ Save race" → My races in the Run Diary (members, saved in their account) ---------- */
let SAVED = new Map(), savedTimer = null;
const savedDoc = () => ({ id: S.race.id, name: S.race.name, date: S.race.date || '', province: S.race.province || '', venue: S.race.venue || '', d: S.dist.key, label: S.dist.label, km: S.dist.km, goal: Math.round(S.goal) });
const sameSaved = (a, b) => a && b && a.d === b.d && Math.abs((a.goal || 0) - (b.goal || 0)) < 1;
const saveMsg = t => { const m = $('save-msg'); if (!m) return; m.textContent = t; clearTimeout(m._t); m._t = setTimeout(() => { m.textContent = ''; }, 3500); };
function paintSave() {
  const b = $('save-btn'); if (!b || !S.race) return;
  const on = SAVED.has(S.race.id);
  b.setAttribute('aria-pressed', on); b.innerHTML = on ? '★ Saved' : '☆ Save race';
  b.title = on ? 'In My races in your Run Diary. Tap to remove.' : 'Save this race to My races in your Run Diary';
}
const loadSaved = async () => {
  const a = acct(); SAVED = new Map();
  if (a && a.saved) { try { (await a.saved()).forEach(r => SAVED.set(r.id, r)); } catch (e) {} }
  paintSave();
};
window.addEventListener('trp-auth', loadSaved);
const queueSavedUpdate = () => {
  if (!S.race || !SAVED.has(S.race.id)) return;
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => {
    const a = acct(), doc = savedDoc(); if (!a || !SAVED.has(doc.id) || sameSaved(SAVED.get(doc.id), doc)) return;
    SAVED.set(doc.id, doc); a.saveRace(doc).catch(() => {});
  }, 2000);
};
$('save-btn') && $('save-btn').addEventListener('click', async () => {
  const a = acct();
  if (!a) { saveMsg('Log in to save races to your Run Diary.'); window.TRP_ACCOUNT && window.TRP_ACCOUNT.open('in'); return; }
  const doc = savedDoc(), was = SAVED.has(doc.id);
  if (was) SAVED.delete(doc.id); else SAVED.set(doc.id, doc);
  paintSave();
  try {
    if (was) { await a.unsaveRace(doc.id); saveMsg('Removed from My races.'); }
    else { await a.saveRace(doc); saveMsg('Saved to My races in your Run Diary.'); }
  } catch (e) {
    if (was) SAVED.set(doc.id, doc); else SAVED.delete(doc.id);
    paintSave(); saveMsg('Could not save right now. Please try again.');
  }
});
const saveLocal = () => { store.set('last', { race: S.race.id, d: S.dist.key, goal: Math.round(S.goal), strat: S.strat, kg: S.mass, cad: S.cad, bus: S.bus, w: S.watch }); queueSavedUpdate(); };
const boot = () => {
  if (!RACES.length) { $('r-name').textContent = 'No races yet: add one in races.js'; return; }
  const opt = r => `<option value="${esc(r.id)}">${esc(r.name)}${r.date ? ' · ' + esc(fmtDate(new Date(r.date + 'T00:00:00'))) : ''}</option>`;
  const up = RACES.filter(r => !isDone(r)).sort((a, b) => String(a.date || '9').localeCompare(String(b.date || '9')));
  const past = RACES.filter(isDone).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  $('race-sel').innerHTML = (up.length ? `<optgroup label="Upcoming races">${up.map(opt).join('')}</optgroup>` : '') + (past.length ? `<optgroup label="Past races">${past.map(opt).join('')}</optgroup>` : '');
  const q = new URLSearchParams(location.search), last = store.get('last') || {};
  const fromUrl = q.has('race');
  const lastRace = RACES.find(r => r.id === last.race);
  const race = RACES.find(r => r.id === q.get('race')) || (lastRace && !isDone(lastRace) ? lastRace : null) || up[0] || lastRace || RACES[0];   /* no link → a remembered race only if it's still coming up, else the next race */
  const dist = race.distances.find(d => d.key === (fromUrl ? q.get('d') : last.race === race.id ? last.d : null)) || race.distances[0];
  const src = fromUrl ? { goal: parseT(q.get('t')), strat: q.get('s'), kg: +q.get('kg'), cad: +q.get('cad'), bus: q.get('bus'), w: q.get('w') === '1' } : (last.race === race.id ? last : {});
  S.goal = src.goal || parseT(dist.goal) || 3600;
  if (STRAT_HELP[src.strat]) S.strat = src.strat;
  if (src.kg >= 40 && src.kg <= 120) S.mass = src.kg;
  if (src.cad >= 150 && src.cad <= 200) S.cad = src.cad;
  S.bus = src.bus || ''; S.watch = !!src.w;
  $('mass').value = S.mass; $('cad').value = S.cad; $('bus').value = S.bus;
  setupRace(race.id, dist.key);
};
boot();
/* ---------- quick answer: "Your time in 30 seconds" ----------
   For new visitors with no diary runs: one recent race (or a goal time) gives this race's
   predicted time straight away, using the same maths as "Predict from my Run Diary",
   and sets it as the goal so the km splits are ready below. Remembered on this phone. */
(() => {
  if (!$('quick')) return;
  const Q = Object.assign({ mode: 'recent', km: 5, t: '', goals: {} }, store.get('quick') || {});
  const rk = () => $('race-sel').value + '|' + (S.dist && S.dist.key || '');
  const fill = () => { $('qk-t').value = Q.mode === 'goal' ? (Q.goals[rk()] || '') : Q.t; };
  const paint = () => {
    document.querySelectorAll('[data-qk]').forEach(b => { const on = b.dataset.qk === Q.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    document.querySelectorAll('.qk-dist [data-km]').forEach(b => b.classList.toggle('on', +b.dataset.km === Q.km));
    $('qk-recent').hidden = Q.mode !== 'recent'; $('qk-goal').hidden = Q.mode !== 'goal';
    $('qk-t').placeholder = Q.mode === 'goal' ? 'e.g. 55:00 or 2:10:00' : 'e.g. 28:30 or 1:55:00';
  };
  const run = (quiet) => {
    const t = readTime($('qk-t').value), err = $('qk-err');
    err.textContent = '';
    if (!t) { if (!quiet) err.textContent = 'Type a time like 28:30 (minutes:seconds) or 1:55:00 (hours:minutes:seconds).'; $('qk-out').hidden = true; return; }
    if (!R) return;
    let fin;
    if (Q.mode === 'goal') {
      fin = t;
      $('qk-lab').textContent = 'Your goal for ' + S.dist.label;
      $('qk-sub').textContent = fmtPace(fin / km()) + ' /km on average. Your km splits are ready below.';
    } else {
      const pace = t / Q.km;
      if (pace < 150 || pace > 1080) { if (!quiet) err.textContent = 'That time looks off for ' + Q.km + ' km. Check the hours and minutes.'; $('qk-out').hidden = true; return; }
      const keep = P.runs, keepOn = P.on;
      P.runs = [{ d: String(Q.km), t: $('qk-t').value, e: 'race' }]; P.on = true;
      showPred(); fin = P.res;
      P.runs = keep; P.on = keepOn; if (!keepOn) $('pr-out').hidden = true;
      if (!fin) return;
      $('qk-lab').textContent = 'Your predicted ' + S.dist.label + ' time';
      $('qk-sub').textContent = fmtPace(fin / km()) + ' /km' + (S.dist.estimated ? ' · course hills not mapped yet' : ' · this course\'s hills included') + (S.wx ? ' · race-morning heat included' : '') + '. Set as your goal: your km splits are ready below.';
    }
    $('qk-time').textContent = fmtDur(fin);
    $('qk-out').hidden = false;
    setGoal(fin);
    if (Q.mode === 'goal') Q.goals[rk()] = $('qk-t').value; else Q.t = $('qk-t').value;
    store.set('quick', Q);
  };
  document.querySelector('.qk-tabs').addEventListener('click', e => { const b = e.target.closest('[data-qk]'); if (!b) return; Q.mode = b.dataset.qk; paint(); fill(); $('qk-out').hidden = true; if ($('qk-t').value) run(true); $('qk-t').focus(); });
  document.querySelector('.qk-dist').addEventListener('click', e => { const b = e.target.closest('[data-km]'); if (!b) return; Q.km = +b.dataset.km; paint(); if ($('qk-t').value) run(true); });
  $('qk-go').addEventListener('click', () => run(false));
  $('qk-t').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(false); } });
  // another race or distance picked: work it out again
  const again = () => setTimeout(() => { fill(); if ($('qk-t').value) run(true); else $('qk-out').hidden = true; }, 60);
  $('race-sel').addEventListener('change', again);
  $('dist-seg').addEventListener('click', again);
  paint();
  setTimeout(() => { if (Q.mode === 'goal' && !Q.goals[rk()] && Q.t) { Q.mode = 'recent'; paint(); } fill(); if ($('qk-t').value) run(true); }, 300);
})();
}
