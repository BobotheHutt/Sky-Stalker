# What is SkyStalker? (step 1, open)

Started 2026-12-26. **Nothing here is decided unless it is under "Said by the owner".** Update it as the discussion goes, when the owner agrees.

## Said by the owner

- After EarthTracker (ground) and WeatherWatcher (weather), sky or space is next.
- "if we put in all the things people try to catch in the night sky, then maybe it's an app. aurora, certain moons, comets, stuff like that. not just what's tonight, but a list of upcoming and when for some of them"
- Aurora alone is too rare to carry a site.
- "instead of looking down and seeing a map of earth or the US, you are looking up"
- "the main page shouldn't have a heavy resource object right from the start, as much as I would like that"
- "we need to figure out what this site is going to be. then best way to show that. then we start adding"
- On research with space telescopes: does not expect to beat the big teams, but hobbyists do occasionally find things.

(Quotes with typing slips corrected.)

## Thoughts put forward by Claude, not yet answered by the owner

- **The catches are not alike.** Eclipses and moons run like clockwork and only weather spoils them. A comet's path is known but its brightness is not. Aurora gives hours of warning or none. A fireball or new star gives none.
- **What changes day to day?** Dates do not, but the chance does: clouds, a comet brightening, moonlight. The site could follow a chance rising and falling as something approaches.
- **What could be ours:** one honest chance of seeing a thing from a place, from cloud, darkness, moonlight, height and brightness, shown in degrees, and tested where it can be.
- **Rarity** as the pull: when it next comes to this place, or whether it returns in a lifetime. Not searched for on other sites yet.
- **Not only the US.** Most of this works anywhere on Earth; cloud data would need a source for elsewhere.
- **Looking up** could take the place that the map has on the other two sites: where in the sky, and how long until.
- Three possible leads were described (helping people catch things, a live window on the sky, a guide to "what is that?"). The owner did not want to pick from a list at this stage.

## Open conflict

Records of how bright comets really became come mostly from amateur observers. EarthTracker's rule is no personal reports.

## What was looked at

- Closest competitors found in quick searches: In-The-Sky.org (web, a large event calendar for the visitor's location) and Sky Calendar: Eclipse & Aurora (listed for iPhone only). Many stargazing and aurora apps exist. No published check of any app's chances against what people saw was found; the search was short.
- WeatherWatcher's tests found NOAA's blended cloud forecast (NBM) better than its own satellite method for cloud cover (its `docs/RESEARCH.md`, section 39).
- Requests that worked: NOAA SWPC aurora and Kp forecast, CelesTrak orbits, Launch Library 2 (15 requests an hour without a key), National Weather Service cloud cover (US only). CelesTrak's usage policy could not be opened and must be read before use.
- Set aside for now: a planet hunt in TESS data, a space simulation, a live satellite globe.

## The live page is a sketch

What is at skystalker.net was built before step 1 and may be kept in part or thrown out. Known problems:

- The verdicts ("Go see it", "Skip it") are hard cutoffs with thresholds Claude made up. That breaks the gray-area rule.
- The meteor shower dates, rates and radiants in `site/events.js` were entered from memory and are not verified. The meteor counts and the aurora threshold are untested estimates.
- The layout, wording and features were Claude's choices, not the owner's.
- Comets, which the owner asked for, are not in it.
- Not tried on a real phone.

What may be worth keeping: eclipse, moon and planet positions come from Astronomy Engine and match known past events (`tools/test-events.mjs`), and the full-screen sky (`site/sky.js`, `site/look.js`) loads only when opened.
