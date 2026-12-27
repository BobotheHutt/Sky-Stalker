# The engravings of the constellations

Hevelius's engravings (1690) for 70 constellations, taken out of NOIRLab's "88 Constellations" pictures (CC BY 4.0). NOIRLab gives each photo with
the engraving and without it; the difference is the engraving, and the stars in the photo say where it belongs. `links.json` names the pages.

In an empty folder, with opencv-python-headless and numpy:

1. Download into `full/`, for each name in `links.json`, `<name>-hevelius.jpg` and `<name>.jpg` from
   `https://storage.noirlab.edu/media/archives/images/publicationjpg/` (the small constellations are only under `large/`).
   Three have other names: `leoh.jpg`, `arah.jpg`, and `corona-australis-ann.jpg`, since there is no plain photo of that one.
2. `python3 eng.py` places most photos (`solved.pkl`), `hard.py` the hard ones (`hard.pkl`), `hya.py` Hydra (`hya.pkl`). `refine.py` then tightens them all
   (`refined.pkl`): half of the constellations' own stars end up within about 0.02 degrees, nine in ten within 0.07.
3. `python3 make.py` writes the pictures and `where.json` in `site/data/figures/`. `tune.json` cuts away parts of neighbors.

Hydra is in two pieces, since one flat picture cannot hold a third of the way around the sky. The head of the snake that Ophiuchus holds comes from
the picture of Serpens. NOIRLab's photo of the ship (Carina) cuts it off, so `ship.py` takes it from the page of the atlas: public domain, scanned by Polona,
https://commons.wikimedia.org/wiki/File:Argo_Navis_-_Prodromus_astronomiae_1690_(436433).jpg, made 2,000 pixels wide.

The 15 Hevelius did not draw are traced from Bode's Uranographia (1801): `python3 bode.py` draws them from `bode.json`, which holds the
traced lines, how dark Bode made each part, and the fit of each page to the sky, so no scans are needed. The strokes of the shading
are drawn anew: they start at the outline, thin out inward, and are longest where Bode was darkest. Needs scipy too. The pages are XV, XVII, XVIII, XIX and XX, and a close-up of Microscopium.
