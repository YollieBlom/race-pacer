/**
 * THE RUNNERS PLAYGROUND — RACE LEADERBOARD (Google Apps Script)
 * One Google Sheet holds the goals and finish times for EVERY race.
 * Columns: id | race | name | club | distance | goalTime | actualTime | created | updated | key | sex | age
 *  sex: M / F / empty.  age: JUN SEN VET MAS GM GGM / empty. Both optional, only used for leaderboard filters.
 *
 * Setup: see SETUP.txt. You only deploy this once; new races just work.
 */

const SHEET_NAME = 'Entries';
const HEADERS = ['id', 'race', 'name', 'club', 'distance', 'goalTime', 'actualTime', 'created', 'updated', 'key', 'sex', 'age'];
const SEXES = ['M', 'F'];
const AGES = ['JUN', 'SEN', 'VET', 'MAS', 'GM', 'GGM'];
/* 'key' is a private code kept on the runner's own device. Only that device can edit or remove the entry.
   It is never sent back out with the leaderboard. Entries added before keys existed can only be changed in the sheet. */

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:I').setNumberFormat('@'); // store everything as plain text
  }
  return sh;
}

function requests_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Route requests');
  if (!sh) {
    sh = ss.insertSheet('Route requests');
    sh.getRange(1, 1, 1, 10).setValues([['received', 'race', 'date', 'distances', 'place', 'name', 'email', 'note', 'gpx file', 'status']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:J').setNumberFormat('@');
  }
  return sh;
}

/* ---------- CLUBS & GROUPS ----------
 * The "Groups" tab is the ONLY list runners can pick from. Only you edit it.
 * group | also matches | town | show
 *  group         the name exactly as it should appear, e.g. Legogote Villagers
 *  also matches  other spellings people typed before, comma separated, e.g. LVRC, Legogote
 *                (their entries then show under the proper name)
 *  show          yes / no  (no = hidden from the list and the leaderboard)
 * The first time this runs it fills the tab with the clubs runners already typed, so you can tidy them.
 *
 * The "Group requests" tab collects "my group isn't listed" requests:
 * received | group | town | name | email | status
 * To approve one, add it to the Groups tab. The runner's entry shows the group from then on.
 */
const GROUP_HEADERS = ['group', 'also matches', 'town', 'show'];
const gkey_ = v => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

function groupsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Groups');
  if (!sh) {
    sh = ss.insertSheet('Groups');
    sh.getRange(1, 1, 1, GROUP_HEADERS.length).setValues([GROUP_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:D').setNumberFormat('@');
    const rows = sheet_().getDataRange().getDisplayValues(), seen = {};
    for (let i = 1; i < rows.length; i++) { const c = String(rows[i][3] || '').trim(); if (c && !seen[gkey_(c)]) seen[gkey_(c)] = c; }
    const list = Object.keys(seen).map(k => [seen[k], '', '', 'yes']).sort((a, b) => a[0].localeCompare(b[0]));
    if (list.length) sh.getRange(2, 1, list.length, 4).setValues(list);
  }
  return sh;
}

/* { names: ['Legogote Villagers', ...], match: { 'legogotevillagers': 'Legogote Villagers', 'lvrc': ... } } */
function groups_() {
  const rows = groupsSheet_().getDataRange().getDisplayValues();
  const names = [], match = {};
  for (let i = 1; i < rows.length; i++) {
    const name = String(rows[i][0] || '').trim();
    if (!name || String(rows[i][3] || 'yes').trim().toLowerCase() === 'no') continue;
    names.push(name); match[gkey_(name)] = name;
    String(rows[i][1] || '').split(',').forEach(a => { if (gkey_(a)) match[gkey_(a)] = name; });
  }
  names.sort((a, b) => a.localeCompare(b));
  return { names: names, match: match };
}

function groupRequests_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Group requests');
  if (!sh) {
    sh = ss.insertSheet('Group requests');
    sh.getRange(1, 1, 1, 6).setValues([['received', 'group', 'town', 'name', 'email', 'status']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:F').setNumberFormat('@');
  }
  return sh;
}

const pick_ = (v, list) => list.indexOf(String(v || '').toUpperCase()) >= 0 ? String(v).toUpperCase() : '';
const noFormula_ = v => String(v || '').replace(/^[=+\-@]+/, '');

function routeFolder_() {
  const name = 'Runners Playground route requests';
  const it = DriveApp.getFoldersByName(name);
  return it.hasNext() ? it.next() : DriveApp.createFolder(name);
}

/* ---------- BLOG ----------
 * The "Blog" tab: one article per row. Columns:
 * publish | date | category | title | summary | body | image | color
 *  publish  yes / no   (only "yes" rows show on the website)
 *  date     the article date (newest shows first)
 *  body     the article. Leave an empty line between paragraphs.
 *           Lines starting with "- " become a bullet list.
 *  image    optional photo link (a Google Drive share link works)
 *  color    optional: turquoise, yellow or pink
 */
const BLOG_HEADERS = ['publish', 'date', 'category', 'title', 'summary', 'body', 'image', 'color'];

function blogSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Blog');
  if (!sh) {
    sh = ss.insertSheet('Blog');
    sh.getRange(1, 1, 1, BLOG_HEADERS.length).setValues([BLOG_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    const today = Utilities.formatDate(new Date(), 'Africa/Johannesburg', 'yyyy-MM-dd');
    sh.getRange(2, 1, 3, BLOG_HEADERS.length).setValues([
      ['yes', today, 'Pacing', 'Why your easy runs should feel too easy', 'Slow down on easy days and your hard days get better.', 'Easy runs build your engine without wrecking your legs. If you can chat in full sentences, you are at the right pace.\n\nMost runners go too fast on easy days and too slow on hard days. Slow down on easy days and your hard days get better.', '', 'turquoise'],
      ['yes', today, 'Race day', 'Your night-before race checklist', 'Kit, fuel, alarm, repeat.', '- Lay out your kit and pin your number\n- Charge your watch and set two alarms\n- Eat a familiar dinner, nothing new\n- Plan how you get to the start and arrive 45 minutes early\n\nNothing new on race day: no new shoes, gels or breakfast.', '', 'yellow'],
      ['yes', today, 'Hills', 'Make friends with hills', 'Simple form tips for strong climbs and safe descents.', 'Going up: shorten your stride, lean slightly from the ankles and drive your arms. Aim for even effort, not even pace.\n\nGoing down: relax, let gravity help and keep your feet under you. Walking the steepest bits is smart, not cheating.', '', 'pink']
    ]);
    sh.getRange('F:F').setWrap(true);
    sh.setColumnWidth(6, 420);
  }
  return sh;
}

/* ---------- NEWSLETTER ----------
 * The "Newsletter" tab: one sign-up per row.
 * joined | name | email | source | status
 * status starts as "subscribed". Type "unsubscribed" if someone asks to be taken off.
 * Download as CSV (File > Download) to move the list to Brevo or Mailchimp later.
 */
function newsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Newsletter');
  if (!sh) {
    sh = ss.insertSheet('Newsletter');
    sh.getRange(1, 1, 1, 5).setValues([['joined', 'name', 'email', 'source', 'status']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:E').setNumberFormat('@');
  }
  return sh;
}

function driveImage_(url) {
  const u = String(url || '').trim();
  const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
  if (m) return 'https://lh3.googleusercontent.com/d/' + m[1] + '=w1200';
  return /^https:\/\//i.test(u) ? u : '';
}

function posts_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('posts');
  if (hit) return JSON.parse(hit);
  const rows = blogSheet_().getDataRange().getValues();
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (String(r[0]).trim().toLowerCase() !== 'yes' || !String(r[3]).trim()) continue;
    const d = r[1] instanceof Date ? Utilities.formatDate(r[1], 'Africa/Johannesburg', 'yyyy-MM-dd') : String(r[1]).trim();
    out.push({ date: d, category: String(r[2]).trim(), title: String(r[3]).trim(), summary: String(r[4]).trim(), body: String(r[5]), image: driveImage_(r[6]), color: String(r[7]).trim() });
  }
  out.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  try { cache.put('posts', JSON.stringify(out), 60); } catch (err) {}
  return out;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
}

/* row number (1-based) of an entry id, or 0 */
function findRow_(sh, id) {
  if (!id) return 0;
  const ids = sh.getRange(1, 1, sh.getLastRow(), 1).getDisplayValues();
  for (let i = 1; i < ids.length; i++) if (ids[i][0] === id) return i + 1;
  return 0;
}

function validTime_(t) {
  return /^\d{1,2}:\d{2}:\d{2}$/.test(t);
}

/** GET  ...exec?race=westvaal  -> { entries: [...] } for that race
 *  GET  ...exec?action=posts     -> { posts: [...] } published blog articles */
function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'posts') return json_({ posts: posts_() });
  const race = clean_(e && e.parameter && e.parameter.race, 40).toLowerCase();
  const sh = sheet_();
  const rows = sh.getDataRange().getDisplayValues();
  const g = groups_();
  const entries = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0]) continue;
    if (race && String(r[1]).toLowerCase() !== race) continue;
    // club only shows once it is an approved group; sex/age are only used for filters on the site
    entries.push({ id: r[0], race: r[1], name: r[2], club: g.match[gkey_(r[3])] || '', distance: r[4], goalTime: r[5], actualTime: r[6], locked: !!r[9], sex: r[10] || '', age: r[11] || '' });   // locked = has a private key (the key itself is never sent)
  }
  return json_({ entries: entries, groups: g.names });
}

/** POST (text/plain JSON)
 *  { action:'add_goal',   race, id, name, club, sex, age, distance, goalTime }
 *  { action:'log_actual', race, id, key, actualTime }
 *  { action:'edit_entry', id, key, name, club, sex, age, goalTime, actualTime }   (actualTime '' = clear it)
 *  { action:'group_request', group, town, name, email }
 *  { action:'delete_entry', id, key }
 *  { action:'route_request', race, date, distances, place, name, email, note, gpxName, gpx }
 *  { action:'newsletter', name, email, source }
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const sh = sheet_();
    const now = new Date().toISOString();

    if (body.action === 'add_goal') {
      const id = clean_(body.id, 30) || String(Date.now());
      const race = clean_(body.race, 40).toLowerCase();
      const name = clean_(body.name, 40);
      const goal = clean_(body.goalTime, 8);
      if (!race || !name || !validTime_(goal)) return json_({ ok: false, error: 'Missing race, name or goal time.' });
      sh.appendRow([id, race, noFormula_(name), noFormula_(clean_(body.club, 40)), clean_(body.distance, 20), goal, '', now, now, clean_(body.key, 40), pick_(body.sex, SEXES), pick_(body.age, AGES)]);
      if (sh.getRange(1, 12).getValue() !== 'age') sh.getRange(1, 10, 1, 3).setValues([['key', 'sex', 'age']]).setFontWeight('bold');
      return json_({ ok: true, id: id });
    }

    if (body.action === 'log_actual') {
      const id = clean_(body.id, 30);
      const actual = clean_(body.actualTime, 8);
      if (!id || !validTime_(actual)) return json_({ ok: false, error: 'Missing id or time.' });
      const i = findRow_(sh, id);
      if (i) {
        const saved = String(sh.getRange(i, 10).getValue() || '');
        if (saved && saved !== clean_(body.key, 40)) return json_({ ok: false, error: 'Only the runner who added this entry can log its time.' });
        sh.getRange(i, 7).setValue(actual);
        sh.getRange(i, 9).setValue(now);
        return json_({ ok: true });
      }
      return json_({ ok: false, error: 'Runner not found.' });
    }

    if (body.action === 'edit_entry' || body.action === 'delete_entry') {
      const id = clean_(body.id, 30), key = clean_(body.key, 40);
      const i = findRow_(sh, id);
      if (!i) return json_({ ok: false, error: 'Entry not found.' });
      const saved = String(sh.getRange(i, 10).getValue() || '');
      if (!saved || saved !== key) return json_({ ok: false, error: 'You can only change entries added from this phone or computer.' });
      if (body.action === 'delete_entry') { sh.deleteRow(i); return json_({ ok: true }); }
      const name = clean_(body.name, 40), goal = clean_(body.goalTime, 8), actual = clean_(body.actualTime, 8);
      if (!name || !validTime_(goal) || (actual && !validTime_(actual))) return json_({ ok: false, error: 'Check the name and times.' });
      sh.getRange(i, 3, 1, 5).setValues([[noFormula_(name), noFormula_(clean_(body.club, 40)), sh.getRange(i, 5).getValue(), goal, actual]]);
      sh.getRange(i, 9).setValue(now);
      sh.getRange(i, 11, 1, 2).setValues([[pick_(body.sex, SEXES), pick_(body.age, AGES)]]);
      return json_({ ok: true });
    }

    if (body.action === 'route_request') {
      const race = clean_(body.race, 80), place = clean_(body.place, 120), date = clean_(body.date, 10);
      if (!race || !place || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return json_({ ok: false, error: 'Missing race, date or place.' });
      let fileUrl = '';
      const gpx = String(body.gpx || '');
      if (gpx) {
        if (gpx.length > 2 * 1024 * 1024 || !/<gpx[\s>]/i.test(gpx)) return json_({ ok: false, error: 'GPX file not accepted.' });
        const folder = routeFolder_();
        const fname = (date + ' ' + race).replace(/[^\w .-]/g, '').slice(0, 80) + '.gpx';
        fileUrl = folder.createFile(fname, gpx, 'application/gpx+xml').getUrl();
      }
      requests_().appendRow([now, race, date, clean_(body.distances, 40), place, clean_(body.name, 40), clean_(body.email, 80), clean_(body.note, 300), fileUrl, 'new']);
      return json_({ ok: true });
    }

    if (body.action === 'group_request') {
      const group = noFormula_(clean_(body.group, 40));
      if (!group) return json_({ ok: false, error: 'Please add the group name.' });
      if (groups_().match[gkey_(group)]) return json_({ ok: true, already: true });
      groupRequests_().appendRow([now, group, noFormula_(clean_(body.town, 60)), noFormula_(clean_(body.name, 40)), clean_(body.email, 80), 'new']);
      return json_({ ok: true });
    }

    if (body.action === 'newsletter') {
      const email = clean_(body.email, 120).toLowerCase();
      if (!/^[^\s@=+\-][^\s@]*@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json_({ ok: false, error: 'Please check your email address.' });
      const ns = newsSheet_();
      const last = ns.getLastRow();
      if (last > 1) {
        const emails = ns.getRange(2, 3, last - 1, 1).getDisplayValues();
        for (let i = 0; i < emails.length; i++) {
          if (String(emails[i][0]).toLowerCase() === email) {
            ns.getRange(i + 2, 5).setValue('subscribed');
            return json_({ ok: true, already: true });
          }
        }
      }
      const name = clean_(body.name, 40).replace(/^[=+\-@]+/, '');
      ns.appendRow([now, name, email, clean_(body.source, 40).replace(/^[=+\-@]+/, ''), 'subscribed']);
      return json_({ ok: true });
    }

    return json_({ ok: false, error: 'Unknown action.' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
