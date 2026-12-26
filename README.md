# SkyStalker

What's coming to your night sky, at skystalker.net: meteor showers, eclipses, planets and special moons for the next year, with the best time to look from the visitor's own location and a plain verdict on whether each one is worth it.

A static site with no build step.

| Path | Contents |
|---|---|
| `site/events.js` | Works out every event for a latitude and longitude. No network, no page code |
| `site/app.js` | The page: location, list, night chart, calendar files, clouds, aurora |
| `site/look.js`, `site/sky.js` | The full-screen sky ("Look up"). Loaded with the stars on the first tap, never with the page: the main page stays light |
| `site/data/stars.json` | Stars to magnitude 6 and constellation lines, made by `tools/build-stars.mjs` from d3-celestial (BSD-3-Clause, `site/data/stars-LICENSE.txt`) |
| `site/worker.js` | Runs `events.js` off the main thread |
| `site/vendor/astronomy.js` | [Astronomy Engine](https://github.com/cosinekitty/astronomy) 2.1.19 (MIT), minified |
| `site/data/us-zip.txt` | ZIP code to latitude and longitude (GeoNames, CC BY 4.0) |
| `tools/test-events.mjs` | Checks the calculations against known past events: `node tools/test-events.mjs` |
| `tools/dump.mjs` | Prints the list for a place: `node tools/dump.mjs 39 -98` |

## How it works

- Each event is one object, timed for the best moment to look from that place. Every display reads that object.
- Verdicts: Go see it, Worth a look, Skip it, Not visible here. Within the coming week, a cloud forecast of 80% or more changes the verdict to Likely clouded out.
- Meteor counts start from each shower's standard rate and are reduced for the height of its radiant, twilight, moonlight and distance from the peak. They are estimates for a dark site.
- The browser reads clouds from the National Weather Service (US only) and the storm forecast for the aurora from NOAA's Space Weather Prediction Center.

## Not built yet

Comets, space station passes, rocket launches, light pollution.
