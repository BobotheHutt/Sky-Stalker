// The pages of the site: their addresses and the names in the browser's tab, for the build and for moving between them without loading anew.
import { title } from './names.js';

export const PAGES = { front: ['/', 'SkyStalker: events in the sky'], list: ['/events', 'All events: SkyStalker'], earth: ['/earth', 'Earth view: SkyStalker'], sky: ['/sky', 'The sky tonight: SkyStalker'], worlds: ['/planets', 'Planets and moons in 3D: SkyStalker'], about: ['/about', 'About: SkyStalker'] };
export const nameOf = e => e.type === 'aurora' ? 'Aurora forecast: SkyStalker' : e.type === 'station' ? 'Space station flyovers: SkyStalker' : e.type === 'launch' ? 'Rocket launches: SkyStalker' : e.type === 'comet' ? 'Comets: SkyStalker' : `${title(e)}, ${new Date(e.peak).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' })}: SkyStalker`;
// which view an address is for, and which event; null when it is not one of ours
export function routeOf(path) { const p = path.replace(/(.)\/$/, '$1'), id = p.match(/^\/event\/([\w-]+)$/)?.[1]; if (id) return { view: 'event', id }; const view = Object.keys(PAGES).find(k => PAGES[k][0] === p); return view ? { view } : null; }
