/* =====================================================================
   THE RUNNERS PLAYGROUND — SA RACE CALENDAR (Dec 2026 – Sep 2027)
   ---------------------------------------------------------------------
   Short-form race list. Each line becomes a full race pacer, with goal
   times worked out from the distance (and climb, for trails/ultras).
   Races with a detailed course (Westvaal, Mataffin, Kaapsehoop) live in
   races.js. When a race here gets a real course profile, move it to
   races.js (or just add a profile: line to its distance below).

   race(id, name, date, province, venue, coords, distances, extra)
     province   MP GP WC KZN EC FS NW NC LP
     coords     [lat, lon] for the race-morning weather, or null
     extra      { note, infoUrl, entryUrl, kind: "trail" }
     Entries (open / closing date / full) are set in the ENTRIES list at the bottom.
   d(km, start, extra)
     extra      { label, cutoff: "6:30", climb: 664 (metres up in total),
                  goal / goals (optional: otherwise worked out from the distance),
                  note, profile, outline: true (rough shape, not mapped),
                  landmarks, kind: "trail", watchKm }

   Sources: race reports "South Africa Running Race Dataset" and
   "Mpumalanga 6-Month Race Data" (data as of 29 Nov 2026), plus the
   official Two Oceans, Comrades and Cape100 announcements.
   ===================================================================== */
(function () {
  const race = (id, name, date, province, venue, coords, distances, extra = {}) =>
    ({ id, name, date, province, venue, coords, distances, leaderboard: { url: "USE_DEFAULT" }, auto: true, ...extra });
  const d = (km, start = null, extra = {}) => ({ km, start, ...extra });
  const ULTRA_TBC = "The ultra distance isn't published yet; we'll add it as soon as it is.";
  const TBC = "Date still to be confirmed by the organisers.";

  const LIST = [
    /* ---------------- MPUMALANGA ---------------- */
    race("twilight-trail-white-river", "Twilight Trail Run – White River", "2026-12-04", "MP", "MTO Trail Centre, Swartfontein, White River", [-25.30, 31.00],
      [d(8, "17:30"), d(4, "17:30")], { kind: "trail", note: "Forest trails in low light: bring a headlamp. Dogs welcome on a leash.", infoUrl: "https://www.entryninja.com/events/84823" }),
    race("running-meets-rhythm", "Running Meets Rhythm", "2026-12-11", "MP", "Mbombela (venue TBC)", [-25.47, 30.97],
      [d(5)], { kind: "trail", note: "Silent-disco twilight run with dance stops about every km: a social run, not a race. One listing says 4 Dec, so check the date." }),
    race("the-drive-trail", "The Drive Trail Run", "2026-12-13", "MP", "The Drive Nelspruit, N4 west of Mbombela", [-25.445534, 30.878254],
      [d(10), d(5)], { kind: "trail", note: "Registration on the day from 05:30 (start time TBC).", infoUrl: "https://lowveldtrailrunning.co.za/races/the-drive-trail-run/" }),
    race("mthunzi-15", "Mthunzi 15 km", "2026-12-16", "MP", "Mkhuhlu / Hazyview", [-24.99, 31.25],
      [d(15, "06:00")], { note: "Details still awaiting the organiser. Expect strong December heat." }),
    race("saps-run-for-education", "SAPS Mpumalanga Run for Education", "2027-01-09", "MP", "Steelcrest High School, Middelburg", [-25.77, 29.46],
      [d(21.1), d(10), d(4.9)]),
    race("quanis", "Quanis Race", "2027-01-16", "MP", "Communio Church, West Acres, Mbombela", [-25.47, 30.95],
      [d(10, "06:30"), d(4.9, "06:30")], { note: "First Lowveld road race of 2027: a great 10 km benchmark.", infoUrl: "https://legogotevillagers.co.za/local-races/quanis-race-2027/" }),
    race("shalom-half", "Shalom Half Marathon", "2027-01-23", "MP", "AJ Swanepoel Stadium, Ermelo", [-26.53, 29.98],
      [d(21.1, "07:00"), d(10, "07:00"), d(4.9, "07:00")], { note: "Start time based on 2026." }),
    race("blue-mining-mmc", "Blue Mining MMC 5-in-1", "2027-01-30", "MP", "Kanonkop High School, Middelburg", [-25.77, 29.46],
      [d(42.2, "06:00", { climb: 266 }), d(32, "06:00"), d(21.1, "06:00"), d(15, "06:00"), d(10, "06:00"), d(4.9, "06:00")],
      { note: "Very flat course apart from a few bridge crossings. Comrades & Cape100 qualifier. Start time based on 2026." }),
    race("jock-of-the-bushveld", "Run the City of Mbombela – Jock of the Bushveld", "2027-02-06", "MP", "R40 from Barberton → Hoërskool Bergvlam, West Acres", [-25.481248, 30.963923],
      [d(42.2, "05:30", { cutoff: "6:30", climb: 664, note: "Easy first 5 km downhill, a long pull to km 15, then the big 6 km climb after km 22, mostly downhill to the finish." }),
       d(21.1, "06:00", { cutoff: "3:30" }), d(10, "06:00", { cutoff: "1:45" }), d(4.9, "06:00")],
      { note: "Point-to-point: buses leave 03:30–04:30 from Hoërskool Barberton and TUT Mbombela. Comrades & Cape100 qualifier.", infoUrl: "https://runningcalendar.co.za/events/run-the-city-of-mbombela-marathon" }),
    race("power-of-love-night", "Power of Love Night Race", "2027-02-12", "MP", "Mbombela (2026: Hennie's, Hermansburg Rd)", [-25.45, 30.97],
      [d(10, "18:00"), d(4.9, "18:00")], { note: "Valentine's week night race. Venue to be confirmed." }),
    race("sasol-secunda", "Sasol Secunda Marathon", "2027-02-13", "MP", "Sasol Recreation Club, Secunda", [-26.52, 29.18],
      [d(42.2, "06:00", { climb: 353 }), d(21.1, "06:00"), d(10, "06:00"), d(5, "06:00")], { note: "Gently undulating. Comrades & Two Oceans qualifier. Start time based on 2026." }),
    race("assegaai", "Assegaai 3-in-1 Marathon", "2027-02-20", "MP", "Piet Retief Rugby Club, eMkhondo", [-27.00, 30.81],
      [d(42.2, "06:00"), d(21.1, "06:00"), d(10, "06:00")], { note: "Out-and-back to the Assegaai River: fast downhill out, steep climbs on the way back. Comrades & Two Oceans qualifier." }),
    race("elands", "TRAC N4 Elands Marathon", "2027-02-27", "MP", "eMgwenya (Waterval Boven) → Sappi SSTC, Ngodwana", [-25.64, 30.33],
      [d(42.2, "05:30", { climb: 343, profile: [[0, 1468], [42.2, 931]], outline: true, note: "Drawn as a steady drop from 1,468 m to 931 m. The real course also has about 343 m of climbing, with the steepest descent down the Elands Valley around km 7." }),
       d(21.1, "06:00", { note: "Starts at Malaga Hotel on the N4." }), d(10, null, { kind: "trail", note: "Off-road from Ngodwana. Start is 05:30 on the website and 06:30 on the flyer." })],
      { note: "Pre-entry only (closes 10 Feb). N4 closed from 03:00. Compulsory R90 bus from Ngodwana 02:30–04:30. SA's biggest Comrades qualifier.", infoUrl: "https://elandsmarathon.co.za/" }),
    race("misty-ridge", "Misty Ridge Trail Run", "2027-03-06", "MP", "Potato Seed Production, Long Tom Pass, Lydenburg", [-25.131774, 30.565807],
      [d(42, "06:30", { climb: 1800, profile: [[0, 2032], [42, 2032]] }), d(21, "07:00", { climb: 900, profile: [[0, 2032], [21, 2032]] }),
       d(10, "07:45", { climb: 350, profile: [[0, 2032], [10, 2032]] }), d(6.5, "08:00", { climb: 160, profile: [[0, 2032], [6.5, 2032]] })],
      { kind: "trail", note: "Mountain trail above 2,000 m. 42 km compulsory kit: space blanket, whistle, 1 L water, phone. Official GPX files are on the race FAQ page.", infoUrl: "https://mistyridgetrailrun.co.za/faqs.html" }),
    race("barberton-road-race", "Barberton Road Race", "2027-03-06", "MP", "Barberton (venue TBC)", [-25.79, 31.05],
      [d(10), d(4.9)], { note: "Provisional listing: venue and start time still to be confirmed." }),
    race("kosmos", "Megchem Kosmos 3-in-1", "2027-03-13", "MP", "Lake Umuzi Waterfront, Secunda", [-26.519577, 29.177389],
      [d(42.2, "06:00", { cutoff: "6:00", climb: 290 }), d(21.1, "13:00", { cutoff: "3:30", note: "Stage 2 runs in the midday heat." }), d(10, "17:00", { cutoff: "2:00" }), d(4, "07:00")],
      { note: "Three stages on one day: the 73.3 km is all three (42.2 + 21.1 + 10). Plan each stage here. 42.2 km is a Comrades & Cape100 qualifier.", infoUrl: "https://kosmos3in1.co.za/" }),
    race("kanyamazane", "KaNyamazane Road Race", "2027-03-20", "MP", "KaNyamazane Stadium, Sunbird St", [-25.465098, 31.181836],
      [d(21.1, "06:00"), d(10, "06:00"), d(4.9, "06:00")], { note: "One listing shows only 10 and 4.9 km, so confirm the half marathon." }),
    race("standerton-goldi", "Standerton Goldi Marathon", "2027-03-22", "MP", "High School Standerton", [-26.95, 29.24],
      [d(42.2, "06:00"), d(21.1, "06:00"), d(10, "06:00"), d(4.9, "06:00")], { note: "Cape100 qualifier. Start time based on 2026." }),
    race("nmc-fast-race", "NMC Fast Race 3-in-1", "2027-04-03", "MP", "Central Park Waterpark, Riverside Mall, Mbombela", [-25.461701, 30.929694],
      [d(42.2, "05:30", { cutoff: "6:00", climb: 535 }), d(21.1, "05:30"), d(10, "05:30"), d(4.9, "06:30")],
      { note: "Buses leave Riverside Mall at 03:30. Older listings still say 27 March. Comrades & Cape100 qualifier.", infoUrl: "https://runningcalendar.co.za/events/nmc-fast-race-3-in-1" }),
    race("sudwala-monster", "Sudwala Screaming Monster", "2027-04-10", "MP", "Mankele Adventures, near Sudwala Caves", [-25.388048, 30.716715],
      [d(21.1, "06:30", { note: "Hilly, with a steep 1.8 km climb (older route notes)." }), d(10, "06:30"), d(4.9, "06:30")],
      { infoUrl: "https://runningcalendar.co.za/events/sudwala-monster" }),
    race("loskop", "Loskop Marathon Series", "2027-04-24", "MP", "Middelburg → Loskopdam Forever Resort", [-25.775556, 29.458889],
      [d(50, "06:00", { cutoff: "7:00", climb: 535, profile: [[0, 1500], [50, 1012]], outline: true, landmarks: [{ km: 48, label: "Varaday's Hill" }, { km: 50, label: "Loskopdam finish" }],
         note: "Drawn as a steady drop from about 1,500 m to 1,012 m. The real course has a hard Kranspoort Pass descent, then Bugger's Hill and Varaday's Hill near the end (about 535 m of climbing)." }),
       d(21.1, "06:00", { kind: "trail", cutoff: "4:00", note: "Trail, from the Damwal complex." }), d(10), d(4.9, "08:00")],
      { note: "N11 closed 05:00–13:00. Pre-booked 50 km buses from Loskop 04:00–04:45. Comrades & Cape100 qualifier.", infoUrl: "https://www.loskopmarathon.co.za/race-information/" }),
    race("sabie-shufflers", "Sabie Shufflers 3-in-1", "2027-04-27", "MP", "Sybrand van Niekerk High School, Sabie", [-25.10, 30.78],
      [d(21.1, "07:00", { cutoff: "3:00" }), d(10, "07:15", { cutoff: "2:00" }), d(4.9, "07:30")],
      { note: "Freedom Day race.", infoUrl: "https://runningcalendar.co.za/events/sabie-shufflers-road-race" }),
    race("selati-half", "Selati Half-Marathon", "2027-05-08", "MP", "Malelane Rugby Club", [-25.466201, 31.536849],
      [d(21.1, "07:00"), d(10, "07:00"), d(4.9, "07:00")], { note: "Warm Lowveld roads: expect heat after the 07:00 start." }),
    race("great-east", "Great East 3-in-1", "2027-05-15", "MP", "Great East Sports Club, Hazyview", [-25.05, 31.13],
      [d(42.2, "06:00"), d(21.1, "06:00"), d(10, "06:00"), d(5, "06:00")], { note: "Rural roads along the Kruger Park border. Cape100 qualifier." }),
    race("gijima-nkomazi", "Gijima Nkomazi Road Race", "2027-05-22", "MP", "Mzinti, Nkomazi (venue TBC)", [-25.66, 31.73],
      [d(21.1), d(10), d(4.9)], { note: "Venue and start time still to be confirmed." }),
    race("uniwisp", "UNIWISP Urban Challenge", "2027-05-29", "MP", "Nelspruit Rugby Club, Mbombela", [-25.474011, 30.965777],
      [d(21.1, "06:30"), d(10, "06:30")], { note: "One listing says 1 May; RunningCalendar confirms 29 May.", infoUrl: "https://runningcalendar.co.za/events/uniwisp-urban-challenge" }),

    /* ---------------- WESTERN CAPE ---------------- */
    race("bay-to-bay", "Bay to Bay 30K", "2027-01-17", "WC", "Camps Bay ↔ Hout Bay", [-33.95, 18.38],
      [d(30)], { note: "Undulating Two Oceans training run that crosses the coastal hills twice." }),
    race("red-hill", "Red Hill Marathon", "2027-01-30", "WC", "Cape Peninsula", [-34.13, 18.42],
      [d(42.2)], { note: "Hilly early-season marathon qualifier." }),
    race("cape-peninsula", "Cape Peninsula Marathon", "2027-02-21", "WC", "Green Point → Simon's Town Naval Base", [-33.905, 18.41],
      [d(42.2, "05:15", { cutoff: "6:00" }), d(21.1, "07:00", { cutoff: "4:00" })],
      { note: "Fast, flat coastal course: wind is the big unknown. Comrades, Two Oceans & Cape100 qualifier.", infoUrl: "https://runningcalendar.co.za/events/cape-peninsula-marathon" }),
    race("century-city", "Century City 10km Express & 5km", "2027-02-27", "WC", "Century City, Cape Town", [-33.89, 18.51],
      [d(10), d(5)]),
    race("weskus", "Weskus Marathon", "2027-03-06", "WC", "Langebaan Country Estate", [-33.070513, 18.050974],
      [d(42.2, "06:15", { cutoff: "5:45" }), d(21.1, "06:30", { cutoff: "4:00" }), d(10, "06:45", { cutoff: "2:30" }), d(5, "07:45")],
      { infoUrl: "https://racepass.com/za/races/langebaan-country-estate-weskus-marathon" }),
    race("two-oceans-night", "Two Oceans Night Run", "2027-03-31", "WC", "Cape Town", [-33.93, 18.42],
      [d(8)], { note: "Part of Two Oceans week." }),
    race("two-oceans-trail", "Two Oceans Trail Run", "2027-04-02", "WC", "UCT Rugby Fields, Rondebosch", [-33.957, 18.461],
      [d(24)], { kind: "trail", note: "Mountain trail on Table Mountain's slopes (shorter trail distances too). Compulsory safety kit." }),
    race("two-oceans-half", "Two Oceans Half Marathon", "2027-04-03", "WC", "Newlands Main Road → UCT Rugby Fields", [-33.957976, 18.463029],
      [d(21.1, "07:00", { cutoff: "3:30", climb: 330, note: "A hilly half: the big climb is Southern Cross Drive." })],
      { note: "Batch starts from 07:00.", infoUrl: "https://www.twooceansmarathon.org.za/half-marathon/" }),
    race("two-oceans", "Two Oceans Ultra Marathon", "2027-04-04", "WC", "Newlands Main Road → UCT Rugby Fields", [-33.957976, 18.463029],
      [d(56, "05:15", { cutoff: "7:00", climb: 720, outline: true, goal: "6:00:00", goals: ["4:00:00", "5:00:00", "6:00:00", "6:30:00", "6:50:00"],
         profile: [[0, 35], [4, 30], [8, 25], [12, 10], [15, 5], [18, 8], [21, 5], [23, 25], [25, 40], [28, 20], [30, 15], [32, 90], [34, 160], [36, 110], [39, 30], [42.2, 15], [44, 120], [45.5, 215], [48, 150], [50, 100], [53, 70], [55, 105], [56, 110]],
         landmarks: [{ km: 15, label: "Muizenberg" }, { km: 21, label: "Fish Hoek" }, { km: 25, label: "Sun Valley (cut-off)" }, { km: 28, label: "Noordhoek (cut-off)" }, { km: 34, label: "Top of Chapman's Peak" }, { km: 42.2, label: "Hout Bay · marathon mark (cut-off)" }, { km: 45.5, label: "Top of Constantia Nek" }, { km: 50, label: "Kirstenbosch" }, { km: 56, label: "UCT finish" }],
         note: "The hills are a rough outline of the usual route (Chapman's Peak and Constantia Nek in the second half), not a mapped course. Route cut-offs at 25 km, 28 km and 42.2 km." })],
      { note: "Entry needs a sub-5:00 marathon (or sub-6:30 50 km) run by 7 March 2027. Qualifies you for Comrades & Cape100.", infoUrl: "https://www.twooceansmarathon.org.za/ultra-marathon/" }),
    race("cape-crusade", "Cape Crusade Trail Run", "2027-04-30", "WC", "Pineview, Western Cape", null,
      [d(60)], { kind: "trail" }),
    race("false-bay-50", "False Bay 50km", "2027-05-01", "WC", "Gordon's Bay", [-34.16, 18.87],
      [d(50), d(10)], { note: "Last weekend to qualify for Comrades. Comrades & Cape100 qualifier." }),
    race("cape-town-trail-peace", "Cape Town Trail & Peace Runs", "2027-05-22", "WC", "Cape Town Stadium precinct", [-33.90, 18.41],
      [d(41, null, { kind: "trail", climb: 2200 }), d(22, null, { kind: "trail", climb: 830 }), d(11, null, { kind: "trail", climb: 390 }), d(10, null, { label: "10 km Peace Run" }), d(5, null, { label: "5 km Peace Run" })],
      { note: "Mandatory trail gear on the mountain distances.", infoUrl: "https://capetownmarathon.com/" }),
    race("cape-town-marathon", "Sanlam Cape Town Marathon", "2027-05-23", "WC", "Cape Town Stadium / Beach Road, Mouille Point", [-33.92584, 18.42322],
      [d(42.2, null, { climb: 215, note: "Fast, flat city course with a modest late climb, highest point about 98 m near km 33." })],
      { note: "Two start areas: check your seeding for yours.", infoUrl: "https://capetownmarathon.com/" }),
    race("mut", "Mountain Ultra-Trail (MUT) by UTMB", "2027-05-27", "WC", "George", [-33.96, 22.46],
      [d(163), d(98, null, { climb: 4850, cutoff: "25:00" }), d(58), d(44)],
      { kind: "trail", note: "Staggered starts from Thu 27 to Sun 30 May. Outeniqua mountains: big climbs and technical descents.", infoUrl: "https://mut.utmb.world/" }),
    race("cape100", "Cape100", "2027-09-05", "WC", "Blaauwklippen Wine Estate, Stellenbosch → Hermanus", [-33.97, 18.85],
      [d(100, "05:00", { cutoff: "15:00", goal: "13:30:00", goals: ["10:00:00", "11:30:00", "12:30:00", "13:30:00", "14:30:00"] })],
      { note: "The very first Cape100: a 100 km point-to-point road ultra. The route and its hills aren't published yet, so the profile is drawn flat for now. Qualifying window closes 31 May 2027.", infoUrl: "https://runningcalendar.co.za/events/cape100" }),

    /* ---------------- GAUTENG ---------------- */
    race("irene-new-year", "Irene New Year Road Run", "2027-01-01", "GP", "Centurion, Pretoria", [-25.86, 28.19],
      [d(21.1), d(15), d(10), d(5)]),
    race("akasia", "Wonderpark Akasia Marathon", "2027-01-23", "GP", "Pretoria", [-25.68, 28.12],
      [d(42.2)], { note: "Cape100 qualifier. " + TBC }),
    race("johnson-crane", "Johnson Crane Hire Marathon", "2027-01-24", "GP", "Willowmoore Park, Benoni", [-26.19, 28.31],
      [d(42.2, "05:30", { cutoff: "5:30" }), d(21.1, "05:30", { cutoff: "5:30" }), d(10, "05:45"), d(5, "05:45")],
      { note: "Flat double lap, wave starts. Huge qualifier field (about 12,000 finishers).", infoUrl: "https://runningcalendar.co.za/events/johnson-crane-marathon" }),
    race("johannesburg-marathon", "Johannesburg Marathon", "2027-03-28", "GP", "Johannesburg", [-26.20, 28.05],
      [d(42.2, "06:00", { climb: 92 })], { note: "Rolling Highveld city course." }),
    race("tshwane-north-ultra", "Tshwane North Ultra", "2027-04-17", "GP", "Pretoria", [-25.65, 28.20],
      [d(21.1), d(10), d(5)], { note: ULTRA_TBC }),
    race("wally-hayward", "MiWay Wally Hayward Marathon", "2027-05-01", "GP", "Centurion Rugby Club, Centurion", [-25.86, 28.19],
      [d(42.2, "06:30", { cutoff: "5:30", climb: 326 }), d(21.1, "06:30", { cutoff: "3:30" }), d(10, "07:00", { cutoff: "2:00" }), d(4.9)],
      { note: "Gentle double lap of Centurion highways. Last weekend to qualify for Comrades.", infoUrl: "https://runningcalendar.co.za/events/wally-hayward-marathon" }),

    /* ---------------- KWAZULU-NATAL ---------------- */
    race("ethekwini-best", "eThekwini Best of the Best", "2027-02-28", "KZN", "Durban", [-29.86, 31.02],
      [d(42.2)], { note: "Big KZN qualifier before the Two Oceans cut-off." }),
    race("indian-ocean", "Indian Ocean Marathon", "2027-04-04", "KZN", "Durban", [-29.86, 31.02],
      [d(30), d(10)], { note: "Cape100 qualifier. " + ULTRA_TBC }),
    race("chatsworth-freedom", "Chatsworth Freedom Marathon", "2027-04-18", "KZN", "Chatsworth, Durban", [-29.91, 30.88],
      [d(25), d(10), d(5)], { note: ULTRA_TBC }),
    race("zdm-ultra", "ZDM Ultra Marathon", "2027-04-18", "KZN", "Nongoma", [-27.90, 31.65],
      [d(10), d(5)], { note: "Cape100 qualifier. " + ULTRA_TBC }),
    race("utd", "RMB Ultra-Trail Drakensberg", "2027-04-23", "KZN", "Premier Resort Sani Pass, Underberg / Himeville", [-29.749578, 29.513671],
      [d(171.6, null, { label: "UTD Miler (Fri)", climb: 5160 }), d(100, "05:00", { label: "UTD 100 (Sat)", climb: 3800, cutoff: "26:00", note: "Measured anywhere from 99.9 to 110 km." }),
       d(65, "06:00", { label: "GCU 65 (Sat)", climb: 2000 }), d(36, null, { label: "SDR 36" }), d(25, "07:00", { label: "DRJ 25 (Sun)", climb: 960 }), d(14, null, { label: "GXA 14" })],
      { kind: "trail", note: "High mountain trail up Sani Pass into Lesotho: cold and icy up top (0–12 °C). Pace plans are a rough guide on terrain like this.", infoUrl: "https://www.ultratraildrakensberg.com/" }),
    race("arthur-creswell", "Arthur Creswell Memorial Marathon", "2027-04-24", "KZN", "Ladysmith", [-28.56, 29.78],
      [d(21.1), d(11), d(10)], { note: ULTRA_TBC }),
    race("prince-mangosuthu", "Prince Mangosuthu Ultra Marathon", "2027-04-25", "KZN", "Dundee", [-28.17, 30.23],
      [d(21.1), d(10), d(5)], { note: ULTRA_TBC }),
    race("durban-international", "Durban International Marathon", "2027-05-02", "KZN", "Moses Mabhida People's Park, Durban", [-29.85868, 31.02184],
      [d(42.2, "06:05", { climb: 100 }), d(10, "06:05")],
      { note: "One of SA's flattest marathons, but humid. Start is listed as 05:30, 06:05 or 06:30 depending on the site, so check. Last chance to qualify for Comrades.", infoUrl: "https://durbanmarathon.co.za/event/dim-2027/" }),
    race("pondo-ultra", "The PONDO Ultra", "2027-05-20", "KZN", "Port Edward", [-31.05, 30.23],
      [d(103)], { kind: "trail", note: "Coastal wilderness ultra." }),
    race("comrades", "Comrades Marathon (100th, Down Run)", "2027-06-13", "KZN", "Pietermaritzburg City Hall → Kings Park, Durban", [-29.60, 30.38],
      [d(90, "05:30", { label: "≈90 km Down Run", cutoff: "12:00", outline: true, goal: "11:00:00", goals: ["7:30:00", "9:00:00", "10:00:00", "11:00:00", "11:50:00"],
         profile: [[0, 650], [3, 690], [8, 790], [13, 830], [19, 870], [24, 790], [28, 760], [33, 770], [38, 690], [42, 610], [45, 590], [48, 670], [51, 720], [55, 730], [59, 710], [63, 610], [66, 560], [70, 340], [73, 370], [77, 280], [81, 190], [85, 90], [90, 20]],
         landmarks: [{ km: 8, label: "Polly Shorts" }, { km: 19, label: "Umlaas Road (highest point)" }, { km: 27, label: "Camperdown" }, { km: 33, label: "Cato Ridge" }, { km: 40, label: "Inchanga" }, { km: 45, label: "Drummond · halfway" }, { km: 51, label: "Botha's Hill" }, { km: 58, label: "Hillcrest" }, { km: 64, label: "Kloof" }, { km: 67, label: "Fields Hill" }, { km: 70, label: "Pinetown" }, { km: 74, label: "Cowies Hill" }, { km: 82, label: "45th Cutting" }, { km: 85, label: "Tollgate" }, { km: 90, label: "Kings Park finish" }],
         note: "The 2027 distance is only confirmed after the course is measured (2025 Down Run: 89.98 km). The hills are a rough outline of the usual Down Run, not a mapped course: save your quads for Fields Hill and the last 25 km." })],
      { note: "The 100th Comrades and 50th Down Run, finishing at Kings Park. Entries are full (28,000). Qualifying window closes 3 May 2027.", infoUrl: "https://www.comrades.com/" }),

    /* ---------------- EASTERN CAPE ---------------- */
    race("van-stadens", "Van Stadens Mountain Marathon", "2027-01-29", "EC", "Gqeberha", [-33.91, 25.20],
      [d(42.2), d(10)], { kind: "trail", note: "Hilly trail. Distances from 10 km up to 42.2 km: check the in-between ones." }),
    race("real-gijimas", "Real Gijimas 50km Ultra", "2027-03-21", "EC", "Zwelitsha → Mdantsane", [-32.92, 27.42],
      [d(50), d(4)], { note: "Seriously hilly road ultra (tougher than Om Die Dam). Comrades & Cape100 qualifier." }),
    race("addo", "Addo Elephant Trail Run", "2027-03-26", "EC", "Addo / Kirkwood → Zuurberg Mountain Village", [-33.44, 25.75],
      [d(161, "11:00", { label: "100 Mile (Fri)", cutoff: "40:00" }), d(81, "05:00", { label: "50 Mile (Sat)", cutoff: "18:00" }),
       d(50, "07:00", { label: "50 km (Sat)", climb: 2195, cutoff: "15:00" }), d(21, "08:00", { label: "21 km (Sat)", climb: 1061, cutoff: "6:00" })],
      { kind: "trail", note: "Wilderness mountain trail: hot, dry afternoons. Compulsory Friday registration at Hayterdale (no race-day registration).", infoUrl: "https://addo.run/" }),
    race("hobbit", "MERRELL Hobbit Trail Run", "2027-04-30", "EC", "Hogsback", [-32.59, 26.93],
      [d(90), d(42.2), d(21.1), d(16)], { kind: "trail" }),

    /* ---------------- NORTH WEST ---------------- */
    race("sun-city-gbv", "Sun City Run Against GBV", "2026-12-16", "NW", "Sun City", [-25.34, 27.09],
      [d(10), d(5)]),
    race("christmas-run-itsoseng", "Christmas Run", "2026-12-24", "NW", "Itsoseng", [-26.07, 25.89],
      [d(8), d(5), d(3)]),
    race("great-brick-run", "Berts Bricks Great Brick Run", "2027-01-23", "NW", "Potchefstroom", [-26.71, 27.10],
      [d(21.1), d(10), d(4.9)]),
    race("ottosdal-draf-trap", "Ottosdal Draf & Trap Night Marathon", "2027-01-30", "NW", "Ottosdal", [-26.81, 25.99],
      [d(42.2), d(21.1), d(10), d(5)], { note: "A rare evening marathon. Comrades, Two Oceans & Cape100 qualifier." }),
    race("klerksdorp-marathon", "Klerksdorp Marathon", "2027-02-07", "NW", "Klerksdorp", [-26.85, 26.67],
      [d(42.2), d(21.1), d(10), d(5)], { note: "Cape100 qualifier." }),
    race("om-die-dam", "TROJAN Om Die Dam Ultra", "2027-03-20", "NW", "Hartbeespoort High School", [-25.75, 27.85],
      [d(50, "06:00", { cutoff: "7:00", climb: 495, note: "Hilly, with the famous Saartjie's Nek climb." }), d(21.1, "06:00", { cutoff: "4:00" }), d(8, "06:00")],
      { note: "Traffic into Hartbeespoort is very bad on race morning: arrive early. Cape100 qualifier.", infoUrl: "https://runningcalendar.co.za/events/om-die-dam-ultra-marathon" }),
    race("n12-ultra", "N12 Ultra Marathon", "2027-05-01", "NW", "Klerksdorp", [-26.85, 26.67],
      [d(10)], { note: "Last weekend to qualify for Comrades. " + ULTRA_TBC }),
    race("maftown", "Maftown Marathon", "2027-05-08", "NW", "Mahikeng", [-25.86, 25.64],
      [d(42.2), d(10), d(5)], { note: "Cape100 qualifier." }),
    race("bult-10k", "Bult 10K", "2027-05-22", "NW", "Potchefstroom", [-26.71, 27.10],
      [d(10)]),

    /* ---------------- FREE STATE ---------------- */
    race("pamoja", "Pamoja Marathon", "2027-01-23", "FS", "Bloemfontein", [-29.12, 26.21],
      [d(42.2)]),
    race("kloppers", "Kloppers Marathon", "2027-02-06", "FS", "Bloemfontein", [-29.12, 26.21],
      [d(42.2, null, { climb: 271 }), d(21.1), d(10), d(5)], { note: "Flat, fast city course. Comrades, Two Oceans & Cape100 qualifier." }),
    race("surrender-hill", "VKB Surrender Hill Marathon", "2027-03-06", "FS", "NG Kerk Fouriesburg", [-28.622114, 28.206803],
      [d(42.2), d(21.1), d(10), d(5)], { note: "Scenic, hilly out-and-back towards Clarens.", infoUrl: "https://racepass.com/za/races/surrender-hill-marathon" }),

    /* ---------------- LIMPOPO ---------------- */
    race("siku", "Siku Sports Club Marathon", "2026-12-20", "LP", "Limpopo (venue TBC)", null,
      [d(42.2), d(21.1), d(10), d(5)], { note: "Venue still to be confirmed." }),
    race("marakele", "Powerade Marakele Marathon", "2027-03-06", "LP", "Marakele National Park, Thabazimbi", [-24.43, 27.60],
      [d(42.2, "06:00"), d(21.1, "06:15"), d(10, "06:30"), d(5, "07:00")],
      { note: "Hilly out-and-back inside an unfenced Big 5 park. Cape100 qualifier.", infoUrl: "https://runningcalendar.co.za/events/marakele-marathon" }),

    /* ---------------- NORTHERN CAPE ---------------- */
    race("magersfontein", "Magersfontein 25km", "2026-12-05", "NC", "Magersfontein, Kimberley", [-28.95, 24.70],
      [d(25), d(10)], { kind: "trail" }),
    race("meerkat", "Meerkat Marathon", "2027-02-06", "NC", "Hoërskool Diamantveld, Kimberley", [-28.74, 24.77],
      [d(42.2, "05:30", { cutoff: "6:00" }), d(21.1, "05:45", { cutoff: "4:00" }), d(10, "06:00", { cutoff: "2:00" })],
      { note: "No race-day entries. Comrades, Two Oceans & Cape100 qualifier.", infoUrl: "https://racepass.com/za/races/meerkat-marathon" }),
    race("kalahari-valentines", "Kalahari Mall Valentines Run", "2027-02-13", "NC", "Kalahari Mall, Upington", [-28.45, 21.25],
      [d(21.1), d(10)]),
    race("upington-wes", "Upington-Wes Marathon", "2027-02-27", "NC", "Upington", [-28.45, 21.25],
      [d(42.2), d(21.1), d(10), d(5)], { note: "Comrades, Two Oceans & Cape100 qualifier. " + TBC }),
    race("diamond-marathon", "Diamond Marathon", "2027-03-06", "NC", "Kimberley", [-28.74, 24.77],
      [d(42.2, null, { climb: 287 }), d(21.1), d(10)], { note: "Fast and flat, but long exposed roads: heat is the danger. " + TBC }),
    race("phakamile-mabija", "Phakamile Mabija Human Rights Half", "2027-03-20", "NC", "Kimberley", [-28.74, 24.77],
      [d(21.1), d(10), d(5)]),
    race("kuruman-freedom", "Kuruman Freedom Run", "2027-04-24", "NC", "Kuruman", [-27.46, 23.43],
      [d(42.2), d(21.1), d(10), d(5)], { note: "Comrades & Cape100 qualifier. " + TBC })
  ];

  /* ---------- fill in labels, keys and goal times ---------- */
  const fmt = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = Math.round(s % 60); return h + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); };
  const roundTo = (s, step) => Math.max(step, Math.round(s / step) * step);
  const label = km => (km === 42.2 ? '42.2 km' : km === 21.1 ? '21.1 km' : (Number.isInteger(km) ? km : km.toFixed(1)) + ' km');
  // typical pace (sec/km) for a mid-pack runner, by "effort distance"
  const basePace = ekm => ekm <= 5.5 ? 360 : ekm <= 11 ? 375 : ekm <= 16 ? 390 : ekm <= 22 ? 400 : ekm <= 32 ? 415 : ekm <= 43 ? 430 : ekm <= 60 ? 460 : ekm <= 95 ? 500 : 560;
  const toSec = t => { if (!t) return 0; const p = t.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 3600 + p[1] * 60; };

  LIST.forEach(r => {
    const used = {};
    r.distances = r.distances.map(x => {
      const kind = x.kind || r.kind || 'road';
      const ekm = x.km + (x.climb || 0) / 100;                   // "km-effort": 100 m up ≈ 1 km
      let goal = basePace(ekm) * ekm * (kind === 'trail' ? 1.2 : 1);
      const cut = toSec(x.cutoff);
      if (cut) goal = Math.min(goal, cut * 0.9);
      const step = goal > 7200 ? 300 : goal > 1800 ? 60 : 30;
      goal = roundTo(goal, step);
      const goals = [0.8, 0.9, 1, 1.12, 1.25].map(f => roundTo(goal * f, step)).filter(g => !cut || g <= cut);
      let key = String(x.km).replace('.', '_') + 'k';
      if (used[key]) key += '_' + (++used[key]); else used[key] = 1;
      const notes = [];
      if (x.cutoff) notes.push('Cut-off ' + x.cutoff.replace(/^(\d+):(\d\d)$/, (m, h, mm) => h + 'h' + (mm === '00' ? '' : mm)) + '.');
      if (x.climb && !x.outline) notes.push('About ' + x.climb.toLocaleString('en-ZA') + ' m of climbing in total (not mapped yet).');
      if (x.note) notes.push(x.note);
      return {
        key, label: x.label || label(x.km), km: x.km, watchKm: x.watchKm, start: x.start, goal: x.goal || fmt(goal), goals: x.goals || goals.map(fmt),
        profile: x.profile, estimated: !x.profile || (x.profile.length === 2 && x.profile[0][1] === x.profile[1][1] && !x.outline), outline: !!x.outline, landmarks: x.landmarks, kind, note: notes.join(' ') || undefined
      };
    });
  });

  /* Big races for the home page ("big race in the next 6 weeks / 6 months").
     1 = the famous ones, 2 = big regional races. Races not listed are picked only when
     nothing listed falls in that window (then the longest race wins). */
  const BIG = {
    "comrades": 1, "two-oceans": 1, "cape100": 1, "cape-town-marathon": 1, "durban-international": 1, "johannesburg-marathon": 2,
    "elands": 2, "jock-of-the-bushveld": 2, "loskop": 2, "kosmos": 2, "nmc-fast-race": 2, "sasol-secunda": 2, "great-east": 2,
    "cape-peninsula": 2, "irene-new-year": 2, "bay-to-bay": 2, "akasia": 2, "johnson-crane": 2, "om-die-dam": 2, "real-gijimas": 2,
    "wally-hayward": 2, "false-bay-50": 2, "red-hill": 2, "weskus": 2, "ethekwini-best": 2, "assegaai": 2, "utd": 2, "mut": 2, "two-oceans-half": 2
  };
  LIST.forEach(r => { if (BIG[r.id]) r.big = BIG[r.id]; });

  window.RACES = (window.RACES || []).concat(LIST.filter(r => !(window.RACES || []).some(x => x.id === r.id)));

  /* ENTRIES: the home page shows races whose entries are still open.
     "2027-02-10" = last day to enter, "full" = sold out, "closed" = entries closed.
     Races not listed here count as open until 3 days before race day.
     Works for every race, including the ones in races.js (e.g. "westvaal"). */
  const ENTRIES = {
    "elands": "2027-02-10",
    "comrades": "full"
  };
  window.RACES.forEach(r => { const e = ENTRIES[r.id]; if (!e) return; if (/^\d{4}-\d\d-\d\d$/.test(e)) r.entriesClose = e; else r.entries = e; });
  window.PROVINCES = { MP: "Mpumalanga", GP: "Gauteng", WC: "Western Cape", KZN: "KwaZulu-Natal", EC: "Eastern Cape", FS: "Free State", NW: "North West", NC: "Northern Cape", LP: "Limpopo" };
})();
