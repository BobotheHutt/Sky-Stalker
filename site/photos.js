// Photographs from NASA for the kinds of events that look alike every time. On its own page a close pair, a planet or the
// space station has the drawing (art.js), which is made from that very event's numbers; the front page shows the planet itself (front).
// Each photo is of an earlier event, and its caption says which. Files: data/photos, 1200 and 600 pixels wide.
import { isBig } from './names.js';

// at: which part of the photo to keep when it is cut to a wide shape
const METEOR = { by: 'NASA/Bill Ingalls', cap: 'A meteor over West Virginia during the Perseids of 2021' };
const PHOTOS = {
  jupiter: { by: 'NASA/JPL-Caltech/SwRI/MSSS/Kevin M. Gill', cap: 'Jupiter, from the Juno spacecraft in 2019', at: '50%' }, saturn: { by: 'NASA/JPL-Caltech/Space Science Institute', cap: 'Saturn, from the Cassini spacecraft', at: '50%' }, mars: { by: 'NASA/Steve Lee, Jim Bell, Mike Wolff', cap: 'Mars, from the Hubble Space Telescope', at: '50%' }, venus: { by: 'NASA/JPL-Caltech', cap: 'Venus, from the Mariner 10 spacecraft', at: '50%' }, mercury: { by: 'NASA/Johns Hopkins APL/Carnegie Institution', cap: 'Mercury, from the MESSENGER spacecraft', at: '50%' },
  'moon-venus': { by: 'NASA/Bill Ingalls', cap: 'The Moon and Venus in May 2026', at: '50%' }, season: { by: 'NASA/Terry Virts', cap: 'The Sun over the edge of the Earth, from the space station', at: '50%' },
  total: { by: 'NASA/Aubrey Gemignani', cap: 'The total eclipse of 2017, over Oregon', at: '51%' }, ring: { by: 'NASA/Bill Dunford', cap: 'The Moon inside the Sun during an earlier ring eclipse', at: '52%' }, partial: { by: 'NASA/Bill Ingalls', cap: 'The partial eclipse of 2021, over the US Capitol', at: '35%' },
  'red-moon': { by: 'NASA/Joel Kowsky', cap: 'The total lunar eclipse of November 2022, over Florida', at: '50%' }, 'bitten-moon': { by: 'NASA/Bill Ingalls', cap: 'Earth\u2019s shadow on the Moon in December 2010', at: '32%' },
  perseids: { by: 'NASA/Preston Dyches', cap: 'Perseid meteors in 2024', at: '38%' }, 'meteor-1': { ...METEOR, at: '45%' }, 'meteor-2': { ...METEOR, cap: 'A meteor over West Virginia in August 2025', at: '62%' }, 'meteor-3': { ...METEOR, at: '28%' }, 'meteor-4': { ...METEOR, at: '38%' }, 'meteor-5': { ...METEOR, at: '28%' },
  'full-moon': { by: 'NASA/Aubrey Gemignani', cap: 'The nearly full Moon rising over Washington in 2021', at: '30%' }, supermoon: { by: 'NASA/Bill Ingalls', cap: 'The supermoon of December 2017, rising over Washington', at: '14%' }, comet: { by: 'NASA/Bill Ingalls', cap: 'Comet NEOWISE in July 2020', at: '100%' }, launch: { by: 'NASA/John Kraus', cap: 'A Falcon 9 lit by the rising Sun in October 2026. The thin line is the space station', at: '45%' }, aurora: { by: 'NASA/Bin Li', cap: 'Aurora over Svalbard, Norway', at: '50%' },
};
const SHOWER = { Perseid: 'perseids', Quadrantid: 'meteor-1', Geminid: 'meteor-3', Lyrid: 'meteor-4', 'Eta Aquariid': 'meteor-5', 'Southern Delta Aquariid': 'meteor-2', Orionid: 'meteor-5', Leonid: 'meteor-4', Ursid: 'meteor-3' };
const nameOf = e => ({ solar: { total: 'total', annular: 'ring', partial: 'partial' }[e.kind], lunar: { total: 'red-moon', partial: 'bitten-moon' }[e.kind], meteor: SHOWER[e.name], moon: isBig(e) ? 'supermoon' : 'full-moon', aurora: 'aurora', launch: 'launch', comet: 'comet' })[e.type];
const frontOf = e => nameOf(e) || ({ planet: e.body, pair: e.x === 'Moon' && (e.y === 'Venus' ? 'moon-venus' : e.y), season: 'season' }[e.type] || '').toLowerCase();
export const hasPhoto = e => !!nameOf(e), hasFront = e => !!frontOf(e);
// which picture that is, so that the front page shows each once. The starry ones of meteor showers look so alike that they count as one
export const pictureOf = e => frontOf(e).replace(/^meteor-\d$/, 'stars');
export const photoCaption = e => { const p = PHOTOS[nameOf(e)]; return `${p.cap}. Photo: ${p.by}`; };
// wide: how much of the window it takes, so that a phone loads the small one; soon: at the top of the page, so loaded first
export function photo(e, W, H, { base, sizes = '100vw', soon = false, credit = false, front = false }) {
  const n = front ? frontOf(e) : nameOf(e), p = PHOTOS[n]; return `<img src="${base}/${n}-600.webp" srcset="${base}/${n}-600.webp 600w, ${base}/${n}-1200.webp 1200w" sizes="${sizes}" width="${W}" height="${H}" style="aspect-ratio:${W}/${H};object-position:50% ${p.at}" alt="${p.cap}" decoding="async" ${soon ? 'fetchpriority="high"' : 'loading="lazy"'}>${credit ? `<small>${p.by}</small>` : ''}`;
}
