# SkyStalker

Events in the sky, wherever you are, at skystalker.net: eclipses, meteor showers, planets, close pairs, full moons and aurora, in order of what matters most from the visitor's place.

A static site, built by one script (`npm ci && npm run build`) into `_site/`.

| Path | Contents |
|---|---|
| `site/data/events.json` | The world's record of events to 2041: what happens and when, the same for everyone. Made by `tools/build-events.mjs`, then `tools/build-world.mjs`; published as one file a year |
| `site/record.js` | The code that makes the record |
| `site/events.js` | What each event looks like from one latitude and longitude, how striking it is there, or for everyone when there is no place |
| `site/rank.js` | The sections of the front page, the aurora's reach, words for directions |
| `site/art.js` | The pictures, drawn from each event's own numbers |
| `site/names.js` | What each event is called and what it is, and the words a search looks through |
| `site/app.js`, `site/core.js` | Starts the page; the settings, place, times, clouds and aurora every view shares, and moving from page to page |
| `site/about.html` | The About page: what is inside, the sources, how it works, privacy |
| `site/pages.js` | The addresses and names of the pages |
| `site/sheet.js` | The page of one event, written at build time with the words everyone gets, and again on the page with the picture and the local facts |
| `site/front.js`, `site/list.js`, `site/event.js` | The front page, all events, one event |
| `site/worker.js` | Runs `events.js` away from the page |
| `tools/build.mjs` | Makes the published site: code bundled and minified, data cut into small files, every file named by a fingerprint of its contents (an unchanged file is never fetched twice), and a page for each event. The deploy also keeps the live version's files for pages open at that moment. For a local copy, serve `_site/` with `.html` added to addresses |
| `site/skyview.js`, `site/sky.js` | Sky view: the words, switches and cards, and the drawing. The stars load after the words |
| `site/earth.js`, `site/world.js` | Earth view: the globe, its drawing on the graphics chip and the popup; and the view of an event from everywhere, eclipse paths and times |
| `site/data/land.png`, `lights.webp` | Land and sea (Natural Earth, public domain) and city lights (NASA, public domain), made by `tools/build-land.py` and `tools/build-lights.py` |
| `site/data/places.txt`, `zones.json` | Cities of 15,000 or more, cut into small files by name and position, fetched when searched, and the largest city of each time zone (GeoNames, CC BY 4.0). Made by `tools/build-places.mjs` |
| `site/data/us-zip.txt` | US ZIP codes (GeoNames, CC BY 4.0) |
| `site/data/stars.json` | Stars and constellation lines, made by `tools/build-stars.mjs` from d3-celestial (BSD-3-Clause) |
| `site/vendor/` | [Astronomy Engine](https://github.com/cosinekitty/astronomy) 2.1.19 (MIT), Bricolage Grotesque (OFL), [MapLibre GL](https://maplibre.org/) 6.23.1 (BSD-3-Clause), loaded by Earth view only. Towns, roads and borders come from [OpenFreeMap](https://openfreemap.org/), place names from OpenStreetMap |
| `site/clouds.js` | Reads a place's slice of the cloud forecast; the chance of seeing a thing through the clouds, and the words for it |
| `pipeline/clouds.py` | Makes the cloud forecast for every place from NOAA's files, four times a day (`.github/workflows/clouds.yml`), into R2 |
| `pipeline/satellite.py` | The coming hours outside the US from the newest satellite image, once an hour (`.github/workflows/satellite.yml`), into R2 |
| `pipeline/usual.py` | The usual odds for every place, month and time of day, from NOAA's archive, made once (`.github/workflows/usual.yml`), into R2 |
| `worker/` | The Cloudflare Worker (api.skystalker.net): the aurora forecast into R2 on a schedule, and names of places. `cd worker && npm ci && npm test`; published by `.github/workflows/worker.yml` |
| `tools/test-events.mjs` | Checks: `node tools/test-events.mjs` |
| `tools/dump.mjs` | Prints the front page's sections for a place, or for the world without one: `node tools/dump.mjs 39 -98` |

## How it works

- Every display reads the same event object, so the page cannot disagree with itself.
- An event's place on the page is a score (`site/rank.js`): how striking the view is, times how far the trip there is against how far the visitor would go, how soon it is, how rare it is from here, and the clouds once a forecast exists. Staying home and traveling are scored apart. There are no cutoffs or verdicts.
- Until a visitor sets a location, the page uses the largest city of their time zone.
- The browser reads clouds from the National Weather Service (US only) and the aurora's storm forecast from NOAA's Space Weather Prediction Center.
- Meteor counts are estimates for a dark site, reduced for the radiant's height, twilight, moonlight and distance from the peak.

What is decided and what comes next: `docs/BRAINSTORM.md`.
