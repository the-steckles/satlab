import { gainDbi } from '../../../lib/antenna.js';
import { MODCODS } from '../../../lib/modcods.js';
import { atmosphericLossDb, fsplDb, slantRangeKm } from '../../../lib/path.js';
import { RECEIVER_NAMES } from '../../../lib/receiver.js';
import { writeParts } from '../../../lib/card.js';
import { PRE_FILTERS, blockLossDb, dbmToMw, lnaOutOfBandDb, mwToDbm, overlapFraction, preFilterOf, productList } from './blocks.js';
import { LO_HZ, runSite } from './cascade.js';
import { SITE_KINDS, drawRadarTimeline, drawSiteSpectrum } from './plots.js';
import { fmt, pctText } from './format.js';
import {
  DEFAULT_SITE, PAIR_KINDS, carrierFeedDbm, channelsOf, radarChannels, hitShare, interfererFeed, oobeBlock, overlapText, pairOverlap, radarOutage, stateShare,
  stateKind, stateNames, stateRadars,
} from './sources.js';
import { SITE_LESSONS, lessonSite, matchesStep, stepText } from './lessons.js';
import { MAX_CARRIERS, MAX_INTERFERERS, RANGES, decodeSite, encodeSite, interfererDefault } from './url.js';
import { rejectionNeeded, siteVerdict } from './verdict.js';

const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const sumDbm = (...dbm) => mwToDbm(dbm.reduce((t, v) => t + dbmToMw(v), 0));

const PRESET_NAMES = { macro5g: '5G macro cell', small5g: '5G small cell', asr9: 'ASR-9 airport radar', asr11: 'ASR-11 airport radar', wsr88d: 'WSR-88D weather radar' };
const CUSTOM_NAMES = { '5g': 'Custom 5G', radar: 'Custom pulsed radar', cw: 'Custom CW' };
const kindName = (i) => (i.preset === 'custom' ? CUSTOM_NAMES[i.type] : PRESET_NAMES[i.preset]);
const LO_MHZ = LO_HZ / 1e6;
const mhz = (hz) => fmt(hz / 1e6);
const paren = (v) => (v < 0 ? `(${fmt(v)})` : fmt(v));
// One tab per group of time states. The three two-radar kinds share one tab, with the Radar shown list to choose.
const KIND_NAMES = { clear: 'Between pulses', side: 'Side-lobe pulse', main: 'Main-beam pulse', pair: 'Two radars at once' };
const tabOf = (s) => (PAIR_KINDS.includes(stateKind(s)) ? 'pair' : stateKind(s));
const VIEWS = {
  feed: { name: 'Feed', lo: 2500e6, hi: 4500e6, band: [3400e6, 4200e6] },
  lnaOut: { name: 'LNA output', lo: 2500e6, hi: 4500e6, band: [3400e6, 4200e6] },
  ifOut: { name: 'IF output', lo: 500e6, hi: 2200e6, band: [950e6, 1750e6] },
};
const STAGES = {
  feed: { name: 'Feed', fields: [['dish.diameterM', 'Dish diameter (m)'], ['dish.azDeg', 'Dish azimuth (°)'], ['dish.elDeg', 'Dish elevation (°)'], ['dish.heightM', 'Dish height (m)'], ['dish.antTempK', 'Antenna noise temperature (K)']] },
  lna: { name: 'LNA', fields: [['lna.gainDb', 'Gain (dB)'], ['lna.tempK', 'Noise temperature (K)'], ['lna.p1dbDbm', 'Output P1dB (dBm)'], ['lna.oip3Dbm', 'OIP3 (dBm)'], ['lna.oip2Dbm', 'OIP2 (dBm)'], ['lna.oobSlopeDbPerGHz', 'Out-of-band roll-off (dB per GHz)']] },
  pre: { name: 'Pre-filter', fields: [] },
  cable: { name: 'Cable', fields: [['cableLossDb', 'Cable loss (dB)']] },
  dc: { name: 'Downconverter', fields: [['dc.convGainDb', 'Conversion gain (dB)'], ['dc.nfDb', 'Noise figure (dB)'], ['dc.p1dbDbm', 'Output P1dB (dBm)'], ['dc.iip3Dbm', 'IIP3 (dBm)']] },
};
const COMMON = [['fMHz', 'Center (MHz)'], ['peakEirpDbm', 'Peak EIRP (dBm)'],
  ['distanceM', 'Distance (m)'], ['bearingDeg', 'Bearing (°)'], ['heightM', 'Height (m)'], ['extraLossDb', 'Extra path loss (dB)'], ['polLossDb', 'Polarization loss (dB)']];
// The radar's sweep sets its gain toward the site through the time states, so only 5G and CW have a fixed value.
const BY_TYPE = {
  '5g': [['bwMHz', 'Bandwidth (MHz)'], ['towardSiteDb', 'Gain toward the site (dB)'], ['crestDb', 'Crest factor (dB)'], ['oobeDbmPerMHz', 'Out-of-band emission (dBm per MHz)']],
  radar: [['bwMHz', 'Bandwidth (MHz)'], ['pulseUs', 'Pulse width (µs)'], ['prfHz', 'PRF (Hz)'], ['scanPeriodS', 'Scan period (s)'], ['beamwidthDeg', 'Beamwidth (°)'], ['sidelobeDb', 'Side lobe (dB)'],
    ['scanRotations', 'Rotations per scan cycle'], ['hitRotations', 'Rotations that sweep the dish'], ['tiltDeg', 'Antenna tilt (°)'],
    ['pulse2Us', 'Second pulse (µs), 0 for none'], ['pulse2OffsetMHz', 'Second pulse offset (MHz)'], ['pulse2BwMHz', 'Second pulse bandwidth (MHz)']],
  cw: [['towardSiteDb', 'Gain toward the site (dB)']],
};
// Fields whose names trap a newcomer, each with a note under the field. Crest factor and EIRP link to the glossary.
const EIRP_NOTE = 'EIRP: transmit power plus the antenna’s gain toward the direction of the beam.';
const FIELD_NOTES = {
  peakEirpDbm: EIRP_NOTE,
  polLossDb: 'Polarization loss: how much weaker the interferer arrives because the interferer’s waves are turned at a different angle from the dish’s feed.',
  crestDb: 'Crest factor: how far the interferer’s peaks rise above the interferer’s average power.',
  prfHz: 'PRF, the pulse repetition frequency: how many pulses the radar sends each second.',
};
// The Carriers table's headers that the step text names, so a reference scrolls the table to its column.
const COL_ROWS = { 'C (dBm)': 'col:c', 'N (dBm)': 'col:n', 'I (dBm)': 'col:i', 'C/(N+I) (dB)': 'col:cn', 'Need (dB)': 'col:need', 'Margin (dB)': 'col:margin',
  State: 'col:state', [KIND_NAMES.main]: 'col:main', Outage: 'col:outage' };
const PRE_FIELDS = [['lossDb', 'Insertion loss (dB)'], ['stopDb', 'Stopband limit (dB below the passband)'], ['rejectionDb', 'Rejection at 3980 MHz (dB)']];
const OIP3_NOTE = 'Real parts seldom have OIP3 this far from P1dB + 10 dB.';
const OOBE_TEXT = 'A filter at your site can’t fix this. Out-of-band emission from a 5G transmitter lands inside your receive band, so the emission must be reduced at the source.';
const STATE_RULE = "Locked needs at least 1 dB of margin. Marginal is 0 to 1 dB. Below the need, the receiver's error correction fails. When C/(N+I) itself falls below −3 dB, the demodulator loses the carrier.";

const getPath = (o, path) => path.split('.').reduce((x, k) => x[k], o);

export function mountSite({ suite, onLessonChange }) {
  const S = { site: null, state: 'clear', node: 'feed', stage: 'lna', lesson: 0, timer: 0 };

  // Writes the site into the address, then re-renders once focus has settled, so Tab still reaches the next field.
  function commit() {
    const q = new URLSearchParams({ scene: 'site', lesson: S.lesson + 1 }), enc = encodeSite(S.site);
    if (enc) q.set('site', enc);
    history.replaceState(null, '', `?${q}`);
    clearTimeout(S.timer);
    S.timer = setTimeout(render, 0);
  }

  // Interferer ids stay in the address, and readers see "5G macro cell 1" instead of "macro5g-1".
  let names = new Map();
  const nice = (text) => {
    if (!names.size) return text;
    const ids = [...names.keys()].sort((a, b) => b.length - a.length).map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); // ids come from the address
    return String(text).replace(new RegExp(`(?<![\\w-])(${ids.join('|')})(?![\\w-])`, 'g'), (id) => names.get(id));
  };
  function nameInterferers() {
    const count = {};
    names = new Map(S.site.interferers.map((i) => {
      const kind = kindName(i);
      count[kind] = (count[kind] ?? 0) + 1;
      return [i.id, `${kind} ${count[kind]}`];
    }));
    // A two-pulse radar's channels read "ASR-11 airport radar 1, 1 µs pulse".
    for (const c of radarChannels(S.site)) if (c.parentId) names.set(c.id, `${names.get(c.parentId)}, ${c.pulseUs} µs pulse`);
  }

  function numInput(obj, key, rangeKey, k, ariaLabel) {
    const [min, max] = RANGES[rangeKey], input = el('input');
    Object.assign(input, { type: 'number', min, max, step: 'any', value: +(+obj[key]).toFixed(3) });
    input.dataset.k = k;
    if (ariaLabel) input.setAttribute('aria-label', ariaLabel);
    input.addEventListener('change', () => {
      const v = +input.value;
      if (input.value === '' || !Number.isFinite(v) || v < min || v > max) { input.value = +(+obj[key]).toFixed(3); return; }
      obj[key] = v;
      commit();
    });
    return input;
  }
  const field = (label, control) => {
    const l = el('label', label);
    l.append(control);
    return l;
  };
  // A number cell whose formula shows on hover, and in the section's formula line on tap.
  const cell = (text, formula) => {
    const td = el('td', text);
    if (formula) Object.assign(td, { title: formula, tabIndex: 0, className: 'f' });
    return td;
  };
  const row = (cells) => {
    const tr = el('tr');
    tr.append(...cells.map((c) => (c instanceof Node ? c : el('td', c))));
    return tr;
  };
  const wrap = (...nodes) => {
    const td = el('td');
    td.append(...nodes);
    return td;
  };

  function renderChain(r) {
    const { site } = S, [L, D] = r.stages;
    const item = (id, small, stage) => {
      const b = el('button', STAGES[id].name);
      b.dataset.row = `site:${id}`;
      b.classList.toggle('active', S.stage === id);
      b.setAttribute('aria-pressed', S.stage === id);
      b.append(el('small', small));
      if (stage?.pastP1dB || stage?.peakPastP1dB) b.append(el('span', stage.pastP1dB ? 'past P1dB' : 'peaks past P1dB', 'badge'));
      b.addEventListener('click', () => { S.stage = id; render(); });
      return b;
    };
    const pre = el('label', 'Pre-filter', 'chainItem'), select = el('select');
    pre.classList.toggle('active', S.stage === 'pre');
    pre.dataset.row = 'sitePreFilter';
    select.id = 'sitePreFilter';
    select.append(...Object.entries(PRE_FILTERS).map(([k, f]) => new Option(k === 'none' ? 'None' : f.name, k)));
    select.value = site.preFilter;
    select.addEventListener('change', () => { site.preFilter = select.value; S.stage = 'pre'; commit(); });
    // Clicking the box opens the filter's values. The select itself must not re-render, or its list would close.
    pre.addEventListener('click', (e) => { if (e.target !== select && S.stage !== 'pre') { S.stage = 'pre'; render(); } });
    pre.append(select);
    $('siteChain').replaceChildren(
      item('feed', `Tsys ${fmt(r.tsysK, 0)} K`), pre,
      item('lna', `in ${fmt(L.inDbm)} dBm`, L), item('cable', `${fmt(site.cableLossDb)} dB`),
      item('dc', `in ${fmt(D.inDbm)} dBm`, D),
    );
    const notes = [];
    if (Math.abs(site.lna.oip3Dbm - (site.lna.p1dbDbm + 10)) > 15) notes.push(`LNA: ${OIP3_NOTE}`);
    if (Math.abs(site.dc.iip3Dbm + site.dc.convGainDb - (site.dc.p1dbDbm + 10)) > 15) notes.push(`Downconverter: ${OIP3_NOTE}`);
    $('siteChainNotes').replaceChildren(...notes.map((t) => el('p', t, 'note warn')));
  }

  function renderStage(r) {
    const { site } = S, box = $('siteStage'), def = STAGES[S.stage];
    box.dataset.row = `panel:${S.stage}`; // so a text that names one stage's panel never points at another stage's
    const parts = [el('h3', def.name)];
    const grid = el('div', undefined, 'siteFields');
    const stage = r.stages.find((x) => x.id === S.stage);
    grid.append(...def.fields.map(([path, label]) => {
      const keys = path.split('.'), key = keys.pop(), obj = keys.length ? getPath(site, keys.join('.')) : site;
      const f = field(label, numInput(obj, key, path, `stage.${path}`));
      if (key !== 'p1dbDbm' || !stage) return f;
      // One cell holds the field and the read-only input P1dB, so the line sits under the Output P1dB field.
      const box = el('div');
      box.append(f, el('p', `Input P1dB ${fmt(stage.p1dbInDbm)} dBm (output P1dB − ${S.stage === 'dc' ? 'conversion gain' : 'gain'} + 1 dB)`, 'note'));
      return box;
    }));
    if (S.stage === 'pre') {
      const edit = site.preFilterEdit[site.preFilter];
      if (!edit) parts.push(el('p', 'No filter is in front of the LNA. Choose one in the Pre-filter box in the chain row above.', 'note'));
      else {
        grid.append(...PRE_FIELDS.filter(([key]) => key in edit).map(([key, label]) => field(label, numInput(edit, key, `preFilter.${key}`, `pre.${site.preFilter}.${key}`))));
        const loss = preFilterOf(site.preFilter, edit).lossAtDb;
        const at = [...site.interferers.map((i) => [names.get(i.id), i.fMHz]), ['the 4100 MHz band center', 4100]];
        parts.push(el('p', `Filter loss: ${at.map(([n, f]) => `${fmt(loss(f * 1e6))} dB at ${f} MHz (${n})`).join(', ')}.`, 'note'));
      }
    }
    if (S.stage === 'dc') {
      const c = el('input');
      Object.assign(c, { type: 'checkbox', checked: site.dc.imageFilter });
      c.addEventListener('change', () => { site.dc.imageFilter = c.checked; commit(); });
      const l = el('label');
      l.append(c, 'Image filter in front of the mixer');
      grid.append(l);
    }
    parts.push(grid);
    if (stage) {
      const below = stage.p1dbInDbm - stage.inDbm;
      parts.push(el('p', `Input drive ${fmt(stage.inDbm)} dBm, which is ${fmt(Math.abs(below))} dB ${below >= 0 ? 'below' : 'above'} the input P1dB of ${fmt(stage.p1dbInDbm)} dBm. A weak carrier's gain drops ${fmt(stage.smallGainDropDb, 2)} dB.`, 'note'));
    } else if (S.stage === 'feed') {
      parts.push(el('p', `The system noise temperature at the feed is ${fmt(r.tsysK)} K, from the antenna, the feed, the LNA and every later stage.`, 'note'));
    }
    box.replaceChildren(...parts);
  }

  const shareOf = (s) => stateShare(S.site, s);
  // A phrase for a state that reads inside a sentence, such as "C is −60 dBm during a side-lobe pulse from the ASR-9 airport radar 1". The radar name goes last, so a name ending in "pulse" reads cleanly.
  function statePhrase(s) {
    const [a, b] = stateRadars(s).map((id) => names.get(id));
    return {
      clear: 'between pulses', side: `during a side-lobe pulse from the ${a}`, main: `during a main-beam pass of the ${a}`,
      both: `while ${a} and ${b} side-lobe pulses overlap`, mainSide: `while a main-beam pulse from ${a} overlaps a side-lobe pulse from ${b}`,
      mainMain: `while ${a} and ${b} main-beam pulses overlap`,
    }[stateKind(s)];
  }
  // The name of a state in the Radar shown list.
  function pickName(s) {
    const [a, b] = stateRadars(s).map((id) => names.get(id));
    return { side: a, main: a, both: `${a} and ${b}, side lobes`, mainSide: `${a} main beam, ${b} side lobe`, mainMain: `${a} and ${b}, both main beams` }[stateKind(s)];
  }
  // The state in a tab with the lowest carrier margin, which the tab opens first.
  const worstOf = (runs, tab) => Object.keys(runs).filter((s) => tabOf(s) === tab)
    .reduce((w, s) => (w && Math.min(...runs[w].carriers.map((c) => c.marginDb)) <= Math.min(...runs[s].carriers.map((c) => c.marginDb)) ? w : s), null);

  function renderTabs(states, runs) {
    const radars = radarChannels(S.site);
    $('siteTabsBox').hidden = !radars.length;
    if (!radars.length) return;
    // Under the radar rows: for each pair, how often each overlap happens.
    const lines = [];
    for (const s of states.filter((x) => stateKind(x) === 'both')) {
      const [a, b] = stateRadars(s), [na, nb] = [names.get(a), names.get(b)], line = (key, label) => {
        if (!states.includes(key)) return;
        const o = pairOverlap(S.site, key);
        lines.push({ text: `${label}: ${pctText(o.share)} of the time, ${overlapText(o)}` });
      };
      lines.push({ text: `${na} and ${nb} together`, strong: true });
      line(s, 'Side-lobe pulses overlap');
      line(`mainSide:${a}+${b}`, `${na} main beam with a pulse from ${nb}`);
      line(`mainSide:${b}+${a}`, `${nb} main beam with a pulse from ${na}`);
      line(`mainMain:${a}+${b}`, 'Both main beams');
    }
    lines.push({ text: `No radar sends ${pctText(shareOf('clear'))} of the time` });
    drawRadarTimeline($('siteTimeline'), {
      radars: radars.map((i) => {
        const o = radarOutage(i);
        return { name: names.get(i.id), dwellMs: o.dwellMs, everyS: o.everyS, hits: hitShare(i), scanPeriodS: i.scanPeriodS, pulseUs: i.pulseUs, prfHz: i.prfHz, share: { side: shareOf(`side:${i.id}`), main: shareOf(`main:${i.id}`) } };
      }),
      lines,
    });
    const tabs = Object.keys(KIND_NAMES).filter((k) => states.some((s) => tabOf(s) === k)), now = tabOf(S.state);
    $('siteTabs').replaceChildren(...tabs.map((k) => {
      const s = k === now ? S.state : worstOf(runs, k), b = el('button', KIND_NAMES[k]);
      b.dataset.row = `tab:${k}`;
      b.append(el('small', `${pctText(shareOf(s))} of the time`));
      b.classList.toggle('active', k === now);
      b.setAttribute('aria-pressed', k === now);
      b.addEventListener('click', () => { S.state = s; render(); });
      return b;
    }));
    // More than one radar or pair in this tab: choose which one the chain, spectrum and tables show.
    const same = states.filter((s) => tabOf(s) === now), pick = $('siteRadarPick');
    $('siteRadarPickBox').hidden = same.length < 2;
    pick.replaceChildren(...same.map((s) => new Option(pickName(s), s)));
    pick.value = S.state;
  }

  function renderSpectrum(r) {
    const v = VIEWS[S.node], node = r.nodes[S.node];
    $('siteNode').value = S.node;
    drawSiteSpectrum($('siteSpectrum'), { blocks: node.blocks.map((b) => ({ ...b, label: nice(b.label) })), loHz: v.lo, hiHz: v.hi, floorDbmPerMHz: node.noiseDbmPerHz + 60, band: v.band });
  }

  function carrierFeedFormula(c, feed) {
    if (c.feedDbm !== undefined) return `Feed level typed in: ${fmt(feed)} dBm.`;
    const { diameterM, elDeg } = S.site.dish, path = fsplDb(slantRangeKm(elDeg), c.fMHz), atm = atmosphericLossDb(c.fMHz, elDeg), g = gainDbi(0, diameterM, c.fMHz * 1e6);
    return `Feed = EIRP ${fmt(c.eirpDbw)} dBW + 30 − free-space loss ${fmt(path)} dB − atmosphere ${fmt(atm, 2)} dB + dish gain ${fmt(g)} dBi = ${fmt(feed)} dBm.`;
  }

  // Every main-beam pass and two-radar overlap that costs the carrier the lock. None of them fails the site.
  function outageCell(events) {
    if (!events.length) return cell('None');
    const named = (e) => `${e.text}, ${statePhrase(e.state)}`;
    const why = (e) => (e.kind === 'main'
      ? `The ${names.get(e.radars[0])} main beam passes for about ${fmt(e.dwellMs, 0)} ms = beamwidth ÷ 360 × scan period, once every scan period ÷ share of rotations that sweep the dish = ${fmt(e.everyS)} s.`
      : `${pickName(e.state)}: overlap share = duty × duty × beam shares = ${pctText(e.share)}. Overlaps per second = PRF × PRF × (pulse + pulse) × beam shares = ${e.perS.toPrecision(3)}. PRF is pulses per second. `
        + `Each lasts pulse × pulse ÷ (pulse + pulse) = ${fmt(e.us, 2)} µs. A beam share is the main-beam share of time for a main beam, and 1 minus that for a side lobe. Assumption: the pulse timings and rotations drift past each other.`);
    // Most frequent first, and only three in the cell, so a crowded site stays readable. The formula lists them all.
    const rate = (e) => (e.kind === 'main' ? 1 / e.everyS : e.perS);
    const sorted = [...events].sort((a, b) => rate(b) - rate(a)), more = sorted.length - 3;
    const shown = `${sorted.slice(0, 3).map(named).join('. ')}${more > 0 ? `. And ${more} more. Tap or hover this cell to see every outage` : ''}`;
    return cell(shown, `${more > 0 ? `${sorted.map(named).join('. ')}. ` : ''}${sorted.map(why).join(' ')} Main-beam passes and overlaps never fail the site.`);
  }

  function renderCarriers(runs, r, verdict, rejection) {
    const { site } = S, states = Object.keys(runs), kinds = Object.keys(KIND_NAMES).filter((k) => states.some((s) => tabOf(s) === k));
    // The worst state in a tab for carrier k, by margin.
    const worstIn = (k, tab) => states.filter((s) => tabOf(s) === tab).map((s) => ({ key: s, row: runs[s].carriers[k] }))
      .reduce((w, x) => (w && w.row.marginDb <= x.row.marginDb ? w : x), null);
    $('siteCarrierHead').replaceChildren(row(['Carrier', 'f (MHz)', 'Rs (Msps)', 'MODCOD', 'Level', 'C (dBm)', 'N (dBm)', 'I (dBm)', 'C/(N+I) (dB)', 'Need (dB)', 'Margin (dB)',
      ...kinds.map((k) => (kinds.length > 1 ? KIND_NAMES[k] : 'State')), 'Outage', ''].map((t) => {
        const th = el('th', t);
        if (COL_ROWS[t]) th.dataset.row = COL_ROWS[t];
        return th;
      })));
    $('siteCarrierNote').textContent = states.length > 1
      ? `C, N, I, C/(N+I) and margin show the time state chosen in the tabs above the spectrum: ${statePhrase(S.state)}. Each state column shows the worst radar or pair of radars.` : '';
    $('siteCarriers').replaceChildren(...site.carriers.map((c, k) => {
      const x = r.carriers[k], feed = carrierFeedDbm(c, site), k0 = `carrier.${k}`;
      const modcod = el('select');
      modcod.append(...Object.keys(MODCODS).map((m) => new Option(m, m)));
      Object.assign(modcod, { value: c.modcod });
      modcod.dataset.k = `${k0}.modcod`;
      modcod.setAttribute('aria-label', `${x.id} MODCOD`);
      modcod.addEventListener('change', () => { c.modcod = modcod.value; commit(); });
      const typed = c.feedDbm !== undefined, mode = el('select');
      mode.append(new Option('EIRP dBW', 'eirp'), new Option('Feed dBm', 'feed'));
      mode.value = typed ? 'feed' : 'eirp';
      mode.dataset.k = `${k0}.mode`;
      mode.setAttribute('aria-label', `${x.id} level type`);
      mode.addEventListener('change', () => {
        if (mode.value === 'feed') c.feedDbm = Math.round(feed * 10) / 10; else delete c.feedDbm;
        commit();
      });
      const level = typed ? numInput(c, 'feedDbm', 'carrier.feedDbm', `${k0}.feedDbm`, `${x.id} feed level (dBm)`) : numInput(c, 'eirpDbw', 'carrier.eirpDbw', `${k0}.eirpDbw`, `${x.id} EIRP (dBW)`);
      level.title = carrierFeedFormula(c, feed);
      // One EIRP note in the Level column, under the first carrier set by EIRP, so the table stays short.
      const levelCell = wrap(level, mode);
      if (!typed && site.carriers.findIndex((y) => y.feedDbm === undefined) === k) {
        const note = el('p', undefined, 'note');
        suite.text(note, EIRP_NOTE, false);
        levelCell.append(note);
      }
      const remove = el('button', 'Remove');
      remove.setAttribute('aria-label', `Remove ${x.id}`);
      remove.disabled = site.carriers.length <= 1;
      remove.addEventListener('click', () => { site.carriers.splice(k, 1); commit(); });
      const nPlusI = sumDbm(x.nDbm, x.iDbm), terms = x.iBreakdown.slice(0, 3).map((t) => `${nice(t.label)}: ${fmt(t.blockDbm)} dBm × ${fmt(t.overlap * 100, 0)}% overlap ÷ (1 + roll-off ${c.rolloff}) = ${fmt(t.dBm)} dBm`);
      const where = x.noSignal ? ' This carrier has no signal at the IF, because the carrier sits on the LO or the feed level of the carrier is not finite.' : x.outOfBand ? ' The carrier is outside the 3400 to 4200 MHz receive band.' : '';
      return row([
        cell(x.id, `Carrier ${x.id}.${where}`),
        wrap(numInput(c, 'fMHz', 'carrier.fMHz', `${k0}.fMHz`, `${x.id} frequency (MHz)`)), wrap(numInput(c, 'rsMsps', 'carrier.rsMsps', `${k0}.rsMsps`, `${x.id} symbol rate (Msps)`)), wrap(modcod), levelCell,
        cell(fmt(x.cDbm), `C = ${fmt(x.cDbm)} dBm at the IF. ${carrierFeedFormula(c, feed)} The chain then adds ${fmt(x.cDbm - feed)} dB.${where}`),
        cell(fmt(x.nDbm), `N = k × Tsys × Rs, carried to the IF = ${fmt(x.nDbm)} dBm. Tsys is ${fmt(r.tsysK)} K at the feed and Rs is ${fmt(c.rsMsps, 2)} Msps.`),
        cell(Number.isFinite(x.iDbm) ? fmt(x.iDbm) : 'None', terms.length ? `I = ${fmt(x.iDbm)} dBm, the sum of ${terms.join(', ')}${x.iBreakdown.length > 3 ? `, and ${x.iBreakdown.length - 3} more` : ''}. Each term counts only the part of the block that overlaps the carrier, in the symbol-rate bandwidth.` : 'I: nothing overlaps this carrier.'),
        cell(fmt(x.esN0Db), `C/(N+I) = C − (N + I) = ${fmt(x.cDbm)} − ${fmt(nPlusI)} = ${fmt(x.esN0Db)} dB, read as Es/(N+I) in the symbol-rate bandwidth.`),
        cell(fmt(x.needDb, 2), `Need = the Es/N0 a ${c.modcod} carrier needs for quasi-error-free DVB-S2 (ETSI EN 302 307-1): ${fmt(x.needDb, 2)} dB.`),
        cell(fmt(x.marginDb, 2), `Margin = C/(N+I) − need = ${fmt(x.esN0Db, 2)} − ${fmt(x.needDb, 2)} = ${fmt(x.marginDb, 2)} dB.`),
        ...kinds.map((tab) => {
          const { key, row: w } = worstIn(k, tab);
          return cell(RECEIVER_NAMES[w.state], `Worst ${statePhrase(key)}: margin ${fmt(w.marginDb, 2)} dB, so ${RECEIVER_NAMES[w.state]}. ${STATE_RULE}`);
        }),
        outageCell(verdict.carriers[k].events),
        wrap(remove),
      ]);
    }));
    $('siteAddCarrier').disabled = site.carriers.length >= MAX_CARRIERS;
    const failing = verdict.carriers.filter((c) => !c.pass).map((c) => c.id);
    const judged = states.length < 2 ? '' : kinds.includes('pair') ? ' between pulses and during each radar’s side-lobe pulses' : ' between pulses and during side-lobe pulses';
    // A filter can't help when every failing carrier is held down only by out-of-band emission.
    const oobeOnly = failing.every((id) => rejection.get(id).length && rejection.get(id).every((x) => x.reason === 'oobe'));
    const tail = oobeOnly ? 'No filter at the site can remove out-of-band emission. The Rejection needed section below says so for each carrier.'
      : 'The Rejection needed section below shows what a filter could recover.';
    $('siteVerdict').textContent = verdict.pass
      ? `The site passes. Every carrier is Locked${judged}.`
      : `The site fails. ${failing.join(', ')} ${failing.length > 1 ? 'are' : 'is'} not Locked${judged}. ${tail}`;
    $('siteVerdict').className = verdict.pass ? 'verdict pass' : 'verdict fail';
  }

  function renderInterferers(r) {
    const { site } = S;
    $('siteInterferers').replaceChildren(...site.interferers.map((i, k) => {
      const card = el('div', undefined, 'card'), head = el('div', undefined, 'cardHead'), k0 = `int.${i.id}`;
      card.dataset.iid = i.id;
      card.dataset.row = 'siteCard';
      const remove = el('button', 'Remove');
      remove.addEventListener('click', () => { site.interferers.splice(k, 1); commit(); });
      remove.setAttribute('aria-label', `Remove ${names.get(i.id)}`);
      head.append(el('h3', names.get(i.id)), remove);
      const grid = el('div', undefined, 'siteFields');
      grid.append(...[...COMMON, ...BY_TYPE[i.type]].flatMap(([key, label]) => {
        const f = field(label, numInput(i, key, `interferer.${key}`, `${k0}.${key}`));
        f.dataset.row = `field:${key}`;
        if (!FIELD_NOTES[key]) return [f];
        // One cell holds the field and the note, so the note sits under the field in the same column.
        const note = el('p', undefined, 'note'), box = el('div');
        suite.text(note, FIELD_NOTES[key], false);
        box.append(f, note);
        return [box];
      }));
      const typed = el('input');
      Object.assign(typed, { type: 'checkbox', checked: i.feedDbm !== undefined });
      typed.dataset.k = `${k0}.typed`;
      const radar = i.type === 'radar', peak = radar ? interfererFeed(i, site, 'mainPulse') : interfererFeed(i, site, 'clear');
      typed.addEventListener('change', () => {
        // A typed radar level is the main-beam peak, and a 5G level the average (see interfererFeed).
        if (typed.checked) i.feedDbm = Math.round((i.type === 'radar' ? peak.peakDbm : peak.avgDbm) * 10) / 10; else delete i.feedDbm;
        commit();
      });
      const tl = el('label');
      tl.append(typed, 'Type the feed level instead');
      if (radar) {
        const pat = el('select');
        pat.append(new Option('Fan beam (airport radar)', 'fan'), new Option('Pencil beam (dish radar)', 'pencil'));
        pat.value = i.elPattern ?? 'fan';
        pat.dataset.k = `${k0}.elPattern`;
        pat.addEventListener('change', () => { i.elPattern = pat.value; commit(); });
        grid.append(field('Elevation pattern', pat));
      }
      grid.append(tl);
      if (i.feedDbm !== undefined) grid.append(field('Feed level (dBm)', numInput(i, 'feedDbm', 'interferer.feedDbm', `${k0}.feedDbm`)));

      const g = peak, d = Math.max(i.distanceM, 1), dh = i.heightM - site.dish.heightM;
      const arrivalEl = (Math.atan2(dh, d) * 180) / Math.PI;
      // A two-pulse radar gets a feed level and a dish gain per pulse, since the dish gain changes with frequency.
      const pulses = radar && channelsOf(i).length > 1
        ? channelsOf(i).map((c) => ({ c, f: interfererFeed(c, site, 'mainPulse'), tag: `, ${c.pulseUs} µs pulse at ${fmt(c.fMHz, 0)} MHz` }))
        : [{ c: i, f: g, tag: '' }];
      const levelOf = (f) => (radar ? f.peakDbm : f.avgDbm);
      const feedWhy = ({ f }) => (i.feedDbm !== undefined ? `Feed level typed in: ${fmt(levelOf(f))} dBm${pulses.length > 1 ? ', used for every pulse' : ''}.`
        : `Feed = EIRP ${fmt(i.peakEirpDbm)} dBm${radar ? ` + radar elevation pattern ${paren(f.pattern.mainDb)} dB` : ` + toward the site ${fmt(i.towardSiteDb ?? 0)} dB`} − path ${fmt(f.pathDb)} dB + dish gain ${fmt(f.dishGainDbi)} dBi = ${fmt(levelOf(f))} dBm. The path is free-space loss over ${fmt(Math.hypot(d, dh), 0)} m plus ${fmt(i.extraLossDb ?? 0)} dB extra loss and ${fmt(i.polLossDb ?? 3)} dB polarization loss.`);
      // A two-pulse radar shows its first channel that sends in this state.
      const ids = radar ? channelsOf(i).map((c) => c.id) : [i.id], mine = (b) => ids.includes(b.id);
      const fb = r.nodes.feed.blocks.find(mine), out = r.nodes.lnaOut.blocks.find(mine);
      const pre = fb ? blockLossDb(preFilterOf(site.preFilter, site.preFilterEdit[site.preFilter]).lossAtDb, fb) : 0;
      const roll = lnaOutOfBandDb(i.fMHz * 1e6, { slopeDbPerGHz: site.lna.oobSlopeDbPerGHz });
      const outWhy = fb && out
        ? `LNA output = ${fmt(fb.avgDbm)} dBm after the feed waveguide − pre-filter ${fmt(pre)} dB − LNA out-of-band roll-off ${fmt(roll)} dB + LNA gain ${fmt(site.lna.gainDb)} dB, with ${fmt(fb.avgDbm - pre - roll + site.lna.gainDb - out.avgDbm, 2)} dB of compression = ${fmt(out.avgDbm)} dBm ${statePhrase(S.state)}.`
        : radar ? `This radar sends nothing ${statePhrase(S.state)}. Choose a state with this radar in the tabs above the spectrum.` : 'This source has no finite level at the feed.';
      const dl = el('dl'), o = oobeBlock(i, site);
      const add = (name, value, why) => {
        const dd = el('dd', value, 'f');
        Object.assign(dd, { title: why, tabIndex: 0 });
        dl.append(el('dt', name), dd);
      };
      for (const p of pulses) add(`${radar ? 'Feed, main-beam peak' : 'Feed, average'}${p.tag}`, `${fmt(levelOf(p.f))} dBm`, feedWhy(p));
      add('Off-axis angle', `${fmt(g.offAxisDeg)}°`, `Angle between the dish pointing (azimuth ${fmt(site.dish.azDeg)}°, elevation ${fmt(site.dish.elDeg)}°) and the arrival direction (bearing ${fmt(i.bearingDeg)}°, elevation ${fmt(arrivalEl, 2)}°) = ${fmt(g.offAxisDeg)}°.`);
      if (radar) {
        const p = g.pattern, fan = i.elPattern !== 'pencil';
        add('Radar elevation pattern', `${fmt(p.mainDb)} dB`, `The dish sits ${fmt(Math.abs(p.elDeg), 2)}° ${p.elDeg < 0 ? 'below' : 'above'} the radar's ${fmt(i.tiltDeg ?? 0)}° tilt. `
          + (fan ? `Fan beam, read from the Kratos ASR-11 low-beam elevation chart: ${fmt(p.mainDb)} dB in the main beam, and side lobe ${fmt(i.sidelobeDb)} dB + ${paren(p.mainDb)} dB = ${fmt(p.sideDb)} dB.`
            : `Pencil beam: −12 × (${fmt(p.elDeg, 2)} ÷ ${fmt(i.beamwidthDeg, 3)})² dB, held at or above the NOAA WSR-88D one-way side-lobe envelope (−35 dB to 2°, −48 dB at 6°, −55 dB at 20°) = ${fmt(p.mainDb)} dB in the main beam. The side lobe stays at ${fmt(p.sideDb)} dB.`));
      }
      for (const { c, f, tag } of pulses) add(`Dish gain${tag}`, `${fmt(f.dishGainDbi)} dBi`, `Dish gain at ${fmt(f.offAxisDeg)}° off axis for a ${fmt(site.dish.diameterM)} m dish at ${fmt(c.fMHz, 0)} MHz = ${fmt(f.dishGainDbi)} dBi.`);
      add('LNA roll-off', `${fmt(roll)} dB`, `Assumption: the LNA gain falls ${fmt(site.lna.oobSlopeDbPerGHz)} dB per GHz outside 3400 to 4200 MHz, up to 40 dB. Edit the roll-off on the LNA in the chain.`);
      add('LNA output', out ? `${fmt(out.avgDbm)} dBm` : '—', outWhy);
      if (o) add('Out-of-band emission at the feed', `${fmt(o.avgDbm)} dBm`, `Emission of ${fmt(i.oobeDbmPerMHz)} dBm per MHz over 4000 to 4200 MHz, through the same path and dish gain at 4100 MHz = ${fmt(o.avgDbm)} dBm. No filter at the site removes the emission. `
        + 'Assumption: the −13 dBm per MHz default is a regulatory limit on conducted power at the transmitter, used here as if the limit were EIRP.');
      if (o) dl.lastChild.previousSibling.dataset.row = 'field:oobe';
      card.append(head, grid, dl);
      return card;
    }));
    $('siteNoInterferers').hidden = site.interferers.length > 0;
    $('siteAddInterferer').disabled = site.interferers.length >= MAX_INTERFERERS;
  }

  function renderProducts(r) {
    const node = r.nodes.ifOut, carriers = node.blocks.filter((b) => b.kind === 'carrier');
    const stageOf = (b) => (b.kind === 'spur' || !b.math ? 'Mixer' : b.id.startsWith('lna:') ? 'LNA' : 'Downconverter');
    const P = (x) => paren(x.dBm), F = (x) => mhz(x.fHz), B = (x) => fmt(x.bwHz / 1e6, 2), w = (b) => fmt(b.bwHz / 1e6, 2);
    // Level, frequency and bandwidth formulas, each with the numbers the engine used.
    function formulas(b) {
      const m = b.math;
      if (!m) {
        return [`Level at the IF = ${fmt(b.avgDbm)} dBm. This signal is below the LO, so the signal converts through the image response.`,
          `IF = ${LO_MHZ} − f = ${mhz(b.fHz)} MHz.`, `The image keeps the width of the original signal: ${w(b)} MHz.`];
      }
      const inputs = `Inputs: ${m.inputs.map((x) => `${nice(x.label)} ${fmt(x.dBm)} dBm at ${F(x)} MHz, ${B(x)} MHz wide`).join(', and ')}.`;
      if (m.rule === 'spur') {
        const rf = m.inputs[0];
        return [`Spur = IF level ${fmt(m.ifDbm)} dBm + spur chart ${fmt(m.dbc)} dBc + (${m.n} − 1) × (RF drive ${P(rf)} − (${fmt(m.refRfDbm)})) = ${fmt(b.avgDbm)} dBm. ${inputs}`,
          `f = |${m.m} × ${LO_MHZ} ${m.sign > 0 ? '+' : '−'} ${m.n} × ${F(rf)}| = ${mhz(b.fHz)} MHz.`, `Bandwidth = ${m.n} × ${B(rf)} = ${w(b)} MHz.`];
      }
      const [a, c, d] = m.inputs, ip = paren(m.ipDbm);
      const [level, f, bw] = {
        im3: () => [`2 × ${P(a)} + ${P(c)} − 2 × ${ip}${m.gaussDb ? ' + 3.01 for a noise-like doubled input' : ''}`, `2 × ${F(a)} − ${F(c)}`, `2 × ${B(a)} + ${B(c)}`],
        triple: () => [`${P(a)} + ${P(c)} + ${P(d)} − 2 × ${ip} + 6`, `${F(a)} + ${F(c)} − ${F(d)}`, `${B(a)} + ${B(c)} + ${B(d)}`],
        self: () => [`3 × ${P(a)} − 2 × ${ip} + 3.01 + share ${paren(m.shareDb)}`, m.offset ? `${F(a)} ${m.offset < 0 ? '−' : '+'} 0.75 × ${B(a)}` : F(a), m.offset ? `${B(a)} ÷ 2` : B(a)],
        im2x2: () => [`2 × ${P(a)} − ${ip} − 6${m.gaussDb ? ' + 3.01 for a noise-like input' : ''}`, `2 × ${F(a)}`, `2 × ${B(a)}`],
        im2sum: () => [`${P(a)} + ${P(c)} − ${ip}`, `${F(a)} + ${F(c)}`, `${B(a)} + ${B(c)}`],
        im2diff: () => [`${P(a)} + ${P(c)} − ${ip}`, `|${F(a)} − ${F(c)}|`, `${B(a)} + ${B(c)}`],
      }[m.rule](); // functions, so only the matching rule reads its inputs
      const cap = m.rawDbm > m.satInDbm ? `, capped at the stage's saturation level of ${fmt(m.satInDbm)} dBm` : '';
      const toIf = m.rfHz > LO_MHZ * 1e6 ? `IF = ${mhz(m.rfHz)} − ${LO_MHZ}` : `IF = ${LO_MHZ} − ${mhz(m.rfHz)}, through the image response,`;
      return [`At the ${stageOf(b)} input: ${level} = ${fmt(m.rawDbm)} dBm${cap}. At the IF: ${fmt(b.avgDbm)} dBm after the gain and losses that follow. ${inputs}`,
        `RF = ${f}${f === mhz(m.rfHz) ? '' : ` = ${mhz(m.rfHz)}`} MHz. ${toIf} = ${mhz(b.fHz)} MHz.`, `Bandwidth = ${bw} = ${w(b)} MHz.`];
    }
    // A product exists only while every radar among its inputs is sending.
    const radarIds = new Set(radarChannels(S.site).map((c) => c.id));
    const when = (b) => {
      const ids = [...radarIds].filter((id) => b.math?.inputs.some((x) => x.label === id)).map((id) => names.get(id)); // site order, so a pair always reads the same
      return !ids.length ? 'Always' : ids.length === 1 ? `${ids[0]} pulse` : `${ids.join(' and ')} together`;
    };
    // Only what reaches the modem's 950 to 1750 MHz band can hurt a carrier.
    const rows = productList(node).map((b) => {
      const hits = carriers.filter((c) => overlapFraction(b, c.fHz - c.bwHz / 2, c.fHz + c.bwHz / 2) > 0).map((c) => c.id);
      const sw = el('i');
      sw.style.background = SITE_KINDS[b.kind]?.color;
      const name = cell(nice(b.origin ?? b.label), `${SITE_KINDS[b.kind]?.name}, made in the ${stageOf(b)}.`), [level, f, bw] = formulas(b);
      name.prepend(sw);
      return row([name, cell(stageOf(b)), cell(when(b)), cell(mhz(b.fHz), f), cell(w(b), bw), cell(fmt(b.avgDbm), level), cell(hits.length ? `Lands on ${hits.join(', ')}` : 'None')]);
    });
    if (!rows.length) {
      const td = el('td', 'No products or spurs within 20 dB of the noise floor in the 950 to 1750 MHz IF band.');
      td.colSpan = 7;
      rows.push(row([td]));
    }
    $('siteProducts').replaceChildren(...rows);
  }

  function renderRejection({ verdict, rejection }) {
    const { site } = S, failing = verdict.carriers.filter((c) => !c.pass), items = [];
    if (!failing.length) items.push('Every carrier is Locked, so no extra rejection is needed.');
    for (const c of failing) {
      const f = site.carriers[verdict.carriers.indexOf(c)].fMHz;
      if (!site.interferers.length) items.push(`${c.id} at ${f} MHz: no interferers are placed, so a filter cannot help. Raise the carrier level or lower the noise floor.`);
      for (const x of rejection.get(c.id)) {
        const i = site.interferers.find((y) => y.id === x.interfererId);
        items.push(`${c.id} at ${f} MHz, ${names.get(x.interfererId)} at ${i.fMHz} MHz: ${x.dB !== null
          ? (x.dB === 0 ? 'no added rejection is needed.' : `${fmt(x.dB)} dB more rejection in front of the LNA at ${i.fMHz} MHz restores Locked.`)
          : x.reason === 'oobe' ? OOBE_TEXT : `no filter at ${i.fMHz} MHz alone restores Locked. Something else limits this carrier.`}`);
      }
    }
    $('siteRejection').replaceChildren(...items.map((t) => el('li', t)));
  }

  // Each step's text comes from the step's own setup, so a changed site never blanks the text. Worked out once per step.
  const texts = {};
  function renderLesson() {
    const l = SITE_LESSONS[S.lesson], t = texts[S.lesson] ??= stepText(S.lesson);
    $('siteLessonTitle').replaceChildren(el('span', 'Guided experiment: C-band site ·', 'tcard-kind'), ` ${l.title}`);
    writeParts($('siteLessonText'), [{ label: 'What’s happening', text: t.what }, { label: 'Do', text: t.do }, { label: 'What you’ll see', text: t.after, see: true }], suite.text);
    $('siteLessonChanged').hidden = matchesStep(S.lesson, S.site);
    $('siteLessonPos').textContent = `${S.lesson + 1} of ${SITE_LESSONS.length}`;
    $('siteLessonBack').disabled = S.lesson === 0;
    $('siteLessonNext').disabled = S.lesson === SITE_LESSONS.length - 1;
  }

  function applyLesson(i) {
    Object.assign(S, { lesson: i, site: lessonSite(i), state: 'clear', stage: SITE_LESSONS[i].stage }); // open the stage panel the text names
    suite.open(SITE_LESSONS[i].show); // the rows this step's text may point at
    onLessonChange?.(i);
    commit();
  }

  // The model runs once per site. Tabs, the spectrum view and resizing only redraw from this cache.
  let model = { key: null };
  function modelOf(site) {
    const key = encodeSite(site);
    if (model.key === key) return model;
    const runs = Object.fromEntries(stateNames(site).map((s) => [s, runSite(site, s)])), verdict = siteVerdict(site, runs), memo = new Map();
    const rejection = new Map(verdict.carriers.filter((c) => !c.pass).map((c) => [c.id, rejectionNeeded(site, c.id, { runs, memo })]));
    model = { key, runs, verdict, rejection };
    return model;
  }

  function render() {
    if ($('siteBox').hidden) return;
    const keep = document.activeElement?.dataset?.k, states = stateNames(S.site);
    if (!states.includes(S.state)) S.state = 'clear';
    nameInterferers();
    const m = modelOf(S.site), { runs, verdict } = m, r = runs[S.state];
    renderChain(r);
    renderStage(r);
    renderTabs(states, runs);
    renderSpectrum(r);
    renderCarriers(runs, r, verdict, m.rejection);
    renderInterferers(r);
    renderProducts(r);
    renderRejection(m);
    renderLesson();
    suite.refresh(); // the chain, tabs and tables are new elements, so the arrows are worked out again
    if (keep) document.querySelector(`#siteBox [data-k="${CSS.escape(keep)}"]`)?.focus();
  }

  // Wiring for the parts that are not rebuilt on each render.
  $('siteLegend').append(...Object.values(SITE_KINDS).map((k) => {
    const span = el('span'), i = el('i');
    i.style.background = k.color;
    span.append(i, k.name);
    return span;
  }));
  $('siteNode').append(...Object.entries(VIEWS).map(([k, v]) => new Option(v.name, k)));
  $('siteNode').addEventListener('change', (e) => { S.node = e.target.value; render(); });
  $('siteRadarPick').addEventListener('change', (e) => { S.state = e.target.value; render(); });
  $('sitePreset').append(...Object.entries(PRESET_NAMES).map(([k, n]) => new Option(n, k)), ...Object.entries(CUSTOM_NAMES).map(([t, n]) => new Option(n, `custom:${t}`)));
  $('siteAddInterferer').addEventListener('click', () => {
    const [preset, type] = $('sitePreset').value.split(':'), ids = new Set(S.site.interferers.map((i) => i.id));
    let n = S.site.interferers.length + 1;
    while (ids.has(`${preset}-${n}`)) n++;
    // The same defaults as the address, so an unedited interferer stays short in the address.
    S.site.interferers.push(interfererDefault(preset, n, type));
    commit();
  });
  $('siteAddCarrier').addEventListener('click', () => {
    const last = S.site.carriers.at(-1) ?? DEFAULT_SITE.carriers[0];
    S.site.carriers.push({ ...structuredClone(DEFAULT_SITE.carriers[0]), fMHz: Math.min(4200, last.fMHz + 30) });
    commit();
  });
  $('siteReset').addEventListener('click', () => { S.site = structuredClone(DEFAULT_SITE); commit(); });
  $('siteLessonBack').addEventListener('click', () => applyLesson(S.lesson - 1));
  $('siteLessonNext').addEventListener('click', () => applyLesson(S.lesson + 1));
  for (const id of ['siteLessonRestart', 'siteLessonRestore']) $(id).addEventListener('click', () => applyLesson(S.lesson));
  // Tap any number to read its formula in that section's formula line.
  const showFormula = (t) => {
    const f = t.closest('.f');
    if (!f?.title) return;
    const line = f.closest('section').querySelector('.formula');
    if (line) suite.text(line, f.title, false);
  };
  $('siteBox').addEventListener('click', (e) => showFormula(e.target));
  $('siteBox').addEventListener('keydown', (e) => { if (e.key === 'Enter') showFormula(e.target); });
  let frame = 0; // render returns at once while the site is hidden, and runs at most once a frame while resizing
  addEventListener('resize', () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(render); });

  return {
    enter(lessonIndex = 0) {
      const q = new URLSearchParams(location.search);
      // A shared link keeps its own site. Otherwise a site built here is kept, and a first visit opens the step's site.
      S.site = q.has('site') ? decodeSite(q.get('site')) : S.site ?? lessonSite(lessonIndex);
      S.lesson = lessonIndex;
      S.stage = SITE_LESSONS[lessonIndex].stage; // the stage panel the step's text names
      $('siteBox').hidden = false;
      suite.open(SITE_LESSONS[lessonIndex].show);
      onLessonChange?.(lessonIndex);
      commit();
    },
    leave() {
      clearTimeout(S.timer);
      $('siteBox').hidden = true;
    },
  };
}
