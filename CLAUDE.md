# SkyStalker: notes for Claude sessions

Read `docs/BRAINSTORM.md` next. It says which step the project is on and what has and has not been decided.

**Current step: building, one part at a time (owner, 2026-12-26).** The order is in `docs/BRAINSTORM.md`. Finish a part and let the owner react before starting the next. Design comes before small matters such as the comet source.

## Working with the owner (carried over from WeatherWatcher, and from this project)

- When the owner is discussing or asking a question, answer it. Do not edit files until they say to.
- While brainstorming, bring thoughts to the conversation. Do not reduce it to two options and ask for a pick.
- Do what the owner asks and nothing more. Do not grab features, data or services and put them on the site.
- The owner said (2026-12-26) that work can go directly on `main`, since the site is just being made, unless a branch is needed. That is about where work goes, not permission to start it.
- Do not create pull requests unless asked.
- After the owner finishes a step on their side (DNS, deploys, secrets), do not check at once. Wait for their go-ahead, or say a realistic wait.
- Report what happened, including failures and skipped steps, in plain terms. The owner checks details.
- Ask before changing the look or layout, with a picture. When a request leaves something open (such as where a button goes), ask before building; a small sketch in text is enough (owner, 2026-12-26: "we need more back and forth before you make decisions").
- A test result that undercuts an owner decision goes back to the owner, stated plainly.
- Use American English spelling.

## Design rules

- The goal is the best site of its kind, with no half measures. For each part, find the best option and say why; say plainly when something is only a stopgap.
- Design comes first. Read the sibling projects (BobotheHutt/WeatherWatcher, BobotheHutt/EarthTracker) before designing, and use the good ideas there: GitHub does the heavy jobs, Cloudflare does what must be fast and near the visitor.
- Nothing on the page may contradict anything else on the page. One value for each quantity, place and time, and every display reads it.
- Gray area, not yes or no: show chances and degrees, not cutoffs.
- Check premises with a test before building on them. Do not enter data from memory as fact.
- Our own calculation ships only if it beats the baseline on held-out data. Otherwise use the official source and credit it.
- No social media or personal reports (EarthTracker's rule). See the open conflict about comets in `docs/BRAINSTORM.md`.
- Each control does one thing of its own and does not change what another control governs (owner, 2026-12-26). Things may interact, but not be tied together. Not a 100% rule: when tying seems right, ask.
- The main page must not load a heavy object from the start (owner, 2026-12-26). Heavy things load only when asked for.
- No bandaids: when code is replaced, take the old code out.

## Site copy

- Plain wording. The test for every line: would someone say it to a friend? No measures only specialists use (Kp, degrees, "full moons apart"), and no "from here". Such numbers go in "The numbers" on an event's page, which is never folded away. No slang, filler or instructions on how to use the page.
- Planets and moons, and the close-ups, are different: say what a thing is in the proper term (gas giant, near-infrared, false color) and stop. No sentences explaining it, no comparisons, nothing dumbed down. Link to NASA's page for the rest (owner, 2027-01-01).
- Colors of worlds are as close to the real ones as measurements allow: "don't lie to make it pretty" (owner, 2027-01-02). Lighting all of a world to show it is fine; changing its color is not.
- The front page is a news page put together by the algorithm in `site/rank.js`: how striking an event is and how soon. Each top story has a clip that makes the event appealing (`site/clips.js`), the same for everyone. Never add words about the visitor's location to them; that is what the section "What you can see in ..." is for (owner, 2026-12-26, and again 2026-12-27 after it was done anyway).
- Do not describe an experimental part as proven. No test numbers on the public site.
- Never suggest that any moment of a solar eclipse is safe to watch without eclipse glasses, totality included (owner, 2026-12-27).
- Do not add defensive statements about what the site does not do (no ads, no tracking and so on).

## Practical

- Static site in `site/`, deployed to GitHub Pages by `.github/workflows/pages.yml` on a push to `main` that touches `site/`, `tools/` or the workflow. Domain: skystalker.net, DNS on Cloudflare, proxied, with one cache rule for `/f/` (see `docs/BRAINSTORM.md`).
- Commit identity is the owner's account. Set the repository's local git identity from the existing commits; do not leave the default `Claude <noreply@anthropic.com>`.
- Do not commit secrets, account identifiers or the owner's location.
