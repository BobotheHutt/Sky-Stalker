// The icons Sky view and Earth view share
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const PIN = icon('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'), FULL = icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'), EXIT = icon('<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>');
export const GEAR = icon(`<path d="${Array.from({ length: 32 }, (_, i) => { const a = (i - .5) / 32 * 2 * Math.PI, r = i % 4 < 2 ? 9.6 : 7; return `${i ? 'L' : 'M'}${(12 + r * Math.sin(a)).toFixed(2)} ${(12 - r * Math.cos(a)).toFixed(2)}`; }).join('')}z"/><circle cx="12" cy="12" r="3"/>`);
export const CLOUD = icon('<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.8 5.8 0 0 0 6.5 9.6 4.5 4.5 0 0 0 7 18.5z"/>'), NOCLOUD = icon('<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.8 5.8 0 0 0 6.5 9.6 4.5 4.5 0 0 0 7 18.5zM4 3l16 18"/>');
export const BRIGHT = icon('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>'), DIM = icon('<circle cx="12" cy="12" r="4"/><path d="M12 5v.1M12 18.9v.1M5 12h.1M18.9 12h.1M7.1 7.1h.1M16.9 16.9h.1M16.9 7.1h.1M7.1 16.9h.1"/>');
export const PLAY = icon('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'), PAUSE = icon('<path d="M8.5 6v12M15.5 6v12" stroke-width="3.4"/>');
export const SLIDERS = icon('<path d="M4 8h8M18 8h2M4 16h2M12 16h8"/><circle cx="15" cy="8" r="2.6"/><circle cx="9" cy="16" r="2.6"/>');
export const LOCK = icon('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'), OPEN = icon('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.7-1.5"/>');
