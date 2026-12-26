# What SkyStalker is, and where it stands

Last updated 2026-12-26.

## Decided with the owner

- **What it is:** tracking events in the sky in the most helpful and optimized way possible. It stands on its own; the sibling sites are there to borrow from, not to follow.
- **Worldwide** from the start.
- **Front page:** advertises events by importance, not only by date, the way a news site does. Filters and a location setting.
- **Earth view:** a few days around an event, or a chosen week, with every event on the map and play. It shows the line an event takes, and whether the view from home is worth it or travel is needed. Also there to play with.
- **Sky view:** how the sky and an event look from the visitor's place. Opens on "I'm going outside tonight, what can I see?". Events are pointed out against the constellations; clicking one gives a small popup with a button to its page. Things can be switched on and off, constellations included.
- **A tab with everything:** search, list and filters. "Almanac" is Claude's suggestion for its name.
- **Location works as in WeatherWatcher, worldwide** (2026-12-26): one box with search, current location, five favorites and five recent places, shared by every tab. Suggestions while typing come from our own list; anything else is asked of OpenStreetMap when the visitor asks for it. One place is home, others are visited, with a button back.
- The scroll wheel zooms the map in Sky view and Earth view.
- **Accounts are optional** (2026-12-26). Everyone can change every setting; without an account the settings live only in that browser and can be lost, and the site says so. An account keeps them. No Google and no password: an email address, verified. Claude's proposal, not yet answered: a one-time code by email rather than a link, an optional display name in place of a required user name, on a Cloudflare Worker with D1 and Cloudflare's email sending (in beta; its price and reliability are unchecked), and email alerts driven by the same score as the front page.
- The main page loads nothing heavy from the start.
- Work goes directly on `main`.

## Order of work

1. Event record and front page: built 2026-12-26.
2. Event pages and the list of all events: built 2026-12-26. The tab is called "All events"; "Almanac" was only a suggestion. Every setting (place, kinds, travel, followed events, Sky view switches) is one record in the browser, ready to move into an account.
3. **Sky view: built 2026-12-26 at `/sky`, waiting for the owner's reaction.** Changed the same day at the owner's request: the sky fills the tab, with a full screen option, and the night's events are listed over it like a game's loot feed: faint until up at the time shown, then solid; clicking goes to where a thing is, or to when it is first seen.
4. **Earth view: built 2026-12-26 at `/earth`, waiting for the owner's reaction.** Agreed with the owner: a globe; only events with a real place are always drawn, the others are shaded when picked; solid in the list means under way anywhere on Earth, with a pin when it can be seen from the visitor's place; one steady play speed (their WeatherWatcher rule), 1x to 4x, and the bar narrows to an event when it is picked; opens on this week with a button to the next big event; a click opens a popup with quick information and the option to add the place.
5. Comets, a Cloudflare Worker for clouds worldwide and live aurora, following events. Needs the owner's Cloudflare account.

## How it works (plan)

One record per event, read by every display. GitHub does heavy jobs, Cloudflare what must be fast and shared (the owner has R2 storage: for what changes between deploys, such as clouds and comets), the visitor's device the view from their spot. The predictable events turned out small enough to publish as one file to 2041, so no monthly job is needed.

## To settle or check

- **The order of the front page** is an algorithm (owner, 2026-12-26: not as simple as a rank), in `site/rank.js`: score = view x travel x time x rarity x clouds, with staying home and going there scored apart, what is switched off left out, and repeats of a kind counting for less. How far the visitor would travel is a setting. The path of every eclipse is in the record, for distances now and Earth view later. The numbers inside it (how striking each kind is, how fast interest fades with distance and time) are Claude's judgments, waiting for the owner's reaction. `node tools/dump.mjs <lat> <lon>` prints every part of every score.
- **Meteor showers** (`SHOWERS` in `site/record.js`): checked 2026-12-26 against the International Meteor Organization's 2027 calendar and corrected. How fast each fades around its peak (`B`) is not in that calendar and is still unchecked. The calendar lists more showers of 5 or more an hour, for the full list. It also names possible extra Leonid activity on November 17 to 20, 2027.
- **Meteor counts in twilight** look too low (Oslo in August gives about 20 an hour for the Perseids). The sky brightness formula in `faintest()` is untested.
- **Sky view's "Lights around you"** (dark, suburb, city): the visitor picks it, and how many stars each shows is an estimate. Light pollution data for each place has not been looked for. The clouds drawn in the sky show the forecast amount; their shapes mean nothing.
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
