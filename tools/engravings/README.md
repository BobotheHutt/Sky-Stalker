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
the picture of Serpens. Not used: the ship (Carina), which is cut off by the edge of its photo. The rest are made by `tools/figures.py`.
