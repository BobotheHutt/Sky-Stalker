// The test page of the sharper Moon (tools/moon-draw.py), down to the lander of Apollo 11, in the page that every world has. Not linked from anywhere.
import { BODIES, Closeup } from './closeup.js';
const by = 'NASA/GSFC/Intuitive Machines, NASA/USGS, NASA Scientific Visualization Studio';
Object.assign(BODIES.Moon, { places: { 'Apollo 11': [23.4731, .6742, .42] }, lights: { Normal: { tiles: 'maps/moon-test/1', mark: '', say: 'Measured color. Relief from laser altimetry, exaggerated from afar.', by } } });
new Closeup(document.getElementById('box'), 'Moon', { t: Date.now(), back: () => { location.href = '/planets?near=moon'; }, words: 'The Moon on the site now' });
