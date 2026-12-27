# What SkyStalker is, and where it stands

Last updated 2026-12-26.

## Decided with the owner

- **What it is:** tracking events in the sky in the most helpful and optimized way possible. It stands on its own; the sibling sites are there to borrow from, not to follow.
- **Worldwide** from the start.
- **Front page (owner, 2026-12-26):** three sections. The greatest events ahead, the same for everyone; then what can be seen from the visitor's location, which is not there when none is set; then the rest. Filters by kind.
- **Location is a filter, not a condition.** The site works without one and never guesses one (it used to take the largest city of the visitor's time zone; the owner had it out). Only Sky view needs one, and asks. With a location the same words get plain facts under them, in gray: time, where to look, clouds.
- **One set of words for an event, for everyone.** No "miles away", no "from here" in the words (the owner and their wife found them silly).
- **The header stays in view while scrolling** (owner).
- **Earth view:** a few days around an event, or a chosen week, with every event on the map and play. It shows the line an event takes, and whether the view from home is worth it or travel is needed. Also there to play with.
- **Sky view:** how the sky and an event look from the visitor's place. Opens on "I'm going outside tonight, what can I see?". Events are pointed out against the constellations; clicking one gives a small popup with a button to its page. Things can be switched on and off, constellations included.
- **A tab with everything:** search, list and filters. "Almanac" is Claude's suggestion for its name.
- **Location works as in WeatherWatcher, worldwide** (2026-12-26): one box with search, current location, five favorites and five recent places, shared by every tab. Suggestions while typing come from our own list; anything else is asked of OpenStreetMap when the visitor asks for it. One place is home, others are visited, with a button back.
- The scroll wheel zooms the map in Sky view and Earth view.
- **No accounts** (owner, 2026-12-26). Settings are saved in the browser. The site carries no note about losing them (the owner: that was only meant for a site with accounts). Reasons: Cloudflare's free plan does not send email to visitors, Firebase's free plan sends 5 sign-in emails a day, and the owner does not want Resend. Do not bring accounts up again unless the owner does.
- The main page loads nothing heavy from the start.
- Work goes directly on `main`.

## Order of work

1. Event record and front page: built 2026-12-26.
2. Event pages and the list of all events: built 2026-12-26. The tab is called "All events"; "Almanac" was only a suggestion. Every setting (place, kinds, followed events, Sky view switches) is one record in the browser.
3. **Sky view: built 2026-12-26 at `/sky`, waiting for the owner's reaction.** Changed the same day at the owner's request: the sky fills the tab, with a full screen option, and the night's events are listed over it like a game's loot feed: faint until up at the time shown, then solid; clicking goes to where a thing is, or to when it is first seen.
4. **Earth view: built 2026-12-26 at `/earth`, waiting for the owner's reaction.** Agreed with the owner: a globe; only events with a real place are always drawn, the others are shaded when picked; solid in the list means under way anywhere on Earth, with a pin when it can be seen from the visitor's place; one steady play speed (their WeatherWatcher rule), 1x to 4x, and the bar narrows to an event when it is picked; opens on this week with a button to the next big event; a click opens a popup with quick information and the option to add the place.
5. Comets, a Cloudflare Worker for clouds worldwide and live aurora, following events. Needs the owner's Cloudflare account.

## How it works: the data backbone (agreed with the owner 2026-12-26)

**No cost beyond what the owner already pays, able to run forever, and nothing heavier than it must be.**

- **Fixed data** (events, places, stars, land, lights) is cut into small files by `tools/build.mjs`, each with a fingerprint of its contents in its name. **Built, on GitHub Pages.** It may move to R2, where the time browsers keep files can be set.
- **Live data** (worldwide clouds, comets, aurora) goes to R2: one writer per file, one small index naming the current files and written last, every file saying when it was made. Pages read it through Cloudflare's cache, never through a Worker. **Not built.**
- **Archive:** a small daily summary of what was predicted and what happened. Old live files are deleted within days. **Not built.**
- Limits checked: GitHub Pages 100 GB a month and 1 GB of site; R2 10 GB, 1 million writes and 10 million reads a month. R2 charges beyond that, so extras must pause before a limit.
- One record per event, read by every display, cut into a file a year. Each event also carries what is the same for everyone (`w`, made by `tools/build-world.mjs`): how striking it is where it is best, where that is, the wait until one as good, meteors an hour, and the countries an eclipse crosses.
- **An event keeps its address for good.** Its id is made once from what it is and its date, and stays when the date is corrected (`tools/build-events.mjs`).
- Each event's page is written with its words in it at build time (`site/sheet.js`), so it can be read before any code runs; `sitemap.xml` lists all of them.

**Cloudflare's proxy is on (2026-12-26, checked on the live site):** encryption mode Full, and one cache rule: addresses that start with `/f/` are kept for a year by Cloudflare and browsers, errors are not kept. Pages keep GitHub's 10 minutes. Nothing without a fingerprint in its name may go in `/f/`, apart from the licenses and the versioned map library. Cloudflare's visitor statistics stay on (owner); the About page must say so when it is written.

**The Worker is live (`worker/`, api.skystalker.net, 2026-12-26)** and the site uses it, with the sources themselves as the fallback. It saves NOAA's Kp forecast as `live/aurora.json` in the R2 bucket `skystalker-data` (read at data.skystalker.net, cached 2 minutes by a second cache rule), checked every 5 minutes and written when it changed or once an hour. It names places once for everyone, at most one question a second and 5,000 a day to OpenStreetMap, to which it calls itself "SkyStalker (https://skystalker.net)" (approved by the owner). `https://api.skystalker.net/health` tells whether the forecast is fresh. Published by `.github/workflows/worker.yml` with the secret `CLOUDFLARE_API_TOKEN` (no end date; skystalker.net only). A new schedule took about 15 minutes to start.

**Clouds, agreed with the owner 2026-12-26, not built.** Two numbers for each area and hour: how much of the sky is covered, and how thick the cloud is. In Sky view they are drawn as soft drifting patches: the covered share sets how much of the sky they take, the thickness what shines through (faint stars go first, the Moon last). The owner approved sample pictures ("They look right"). Each thing gets its own chance of being seen, since thin cloud hides a meteor and not the Moon. Earth view gets no detailed clouds, at most one simple map a night. Outside the US from NOAA's GFS; the US keeps the National Weather Service (the owner has not objected).

Measured on real GFS runs:
- Size: 0.25 degree, hourly to day 5 then 3-hourly to day 7, rounded to 5%: 48 MB a run, 18 KB for a 5 degree area, cover only. Half the detail costs 5 points of accuracy and saves nothing needed. Download and reading take about 5 seconds.
- Age: against the newest forecast for the same hour, a forecast is off by 18 points of cover at 1 day, 24 at 3, 31 at 7. "Clear" (under 30%) was still clear 73%, 63% and 52% of the time; 31% of the world is clear at any moment.
- Thickness, judged by the sunlight the same model lets through where it is overcast (20 forecasts, half held out): low, middle and high cloud tell thin (under 3 magnitudes) from thick 87% of the time, the water in the cloud 90%, both together 92%. The two together make one stored number.
- **Agreement of the last four runs does not tell how sure a forecast is** (10 dates, held out): given the amount and the days ahead, it changed the error score of "clear" by less than 1%. "How sure" should come from the amount and the days ahead. The mean of the last four runs is a little better than the newest alone from day 2 on (day 7: off by 30 points, not 32).
- All of this compares the model with itself. Its accuracy against the real sky outside the US is untested.

**Corrected the same day: most airports outside the US and Canada report only low cloud.** Kuala Lumpur's reports are 90% "clear" and never mention cloud above 3,000 feet. The tests below used them as if they saw the whole sky, so their numbers for "elsewhere" are too low. Every test was done again with only the airports that report high cloud (a layer at 18,000 feet or more in over one report in ten; chosen by what they report, not by agreement): 58 in the US, 38 elsewhere (Canada, Mexico, some islands; still none in Europe). Take these numbers:
- Gain of GFS over the usual odds elsewhere: 23% at 1 day, 16% at 3, 9% at 5, 4% at 7 (part of these airports have no reports from before, so their usual is weak). In the US the NBM 37, 32, 24 and 9%, GFS 29, 17, 10 and 2%: the NBM stays clearly better.
- The satellite method with GFS, outside the US, chance of a clear sky: 40, 38, 36 and 33% at 1, 2, 3 and 4 hours after the image against 31, 32, 30 and 26% for GFS alone; 28 against 22 to 25% at 6 to 10. Twice the help first reported.

**First test against the real sky (2026-12-26), superseded in part by the above:** night reports of 69 US airports and 22 elsewhere (Canada, Mexico, Central and South America, Hawaii, Alaska, Kenya, South and East Asia; none in Europe or most of Africa, whose reports do not say clear or cloudy plainly), 41 nights from December 2025 to December 2026, tuned on half the nights and scored on the other half. "Clear" is few clouds or none; automatic stations do not see cloud above 12,000 feet.
- **In the US NOAA's blend (NBM) is clearly better than its global model (GFS).** Gain over the usual odds for the place and month: 1 day 34% against 25%, 3 days 30% against 15%, 5 days 22% against 9%, 7 days 8% against 2%, 10 days none for either. The difference is beyond chance at 1 to 7 days. The NBM was taken as the mean of about 12 km, straight from NOAA, not through WeatherWatcher.
- **Elsewhere GFS gains 12% at 1 day, 5% at 3, 3% at 5 and nothing measurable from 7 on.**
- **The usual odds for the place and month are worth having:** error score 0.217 against 0.249 for one number everywhere. They come from three years of each airport's reports; a source for every place on Earth is still to be found.
- Chances made this way are honest: at 5 days, 30% said was 30% clear, 51% for 50%, 69% for 69%, 86% for 87%.
- The NBM's own spread adds nothing either.
- **WeatherWatcher's corrections for the global forecast (asked by the owner):** its hourly one (temperature, dew point, wind; from the errors at stations right now) reaches 12 hours and does not touch clouds. Its other ideas were tried on GFS with the same nights. The mean over about 110 km instead of the nearest point: US gain 28, 18 and 11% at 1, 3 and 5 days (from 25, 15, 9); elsewhere 7% at 3 days (from 5), otherwise the same. Adding older forecasts and each place's own lean: 1 or 2 points more. Nothing brings GFS near the NBM. Take the wider mean, which is free. What makes the NBM better is that it blends many models; a second global model (ECMWF's open data) is the thing to try if more is wanted elsewhere.

- **WeatherWatcher also has a cloud method of its own (the owner's idea; missed at first):** the newest satellite image is carried along the clouds' motion and eased into GFS over 12 hours. Its tests, over water in the view of the American satellites: error 12 to 17 at 1 to 2 hours against 28 for GFS, 25 to 26 against 29 at 6 to 8. Over US land the NBM was better even at the present hour. For SkyStalker it is a candidate for the last hours before an event outside the US, where only GFS is there: untested on land there. Satellites: GOES for the Americas, Himawari for East Asia and Australia; access to Europe's Meteosat (Europe, Africa) is not checked.

**The owner on clouds (2026-12-26):** people who know that something is coming want the odds days in advance, not only tonight. They like one source such as NOAA for everything.

**Forecast clouds, built (2026-12-26, the owner: "Yes, in that order"):** `pipeline/clouds.py` four times a day: the NBM as it is for the contiguous US and its borders (0.1 degree), GFS elsewhere (0.5 degree, mean over 110 km, corrected with the stations of the test above). 78 MB a run in R2, deleted after a day by a rule of the bucket; a page reads 6 to 8 KB for the week. GitHub writes with the Worker's own secret, so no second key. In the US the National Weather Service's grid is the backup. Sky view draws the approved clouds; each event has its own chance (thin cloud hides meteors, not the Moon) and the front page order uses it. 

**The satellite method tested over land worldwide (2026-12-26), not built.** Images: NOAA's global mosaic (GMGSI, `noaa-gmgsi-pds`, infrared, about 8 km, 72 N to 72 S, every hour, out about 40 minutes after the image, 7 MB); it joins the American, Japanese and European satellites, so Europe and Africa are in it. Cloud is how much colder the image is than GFS's ground. The last two hours' motion carries the newest image on, with WeatherWatcher's settings, not tuned. 82 cases over a year, chances fitted on half the dates and scored on the other.
- **Against the image that came later, over land (correlation, mean of six regions), ours against GFS:** 0.92 and 0.62 at 1 hour, 0.83 and 0.62 at 2, 0.76 and 0.62 at 3, 0.70 and 0.62 at 4, even at 6, GFS better at 8 (0.54 and 0.60). This truth favors a forecast made from it.
- **Against night reports of 79 stations outside the US (none in Europe):** the chance of a clear sky gains 12 to 13% from GFS, 15 to 16% from both together at 1 to 4 hours after the image, 12% against 11% at 6 and 13% against 11% at 8. Small, and beyond chance at every lead. The method alone is no better than GFS; the two together are.
- **The limit is the image, not the motion:** the very image of the hour itself, with no forecast at all, gains only 13 to 15%. Low cloud is nearly as warm as the ground at night, so infrared hardly shows it. In 26 stations of Asia and the Pacific nothing helped (2%).
- Hours count from the image, so what a visitor gets is about an hour less.

**The usual odds, built (2026-12-26, the owner: "Usual odds first").** `pipeline/usual.py`: NOAA's archive of its own global forecasts, every third day from March 2021 to November 2025, four times a day; for each half degree, month and time of day the mean of the same chance the page works out from a forecast. 27 MB in R2, made once; a page reads 3 KB. Shown from day 7 on ("Usual chance through the clouds in August"), and used in the front page order, also for events elsewhere.
- Against airports that report the whole sky: right on average (50% said, 47% was), and about 9 points off for a month at a place, the same as with the airport's own past reports. For bright things it is 15 to 20 points too hopeful in northern Europe in winter.
- NOAA's 34-year satellite record (ISCCP) was tried first and was worse; adding it to the archive changed nothing.
- **The usual amount also sharpens the global forecast:** outside the US squared error 3% lower at 3 days, 5% at 5, 8% at 7, tested on other nights and other parts of the map. It does nothing for the NBM, which got a small correction of its own (it said 6 points too little cloud).
- **How much cloud hides what is now measured, not guessed.** Before, the page let the Moon and planets shine through nearly all forecast "thin" cloud: it said 87% where 67% was true. By reports of cloud heights at 229 airports, a third to nine tenths of the forecast cloud is low or middle cloud (`LOW` in `site/clouds.js`), which hides everything; now 68% said, better on 41 of 41 nights. For faint things any cloud counts: 50% said, 52% was. How much of the high cloud each planet shines through is still a judgment.

**The satellite method, built (2026-12-26, the owner: "Build satellite method").** `pipeline/satellite.py`, once an hour, outside the US: the newest image of NOAA's mosaic carried along the clouds' motion and mixed into our own forecast (`MIX`), in full to 8 hours after the image and gone by 12. 8 MB an hour in R2, deleted after a day; a page reads 0.7 KB more. After 6 hours without a new image the page goes back to the forecast.
- Share of the sky covered, airports outside the US that report high cloud, other nights and other parts of the map than fitted: gain over the average at 1, 2, 4 and 8 hours after the image 47, 47, 42, 39% at night (forecast alone 41, 41, 38, 35) and 46, 45, 43, 43% by day (36, 38, 39, 41). None in Europe among them.
- **Over the US blend it adds only 1 to 2 points** to 4 hours and nothing after, so the US keeps the NBM alone. (A model test: over GFS it adds as much there as elsewhere.)
- **By daylight both forecasts said too little cloud** (51% for 59%), since they were fitted at night: one line (`DAY` in `pipeline/clouds.py`) now corrects both and the usual odds. It matters for solar eclipses.
- **GitHub's own schedule is not to be trusted on this account** (one run in the first day, 5.5 hours late; WeatherWatcher found the same). The Worker starts the jobs: the satellite at minute 45, clouds at 05:25, 11:25, 17:25 and 23:25 UTC. It needs the Worker secret `GH_TOKEN`: a fine-grained GitHub token for this repository only, Actions read and write. **It expires on November 1, 2027** (the owner made it on 2026-12-26); from then on clouds are refreshed late or not at all until there is a new one.

**Moving between pages without loading anew, built (2026-12-26).** `go` in `site/core.js`: the view is swapped (each has `enter` and, where it holds something, `leave`), while the worker, the night, clouds and aurora of the place stay; they are renewed after half an hour. Every address still works by itself. When a view cannot be fetched, as after an update, the browser loads the page the ordinary way.

**Site settings, built (2026-12-26).** The gear at the upper right, beside the location, is the site's settings and nothing else: appearance (dark, light, same as device; Sky view and Earth view are always dark), red light on the whole site, 12 or 24 hours, miles or kilometers, and the event range (how far the visitor would go). It is a small menu that drops from the gear, one row for each, not a box in the middle of the page (owner).
- **How far you'd go (the owner's idea):** the location's section on the front page also holds what can only be seen within that distance, by name "Within 150 miles of ...": an eclipse's path by its nearest edge, the aurora where it is likely, and anything else seen from there and not from here. For events only, not for clearer skies (owner). Most events look the same for hundreds of miles, so it seldom adds something.
- **Event pages** tell in the location's section how far off the nearest part of an eclipse's path is, and the likely aurora. Not for other events, where the best place on Earth says nothing useful.
- **Kinds of event** are a bar of switches under the header on the front page, not a setting (owner).
- **On Sky view and Earth view** the button with two sliders is "Show or hide", for what that view draws.

**The About page, built (2026-12-26)** after WeatherWatcher's: `site/about.html`. The sources, how it works and privacy are there; the bottom of the other pages has only a link to it (owner). The front page has no button to All events at the bottom. Earth view keeps the credit of its map in its "Show or hide" box.

**Plain words, and what goes where (2026-12-26, the owner and their wife, an astronomer):**
- **The front page answers what, when, and whether to care. The event page answers the rest.** On the front page no Kp, no degrees, no directions, no percentages; clouds in a word, and only while the forecast reaches.
- **The test for every line: would someone say it to a friend?** Not "one full moon apart", not "meteors from here", not "deepest point".
- **An event page, in order:** what you will see; at your place, when to go out, a small picture of where to look (`spot` in `site/art.js`), the clouds hour by hour, what you need, which night; where on Earth it is best; the steps of an eclipse; the next ones; and the numbers folded away under "The details".
- **How far the aurora reaches was too generous** (London at Kp 4): now by NOAA's storm scale (magnetic latitude 55 at Kp 6, 50 at 7, 45 at 8, 40 at 9), with that lowest sighting taken as one chance in five. The magnetic latitude is that of a simple magnet, a few degrees off in places, most in Europe.

**Next steps:** whether the odds are rising; then comets.

**Ideas the owner likes, for later:** a real chance of clear skies from many forecast runs; meteor counts for the visitor's own town from light pollution data; where to go within reach; events that keep a log; a field mode that works with no signal; finished pages built once per area; positions as numbers in place of the astronomy code.

## To settle or check

- **The order of the front page** is an algorithm (owner, 2026-12-26: not as simple as a rank), in `site/rank.js`: `sections`. The greatest: how striking where it is best, half as much a year off. From the location: how striking there, how soon, the chance through the clouds. The rest: how striking, how soon, how rare. Each kind of event is on the page once, with its next date. How far the visitor would travel is no longer a setting: nothing used it any more.
- **Meteor showers** (`SHOWERS` in `site/record.js`): checked 2026-12-26 against the International Meteor Organization's 2027 calendar and corrected. How fast each fades around its peak (`B`) is not in that calendar and is still unchecked. The calendar lists more showers of 5 or more an hour, for the full list. It also names possible extra Leonid activity on November 17 to 20, 2027.
- **Meteor counts in twilight** look too low (Oslo in August gives about 20 an hour for the Perseids). The sky brightness formula in `faintest()` is untested.
- **Sky view's "Lights around you"** (dark, suburb, city): the visitor picks it, and how many stars each shows is an estimate. Light pollution data for each place has not been looked for. The clouds drawn in the sky show the forecast amount; their shapes mean nothing. The button with the sun switches between Enhanced (the default) and Realistic (owner, 2026-12-26): only the stars, planets, Moon and events change, never the sky or clouds, so that nobody goes out expecting Mars as a big red dot. Stars and planets are points sized by their brightness; the exact strengths are set by eye.
- **Aurora:** the Kp needed at a place is a simple estimate from magnetic latitude, and the chance curve around it is Claude's guess. Untested.
- **Earth view:** the aurora band's width and rays are an illustration around the same Kp estimate; its southern edge is the estimate. The city lights come from an older NASA picture; a newer one could replace it. Clouds are not in the popup.
- **Clouds** exist only for the US (National Weather Service). Outside it the page says there is no forecast. NOAA's GFS is the candidate for elsewhere; its accuracy there is untested.
- **Comet brightness** records come mostly from amateur observers, against EarthTracker's rule of no personal reports. Claude suggests allowing organized, credited measurements. The owner has set this aside until the design is right.
- **Past events:** the record starts in December 2026, so "Past" is nearly empty. Older eclipses could be added.
- Not tried on a real phone.

## What was looked at

- Closest competitors found in quick searches: In-The-Sky.org (web, a large event calendar for the visitor's location) and Sky Calendar: Eclipse & Aurora (listed for iPhone only). The search was short.
- WeatherWatcher's tests found NOAA's blended cloud forecast (NBM) better than its own satellite method for cloud cover (its `docs/RESEARCH.md`, section 39).
- Set aside for now: a planet hunt in TESS data, a space simulation, a live satellite globe.
- **Time in Sky view and Earth view (owner, 2026-12-26):** the date is under the title with arrows and a calendar (`site/timebar.js`, shared), and the bar at the bottom is only about time: Play, Now, the hours, the speed. Now reads "Tonight" in Sky view while it is light out, because that is where it goes.
- **Settings (owner, 2026-12-26):** every choice in view, no lists to open; "Viewable from" finishes its own sentence. The way to the About page is there and nowhere else.
- **All events (owner, 2026-12-26):** filters in a column at the left, behind a button on a phone; the order sits with the count. The slider became three levels.

**New kinds of events (owner, 2026-12-27: "4-7 interest me the most but we could add them all", NASA first).** Order agreed: flyovers of the space station, then photos, rocket launches, asteroid Apophis, comets. Also suggested: the Moon covering a star or planet, the Moon or a planet by a bright star, the first day of each season.
- **Space station, built (2026-12-27):** NASA's own path file (`pipeline/station.py`, four times a day, started by the Worker) becomes `live/station.json`, 12 KB. The visitor's browser works out the passes (`site/station.js`): 10 degrees up or more, lit by the Sun, dark enough, 20 degrees at the highest. NASA renews the file every few days and it reaches about two weeks, so there are days with fewer flyovers known. Checked against the US Space Force's tracking with a file 9 days old: within 4 to 6 seconds, and one pass over Los Angeles worked out separately from that data starts within 8 seconds and is as high. It has not been compared with NASA's own list of sightings. How striking a pass counts as is a judgment.
- It is not in "All events" (nor is the aurora), since both are news of the coming days and not in the record.
- **What NASA has for the rest:** photos free to use with credit unless marked otherwise; Apophis hour by hour (best on the evening of April 13, 2029 in Europe and Africa; too faint by nightfall in the US); comets with rough brightness only (none of six checked reaches the eye by mid-2028); launches only of its own missions, so Launch Library (thespacedevs.com) is needed, whose terms are not yet checked.
