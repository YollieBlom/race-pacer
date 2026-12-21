/* =====================================================================
   COURSE HILLS FROM GPX FILES — made by tools/gpx-to-profile.js. Don't edit by hand:
   add or replace a file in the gpx/ folder instead (see gpx/README.md).
   Loaded after races.js and races-calendar.js; it swaps the flat or rough course
   of each listed race distance for the mapped one.
   ===================================================================== */
window.ROUTE_PROFILES = {};
(function () {
  const P = window.ROUTE_PROFILES, rough = /not mapped|drawn as|rough outline|rough shape|steady drop|drawn flat|real course also|m of climbing/i;
  (window.RACES || []).forEach(r => (r.distances || []).forEach(d => {
    const p = P[r.id + '|' + d.km]; if (!p) return;
    d.profile = p.profile; d.climb = p.climb; d.estimated = false; d.outline = false; d.mapped = true;
    const keep = String(d.note || '').split(/(?<=\.)\s+/).filter(s => s && !rough.test(s));
    d.note = ['Hills mapped from a GPS recording of the route (about ' + p.climb.toLocaleString('en-ZA') + ' m of climbing).'].concat(keep).join(' ');
  }));
})();
