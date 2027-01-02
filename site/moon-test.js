// The test page of the sharper Moon (tools/moon-draw.py), down to the landers of Apollo, in the page that every world has. Not linked from anywhere.
import { BODIES, Closeup } from './closeup.js';
const by = 'NASA/GSFC/Intuitive Machines, NASA/USGS, NASA Scientific Visualization Studio';
const old = BODIES.Moon.places;
Object.assign(BODIES.Moon, { places: { Tycho: [-11.36, -43.31, 200], Copernicus: [-20.1, 9.65, 200], 'Mare Orientale': old['Mare Orientale'], 'Apollo 11': [23.47314, .67416, .42], 'Apollo 12': [-23.4219, -3.0128, .42], 'Apollo 14': [-17.47194, -3.64589, .42, true], 'Apollo 15': [3.6333, 26.13239, .42, true], 'Apollo 16': [15.5011, -8.9734, .42], 'Apollo 17': [30.7723, 20.1911, .42] }, lights: { Normal: { tiles: 'maps/moon/1', mark: '', say: 'Measured color. Relief from laser altimetry, exaggerated from afar.', by } } });
new Closeup(document.getElementById('box'), 'Moon', { t: Date.now(), back: () => { location.href = '/planets?near=moon'; }, words: 'The Moon on the site now' });
