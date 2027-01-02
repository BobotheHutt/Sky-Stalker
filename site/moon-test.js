// The test page of the sharper Moon (tools/moon-draw.py), down to the landers of Apollo, in the page that every world has. Not linked from anywhere.
import { Closeup } from './closeup.js';
new Closeup(document.getElementById('box'), 'Moon', { t: +new URLSearchParams(location.search).get('t') || Date.now(), dark: location.search.includes('t='), back: () => { location.href = '/planets?near=moon'; }, words: 'The Moon on the site now' });
