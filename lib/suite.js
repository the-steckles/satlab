import { splitText, textKey, mountRefs } from './refs.js';
import { namedRows } from './learn.js';
import { watchCards } from './card.js';

// What every lab shares: its place in the learning path, a glossary, lesson links and links between labs.
export const REPO = 'https://github.com/the-steckles/satlab';
export const LABS = [
  { id: 'analyzer', name: 'Spectrum Analyzer Lab', href: '/analyzer/' },
  { id: 'peaker', name: 'Peaker', href: '/peaker/' },
  { id: 'mixers', name: 'Mixer Lab', href: '/mixers/' },
  { id: 'linkbudget', name: 'Link Budget Lab', href: '/linkbudget/' },
  // inWork: known bugs are still being fixed, so the lab says so at the top.
  { id: 'interference', name: 'Interference Lab', href: '/interference/' },
  { id: 'dvbs2', name: 'DVB-S2 Overlay Lab', href: '/dvbs2/' },
  { id: 'troubleshoot', name: 'Field Troubleshooter', href: '/troubleshoot/', inWork: true },
];

export const TERMS = {
  ALC: 'Automatic level control. A transponder mode that adjusts attenuation to hold the tube’s drive constant.',
  BCH: 'An outer error-correcting code in DVB-S2. BCH cleans up the few errors LDPC leaves behind.',
  'Beacon': 'A steady signal a satellite transmits so ground stations can find it and measure pointing and fade.',
  'C/I': 'Carrier power divided by interference power, in dB.',
  'C/N': 'Carrier power divided by noise power in a stated bandwidth, in dB.',
  'C/N0': 'Carrier power divided by noise density, in dB-Hz. It describes a link without assuming a bandwidth.',
  'C/(N+I)': 'Carrier power divided by noise plus interference. This is what the demodulator actually experiences.',
  dBc: 'A level in dB relative to the carrier. −30 dBc is 30 dB below it.',
  dBi: 'Antenna gain in dB relative to an ideal antenna that radiates equally in all directions.',
  'Es/N0': 'Energy per symbol divided by noise density. It equals C/N measured in a bandwidth equal to the symbol rate, and DVB-S2 thresholds are given in it.',
  'Es/(N+I)': 'Es/N0 with interference counted as noise. FEC is affected by both, even though their patterns can look different on an IQ plot.',
  BUC: 'Block upconverter. Converts the modem’s L-band transmit signal to the uplink band and amplifies it.',
  CID: 'Carrier ID. A weak identifying signal sent with a cooperating carrier, so an operator can tell who is transmitting the carrier.',
  Compression: 'When an amplifier’s or a mixer’s gain falls as the drive into the part rises, so the part’s output grows less than the part’s input.',
  Constellation: 'The set of IQ positions a modulation can send. Received symbols cluster around these points.',
  CW: 'Continuous wave. An unmodulated tone, ideally a single frequency with no bandwidth.',
  dBW: 'Power in dB relative to one watt. 0 dBW is 30 dBm.',
  Hysteresis: 'When the level needed to start something is higher than the level needed to keep the same thing going.',
  IQ: 'In-phase and quadrature. The two axes that describe a symbol’s amplitude and phase on a constellation plot.',
  'L-band': 'Roughly 950 to 2150 MHz in a receive chain. The IF range between an LNB and a modem.',
  NOC: 'Network operations center. The team that monitors a network and coordinates faults.',
  PLHEADER: 'The DVB-S2 physical-layer header. The header marks the start of each frame and carries the frame’s MODCOD, sent in a very robust modulation.',
  'Spectral inversion': 'A flipped spectrum, where higher input frequencies become lower output frequencies. A high-side LO causes it.',
  'Symbol rate': 'Symbols sent per second. It sets a carrier’s width, which is about the symbol rate at the −3 dB points.',
  Transponder: 'A satellite channel that receives a band of uplink signals, shifts them to the downlink and amplifies them together.',
  'Eb/N0': 'Energy per data bit divided by noise density. Useful for comparing MODCODs with different bit rates.',
  EIRP: 'Effective isotropic radiated power. Transmit power plus antenna gain, the strength of the beam in its pointing direction.',
  FEC: 'Forward error correction. Extra coded bits that let a receiver repair errors without a retransmission.',
  'G/T': 'Receive antenna gain divided by system noise temperature, in dB/K. The standard figure of merit for a receiver.',
  HPA: 'High-power amplifier. The final amplifier at an uplink site.',
  IBO: 'Input backoff. How far the drive into an amplifier is below the level that saturates it.',
  IF: 'Intermediate frequency. A lower frequency used between the RF and the modem, often L-band.',
  IM3: 'Third-order intermodulation. Products at 2f1 − f2 and 2f2 − f1 that land next to the carriers.',
  IP3: 'Third-order intercept. The level where the third-order products would catch up with the carrier, if both kept rising at their low-level slopes. A higher IP3 means a more linear device.',
  LDPC: 'The inner, powerful error-correcting code in DVB-S2. LDPC is why links fail so abruptly at threshold.',
  LNA: 'Low-noise amplifier. The first gain stage, which sets most of the receive noise figure.',
  LNB: 'Low-noise block downconverter. An LNA, filter and mixer at the feed that converts the downlink to L-band.',
  LO: 'Local oscillator. The steady signal a mixer multiplies the input by to shift its frequency.',
  MER: 'Modulation error ratio. Measured from how far received symbols sit from their nearest ideal positions, so it can read too high on a very poor signal.',
  MODCOD: 'A modulation and code rate pair, such as 8PSK 2/3. Higher ones carry more data and need a cleaner signal.',
  'Noise figure': 'How much noise a device adds to a signal, in dB. A lower noise figure means a quieter device.',
  OBO: 'Output backoff. How far an amplifier’s output is below its saturated output.',
  P1dB: 'The level where gain has compressed by 1 dB.',
  QEF: 'Quasi-error-free. The DVB-S2 threshold where the stream is effectively free of errors.',
  RBW: 'Resolution bandwidth. The analyzer filter width. It sets the noise floor and how close signals can be resolved.',
  Saturation: 'The point where an amplifier’s or a mixer’s output stops rising with more drive.',
  SFD: 'Saturated flux density. The signal strength at the satellite that drives its amplifier to full output.',
  'Side lobe': 'A weaker response of an antenna away from its main beam.',
  'Step-track': 'A tracking method that nudges the antenna and follows the strongest measured signal.',
  TWTA: 'Traveling-wave tube amplifier. The high-power output stage on many satellites.',
  // Spectrum Analyzer Lab terms (the glossary lists them alphabetically).
  Attenuation: 'Loss added on purpose in a signal path. At an analyzer input it protects the analyzer from strong signals but raises its noise floor.',
  'Channel power': 'The total power added up across a band, such as one carrier, instead of a single marker reading.',
  Coupler: 'A device that passes a small, known fraction of a strong signal to the analyzer so you can measure it safely.',
  DANL: 'Displayed average noise level. The analyzer’s own noise floor on the screen, which sets the weakest signal you can see.',
  'DC block': 'A part that stops DC voltage from reaching the analyzer input while letting the signal through.',
  Detector: 'The rule that picks one value to draw for each screen point, such as the peak, the sample or the average.',
  'FFT analysis': 'Capturing a slice of signal at once and computing its spectrum, which is fast at narrow RBW but can miss signals far weaker than the strongest signal in the capture.',
  Marker: 'A movable point on the trace that reads out the frequency and level at that spot.',
  'Max hold': 'A trace mode that keeps the highest value seen at each point, which catches signals that come and go.',
  'Noise marker': 'A marker that reads noise as a level per hertz, so readings do not depend on the RBW.',
  Overload: 'A signal strong enough to distort inside the analyzer, which creates false signals and wrong readings.',
  Preamp: 'A low-noise amplifier at the input that lowers the noise floor so weak signals show up.',
  'Reference level': 'The level at the top of the screen. Set too low and a strong signal overloads the analyzer.',
  Span: 'The width of the frequency range shown on the screen.',
  'Sweep time': 'How long one sweep across the span takes. Too fast and the trace reads low and wrong.',
  UNCAL: 'A warning that the settings, such as a too-fast sweep, make the displayed level inaccurate.',
  VBW: 'Video bandwidth. A filter that smooths the measured level before the trace is drawn, which averages noise without changing the resolution.',
  // Mixer Lab C-band site terms.
  Desensitization: 'A receiver losing sensitivity because a strong signal drives an amplifier into compression. The weak signal and the amplifier’s own noise lose gain together, so the harm is that noise from later stages counts for more: Tsys and the noise floor rise against the carrier.',
  'Spectral regrowth': 'New power on both sides of a wide signal, made when an amplifier distorts that signal. The regrowth spreads to about three times the signal width.',
  'Crest factor': 'How far a signal’s peaks rise above the signal’s average power, in dB. A 5G signal peaks about 8 dB above average.',
  'Out-of-band emission': 'Power a transmitter leaks outside the transmitter’s own channel. Emission that lands on a receiver’s band can only be reduced at the transmitter.',
  'Duty cycle': 'The fraction of time a pulsed transmitter is on. A 1 µs pulse sent 1000 times a second gives a 0.1% duty cycle.',
  Tsys: 'The system noise temperature: the whole chain’s noise stated in kelvin, another way to give a noise figure. A higher Tsys means a higher noise floor.',
  'Waveguide cutoff': 'The lowest frequency a waveguide passes. Below the cutoff a signal dies out within a short length, and above the cutoff the signal passes.',
};

// Lesson numbers in a URL are one-based, and anything invalid falls back to the first lesson.
export function parseLesson(search, count) {
  const raw = new URLSearchParams(search).get('lesson');
  if (raw === null || !/^\d+$/.test(raw)) return 0;
  const n = Number(raw);
  return n >= 1 && n <= count ? n - 1 : 0;
}

export function writeLesson(index, extra = {}) {
  const q = new URLSearchParams(extra);
  q.set('lesson', index + 1);
  history.replaceState(null, '', `?${q}`);
}

const WORD_TERMS = new Set(['Beacon', 'Compression', 'Constellation', 'Hysteresis', 'Noise figure', 'Saturation', 'Side lobe', 'Spectral inversion', 'Step-track', 'Symbol rate', 'Transponder', 'Attenuation', 'Coupler', 'Detector', 'Preamp', 'Overload', 'Desensitization', 'Spectral regrowth', 'Crest factor', 'Out-of-band emission', 'Duty cycle', 'Waveguide cutoff']);
const names = Object.keys(TERMS).flatMap((t) => (WORD_TERMS.has(t) ? [t, t.toLowerCase()] : [t])).sort((a, b) => b.length - a.length);
const PATTERN = new RegExp(`(?<![\\w/])(${names.map((t) => t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|')})s?(?![\\w/])`, 'g');
const termFor = (word) => (TERMS[word] ? word : Object.keys(TERMS).find((t) => t.toLowerCase() === word));

// Splits text so the first use of each glossary term can become a link.
export function splitTerms(text) {
  const parts = [], seen = new Set();
  let last = 0;
  for (const m of text.matchAll(PATTERN)) {
    const term = termFor(m[1]);
    if (seen.has(term)) continue;
    seen.add(term);
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push({ term, text: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

const STYLE = `
.suiteBar { display:inline-flex; flex-wrap:wrap; align-items:center; gap:4px 10px; margin-left:auto; font-size:12px; }
.suiteBar button { width:auto; margin:0; padding:3px 8px; font-size:12px; }
.suiteTerms { width:min(560px, calc(100vw - 32px)); max-height:80vh; padding:14px; background:var(--panel); color:var(--text); border:1px solid var(--line); border-radius:6px; }
.suiteTerms::backdrop { background:rgba(0,0,0,.6); }
.suiteTerms h2 { margin:0; }
.suiteTerms .head { position:sticky; top:-14px; z-index:1; display:flex; justify-content:space-between; align-items:center; gap:8px; margin:-14px -14px 8px; padding:10px 14px; background:var(--panel); border-bottom:1px solid var(--line); }
.suiteTerms .head button { width:auto; margin:0; }
.suiteTerms dl { display:block; font:13px/1.45 system-ui, "Segoe UI", sans-serif; margin:0; }
.suiteTerms dt { color:var(--text); font-weight:600; margin-top:8px; }
.suiteTerms dd { color:var(--muted); margin:0; text-align:left; }
.suiteTerms dt.flash { color:var(--accent); }
.termLink { all:unset; cursor:help; text-decoration:underline dotted; text-underline-offset:2px; }
.termLink:focus-visible { outline:2px solid var(--accent); outline-offset:1px; }
.suiteJump { display:none; }
.spot { outline:2px solid var(--accent); outline-offset:2px; border-radius:4px; }
label.spot { background:rgba(79,224,192,.07); color:var(--text); }
tr.spot, dt.spot, dd.spot { outline:none; }
tr.spot td, dt.spot, dd.spot { background:rgba(79,224,192,.14); color:var(--text); }
dt.spot { box-shadow:inset 3px 0 var(--accent); padding-left:6px; }
.suiteWip { margin:0; padding:6px 16px; background:rgba(232,163,61,.12); border-bottom:1px solid rgba(232,163,61,.35); color:#e8a33d; font-size:12px; }
.sources summary { cursor:pointer; color:var(--muted); font-size:12px; }
.sources dl { display:block; margin:6px 0 0; font:12px/1.45 system-ui, "Segoe UI", sans-serif; }
.sources dt { color:var(--text); font-weight:600; margin-top:8px; }
.sources dd { color:var(--muted); margin:2px 0 0; text-align:left; overflow-wrap:anywhere; }
.spotGlow { position:fixed; z-index:19; left:0; right:0; bottom:0; height:18px; pointer-events:none; background:linear-gradient(to top, rgba(79,224,192,.5), rgba(79,224,192,0)); animation:spotGlow 2.4s ease-in-out infinite; }
.spotGlow[hidden] { display:none; }
@keyframes spotGlow { 0%, 100% { opacity:.2; } 50% { opacity:.85; } }
@media (prefers-reduced-motion: reduce) { .spotGlow { animation:none; opacity:.55; } }
.tcard { background:var(--panel); border:1px solid var(--line); border-radius:6px; padding:10px 14px; font-size:13.5px; line-height:1.5; }
.tcard-title { margin:0 0 8px; font-size:15px; }
.tcard-kind { color:var(--muted); font-size:13px; font-weight:400; }
.tcard-part { margin:0 0 9px; }
.tcard-part p { margin:0; max-width:68ch; }
.tcard-tag { font-size:11px; text-transform:uppercase; letter-spacing:.08em; color:var(--muted); margin-bottom:2px; }
.tcard-part.see { border-left:3px solid var(--accent); padding-left:10px; }
.tcard-part.see .tcard-tag { color:var(--accent); }
.tcard-foot { color:var(--accent); font-size:13px; margin:0 0 8px; }
.tcard-nav { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
.tcard-nav button { width:auto; margin:0; }
.pinCol { position:sticky; top:10px; align-self:start; height:calc(100vh - var(--headH, 50px) - 20px); display:flex; flex-direction:column; gap:10px; min-width:0; }
.pinCol > .tcard { flex:none; max-height:60%; overflow-y:auto; }
/* The nav stays in view while its card scrolls. The shadow covers the card's bottom padding, where text would show under the buttons. */
.pinCol > .tcard > .tcard-nav { position:sticky; bottom:0; z-index:1; padding-top:6px; background:var(--panel); box-shadow:0 10px 0 var(--panel); }
/* Keyboard focus stops clear of that nav (--navH is its measured height). On the items, not the card: the nav's own buttons must not scroll it. */
.pinCol > .tcard :is(a, button, select, input, summary):not(.tcard-nav *) { scroll-margin-bottom:calc(var(--navH, 0px) + 14px); }
.pinCol.full > .tcard { max-height:100%; }
.pinUnder { flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:10px; }
@media (max-width:1180px) {
  .pinCol { position:static; height:auto; }
  .pinCol > .tcard, .pinCol.full > .tcard { max-height:none; overflow:visible; }
  .pinUnder { flex:none; overflow:visible; }
  .pinCol > .tcard > .tcard-nav { position:static; }
  .pinCol > .tcard :is(a, button, select, input, summary):not(.tcard-nav *) { scroll-margin-bottom:0; }
}
.ref { all:unset; display:inline; background:rgba(79,224,192,.13); border-radius:3px; padding:0 3px; white-space:nowrap; cursor:pointer; transition:background .2s; }
.ref:hover, .ref:focus { background:rgba(79,224,192,.28); }
.ref:focus-visible { outline:2px solid var(--accent); outline-offset:1px; }
.ref[data-dir="down"]::after { content:" ↓"; color:var(--accent); font-size:12px; }
.ref[data-dir="up"]::after { content:" ↑"; color:var(--accent); font-size:12px; }
.ref[data-dir="right"]::after { content:" →"; color:var(--accent); font-size:12px; }
.refPreview { outline:2px solid rgba(79,224,192,.35); outline-offset:2px; }
.pinUnder { scroll-padding:8px; } /* room for the outline of a target that a click scrolls to the edge */
.refMarked { outline:2px solid var(--accent); outline-offset:2px; animation:refPulse 1.1s ease-out 1; }
/* The area under the card cuts off anything drawn outside its boxes, so a whole box is outlined inside its edge. */
.pinUnder > .refPreview, .pinUnder > .refMarked { outline-offset:-2px; }
@keyframes refPulse { 0% { outline-color:rgba(79,224,192,.35); box-shadow:0 0 0 0 rgba(79,224,192,.55); } 100% { outline-color:var(--accent); box-shadow:0 0 0 10px rgba(79,224,192,0); } }
.refGlow { position:fixed; z-index:19; height:30px; pointer-events:none; animation:refGlow 1s ease-in-out infinite; }
.refGlow[hidden] { display:none; }
.refGlow[data-dir="down"] { background:linear-gradient(to top, rgba(79,224,192,.55), rgba(79,224,192,0)); }
.refGlow[data-dir="up"] { background:linear-gradient(to bottom, rgba(79,224,192,.55), rgba(79,224,192,0)); }
@keyframes refGlow { 0%, 100% { opacity:.35; } 50% { opacity:1; } }
@media (prefers-reduced-motion: reduce) { .refMarked { animation:none; } .refGlow { animation:none; opacity:.8; } }
@media (max-width:720px) {
  body { padding-bottom:calc(56px + env(safe-area-inset-bottom)); }
  html { scroll-padding-bottom:calc(64px + env(safe-area-inset-bottom)); } /* a reference scrolls its target clear of the dock */
  section { scroll-margin-top:8px; }
  .suiteBar a { display:inline-flex; align-items:center; min-height:36px; }
  .suiteJump { display:flex; gap:4px; position:fixed; z-index:20; left:0; right:0; bottom:0; padding:6px 8px calc(6px + env(safe-area-inset-bottom)); background:var(--panel); border-top:1px solid var(--line); }
  .suiteJump button { flex:1 1 0; min-width:0; width:auto; margin:0; padding:4px 2px; font-size:12px; }
}`;

// jumps: [[elementId, label]] for the phone bar, which keeps controls and their effects one tap apart.
// elementId can be a list, for a page that swaps panels: the jump goes to the first one showing.
// names, nameFlags: the lab's ROW_NAMES and case flags, so text() turns the words that name a shown row into references.
export function mountSuite(id, { jumps = [], action = null, names = null, nameFlags = 'i' } = {}) {
  const index = LABS.findIndex((x) => x.id === id), next = LABS[index + 1];
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.append(style);

  // A glossary-looking dialog: a sticky head with a Close button, then a list.
  const termsDialog = (label, heading) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'suiteTerms';
    dialog.setAttribute('aria-label', label);
    const head = document.createElement('div'), title = document.createElement('h2'), close = document.createElement('button');
    head.className = 'head';
    title.textContent = heading;
    close.textContent = 'Close';
    close.addEventListener('click', () => dialog.close());
    head.append(title, close);
    const list = document.createElement('dl');
    dialog.append(head, list);
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    document.body.append(dialog);
    return { dialog, title, list };
  };
  const { dialog, list } = termsDialog('Glossary', 'Terms'), entries = new Map();
  for (const [term, text] of Object.entries(TERMS).sort(([a], [b]) => a.localeCompare(b))) {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    entries.set(term, dt);
    dt.textContent = term;
    dd.textContent = text;
    list.append(dt, dd);
  }

  const bar = document.createElement('div'), place = document.createElement('span'), terms = document.createElement('button');
  bar.className = 'suiteBar';
  place.textContent = `Lab ${index + 1} of ${LABS.length}`;
  terms.textContent = 'Terms';
  terms.addEventListener('click', () => dialog.showModal());
  bar.append(place, terms);
  if (next) {
    const a = document.createElement('a');
    a.href = next.href;
    a.textContent = `Next: ${next.name}`;
    bar.append(a);
  }
  const report = document.createElement('a');
  report.textContent = 'Report an issue';
  report.target = '_blank';
  report.rel = 'noopener';
  // Filled in when opened, so the issue names the step the reader is on.
  const fill = () => {
    const body = `Lab: ${LABS[index]?.name ?? id}\nPage: ${location.pathname}${location.search}\n\nWhat is wrong or inaccurate:\n\n\nWhat you expected:\n`;
    report.href = `${REPO}/issues/new?${new URLSearchParams({ title: `[${LABS[index]?.name ?? id}] `, body })}`;
  };
  fill();
  for (const type of ['pointerdown', 'focus']) report.addEventListener(type, fill);
  bar.append(report);
  const header = document.querySelector('header');
  header.append(bar);
  // The pinned column is as tall as the window below the header.
  const headH = () => document.documentElement.style.setProperty('--headH', `${header.offsetHeight}px`);
  headH();
  if (typeof ResizeObserver === 'function') new ResizeObserver(headH).observe(header);
  if (LABS[index]?.inWork) {
    const notice = document.createElement('p');
    notice.className = 'suiteWip';
    notice.textContent = 'Still in work: this lab has known bugs that are being fixed, so some readings or steps may be wrong.';
    document.querySelector('header').after(notice);
  }

  if (jumps.length) {
    const dock = document.createElement('nav');
    dock.className = 'suiteJump';
    dock.setAttribute('aria-label', 'Jump to');
    for (const [target, label] of jumps) {
      const b = document.createElement('button');
      b.textContent = label;
      b.addEventListener('click', () => [target].flat().map((t) => document.getElementById(t)).find((el) => el?.getClientRects().length)?.scrollIntoView({ block: 'start' }));
      dock.append(b);
    }
    if (action) {
      const b = document.createElement('button');
      b.id = `${action.id}Dock`; // so a lab can hide the button where the action does not apply
      b.textContent = action.label;
      b.addEventListener('click', () => document.getElementById(action.id).click());
      dock.append(b);
    }
    document.body.append(dock);
  }

  const define = (term) => {
    dialog.showModal();
    for (const dt of entries.values()) dt.classList.remove('flash');
    entries.get(term).classList.add('flash');
    entries.get(term).scrollIntoView({ block: 'center' });
  };

  // A glow along the bottom edge while a highlight sits wholly below the window, until the reader has scrolled to it once.
  const glow = document.createElement('div');
  glow.className = 'spotGlow';
  glow.hidden = true;
  glow.setAttribute('aria-hidden', 'true');
  document.body.append(glow);
  let glowKey = '', glowDone = true;
  // The glow shows while a box sits wholly below the window, and ends for that set of boxes once a box seen below has come
  // into view. Until a box has been seen below, nothing ends the glow, so a box pushed down after the step opened (a plot still
  // laying out, or the page's own scroll on a tab change) still glows.
  let seenBelow = false;
  const updateGlow = () => {
    let below = false;
    if (!glowDone) {
      const dock = document.querySelector('.suiteJump');
      const floor = dock && getComputedStyle(dock).display !== 'none' ? dock.getBoundingClientRect().top : innerHeight;
      below = [...document.querySelectorAll('.spot')].some((el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= floor; });
      if (below) seenBelow = true; else if (seenBelow) glowDone = true;
      glow.style.bottom = `${innerHeight - floor}px`;
    }
    glow.hidden = glowDone || !below;
  };
  addEventListener('scroll', updateGlow, { passive: true, capture: true }); // capture: a column that scrolls on its own, as Peaker's does, counts too
  addEventListener('resize', updateGlow);
  // A page that boxes once, then lays out (a plot sizing itself), moves boxes without a scroll: check again when the page grows.
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => updateGlow()).observe(document.body);

  const lessonText = document.getElementById('lessonText');
  let line = null;
  if (lessonText) {
    line = document.createElement('p');
    line.className = 'note';
    line.hidden = true;
    lessonText.after(line);
  }
  const refs = mountRefs(), cardsToTop = watchCards();
  let allowed = null, popupBox = null;
  const written = new Map(); // element → its text, so a new allow-list can write it again
  // The rows the text may reference: named in it, allowed and shown now.
  const refRows = (text) => (names ? namedRows(text, names, nameFlags).filter((r) => (!allowed || allowed.has(r)) && refs.visible(r)) : []);
  const write = (el, text, pointing = true) => {
    const rows = pointing ? refRows(text) : [];
    if (!textKey(el, text, rows) && el.textContent === text) return;
    if (pointing) written.set(el, text);
    const parts = names && pointing ? splitText(text, { names, flags: nameFlags, allow: new Set(rows) }) : splitTerms(text);
    el.replaceChildren(...parts.map((part) => {
      if (typeof part === 'string') return part;
      if (part.row) return refs.make(part);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'termLink';
      b.textContent = part.text;
      b.title = TERMS[part.term];
      b.addEventListener('click', () => define(part.term));
      return b;
    }));
    refs.schedule(); // arrows once laid out, and drop an outline whose reference vanished
  };
  // Elements whose references change are written again. The rest keep their buttons.
  const setAllowed = (rows) => {
    allowed = rows ? new Set(rows) : null;
    for (const [el, text] of written) {
      if (el.isConnected) write(el, text); else written.delete(el);
    }
  };
  return {
    // Writes explanatory text: words that name a shown row become references, and the first use of each glossary term a link.
    // Live text rebuilt every frame keeps its buttons while the text and the visible rows stay the same.
    // With false as the third argument, a note beside a control gets its glossary links and points at nothing.
    text: write,
    // A step, experiment, ticket or scene opened: no outline or preview, cards at their top, and a new allow-list.
    // rows are the ROW_NAMES keys references may point at, as a Set or array, or null for any shown row. Call it once per open.
    open(rows) {
      refs.clear();
      cardsToTop();
      setAllowed(rows);
    },
    // Changes the allow-list only. The same list again does nothing, so a render function can call it.
    allow(rows) {
      const next = rows && new Set(rows);
      if (next ? allowed?.size === next.size && [...next].every((r) => allowed.has(r)) : !allowed) return;
      setAllowed(next);
    },
    // Writes text again whose rows appeared or went, for a page whose targets change while its text stays.
    refresh() { setAllowed(allowed); refs.schedule(); },
    // Turns a label into a glossary-style link to a one-entry dialog. The entry is not added to the glossary.
    popup(labelEl, heading, text) {
      popupBox ??= termsDialog(heading, heading);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'termLink';
      b.textContent = labelEl.textContent;
      b.title = text;
      b.addEventListener('click', () => {
        const dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = heading;
        dd.textContent = text;
        popupBox.title.textContent = heading;
        popupBox.dialog.setAttribute('aria-label', heading);
        popupBox.list.replaceChildren(dt, dd);
        popupBox.dialog.showModal();
      });
      labelEl.replaceChildren(b);
    },
    // Marks what the current lesson talks about, so nobody has to hunt for it. Takes ids or elements.
    // A control is marked with its label, a result value with its name, and a chart with its panel.
    spotlight(targets = []) {
      for (const el of document.querySelectorAll('.spot')) el.classList.remove('spot');
      for (const target of targets) {
        const el = typeof target === 'string' ? document.getElementById(target) : target;
        if (!el) continue;
        if (el.tagName === 'DD') el.previousElementSibling?.classList.add('spot');
        const shown = el.matches('input, select, output') ? el.closest('label') : el.tagName === 'CANVAS' ? el.closest('section') : null;
        (shown ?? el).classList.add('spot');
      }
      // Some pages rebuild rows on every render, so a step is recognized by what it names, not by element identity.
      // The address is part of the key, so a new step or experiment boxing the same rows still glows.
      const key = targets.length ? `${location.search}|${targets.map((t) => (typeof t === 'string' ? t : t ? t.id || t.firstChild?.textContent : '')).join('|')}` : '';
      if (key !== glowKey) { glowKey = key; glowDone = !key; seenBelow = false; }
      updateGlow();
      requestAnimationFrame(() => updateGlow()); // again once this frame has laid out
    },
    // Shows a related lesson, plus the next lab once the last lesson is reached.
    related(see, isLast) {
      if (!line) return;
      const targets = [see, isLast && next ? { href: next.href, text: `Next lab: ${next.name}` } : null].filter(Boolean);
      line.hidden = !targets.length;
      line.replaceChildren(...targets.flatMap((target, k) => {
        const a = document.createElement('a');
        a.href = target.href;
        a.textContent = target.text;
        return k ? [' · ', a] : [a];
      }));
    },
  };
}
