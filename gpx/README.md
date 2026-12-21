# Course hills from GPX files

Drop a GPX file of a race route in this folder and the race pacer shows that course's real hills
a minute or two later. No code to edit.

## 1. Get a GPX file of the route
Any of these work, as long as the file has heights in it:
- **Your own run of the race on Strava** (on a computer): open the activity › the **⋯** button › **Export GPX**.
- **Garmin Connect** (on a computer): open the activity › the gear icon › **Export to GPX**.
- **A club member's run**: ask them to export it the same way and send it to you.
- **The organiser's route file**, if they publish one or send it to you.
- **Route requests** from the pacer's "Request a race" form land in your Google Drive folder
  "Runners Playground route requests". Download one from there.

A recording of last year's race is perfect. Planned routes from route-planning sites only work
if they include heights.

## 2. Name it `<race-id>_<km>.gpx`
- **race-id** is the part after `?race=` in the pacer link,
  e.g. `pacer.runnersplayground.com/?race=elands` → `elands`
- **km** is the distance as the pacer shows it: `42.2`, `21.1`, `10`, `4.9`…

Examples: `elands_42.2.gpx` · `jock-of-the-bushveld_21.1.gpx` · `kosmos_10.gpx`

## 3. Upload it here
On GitHub: open the **race-pacer** repository › **gpx** folder › **Add file** › **Upload files** ›
choose the file › **Commit changes**. That's it.

GitHub then works out the hills (Actions tab › "Race pages" shows ✓ when it's done):
- the distance is stretched to the official race distance (GPS watches over- or under-measure a little),
- GPS height wobble is smoothed out,
- the total climb is worked out and shown on the pacer and on the race's Google page.

To replace a course, upload a better file with the same name. To remove it, delete the file.

If a file can't be used (wrong name, a race or distance that isn't in the race list, no heights,
or a track much longer or shorter than the race), it's skipped: the "Race pages" run on the
Actions tab says why.
