import { gainDbi } from '../../../lib/antenna.js';
import { MODCODS } from '../../../lib/modcods.js';
import { atmosphericLossDb, fsplDb, slantRangeKm } from '../../../lib/path.js';
import { RECEIVER_NAMES } from '../../../lib/receiver.js';
import { PRE_FILTERS, blockLossDb, dbmToMw, lnaOutOfBandDb, mwToDbm, overlapFraction } from './blocks.js';
import { runSite } from './cascade.js';
import { SITE_KINDS, drawSiteSpectrum } from './plots.js';
import { DEFAULT_SITE, PRESETS, carrierFeedDbm, interfererFeed, oobeBlock, stateNames } from './sources.js';
import { MAX_CARRIERS, MAX_INTERFERERS, RANGES, decodeSite, encodeSite } from './url.js';
import { rejectionNeeded, siteVerdict } from './verdict.js';

const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('-', '−') : '—');
const sumDbm = (...dbm) => mwToDbm(dbm.reduce((t, v) => t + dbmToMw(v), 0));

const PRESET_NAMES = { macro5g: '5G macro cell', small5g: '5G small cell', asr9: 'ASR-9 airport radar', asr11: 'ASR-11 airport radar', wsr88d: 'WSR-88D weather radar' };
const STATE_NAMES = { clear: 'Between pulses', sidePulse: 'Side-lobe pulse', mainPulse: 'Main-beam pulse' };
const VIEWS = {
  feed: { name: 'Feed', lo: 2500e6, hi: 4500e6, band: [3400e6, 4200e6] },
  lnaOut: { name: 'LNA output', lo: 2500e6, hi: 4500e6, band: [3400e6, 4200e6] },
  ifOut: { name: 'IF output', lo: 500e6, hi: 2200e6, band: [950e6, 1750e6] },
};
const STAGES = {
  feed: { name: 'Feed', fields: [['dish.diameterM', 'Dish diameter (m)'], ['dish.azDeg', 'Dish azimuth (°)'], ['dish.elDeg', 'Dish elevation (°)'], ['dish.heightM', 'Dish height (m)'], ['dish.antTempK', 'Antenna noise temperature (K)']] },
  lna: { name: 'LNA', fields: [['lna.gainDb', 'Gain (dB)'], ['lna.tempK', 'Noise temperature (K)'], ['lna.p1dbDbm', 'Output P1dB (dBm)'], ['lna.oip3Dbm', 'OIP3 (dBm)'], ['lna.oip2Dbm', 'OIP2 (dBm)'], ['lna.oobSlopeDbPerGHz', 'Out-of-band roll-off (dB per GHz)']] },
  cable: { name: 'Cable', fields: [['cableLossDb', 'Cable loss (dB)']] },
  dc: { name: 'Downconverter', fields: [['dc.convGainDb', 'Conversion gain (dB)'], ['dc.nfDb', 'Noise figure (dB)'], ['dc.p1dbDbm', 'Output P1dB (dBm)'], ['dc.iip3Dbm', 'IIP3 (dBm)']] },
};
const COMMON = [['fMHz', 'Center (MHz)'], ['bwMHz', 'Bandwidth (MHz)'], ['peakEirpDbm', 'Peak EIRP (dBm)'], ['towardSiteDb', 'Gain toward the site (dB)'],
  ['distanceM', 'Distance (m)'], ['bearingDeg', 'Bearing (°)'], ['heightM', 'Height (m)'], ['extraLossDb', 'Extra path loss (dB)'], ['polLossDb', 'Polarization loss (dB)']];
const BY_TYPE = {
  '5g': [['crestDb', 'Crest factor (dB)'], ['oobeDbmPerMHz', 'Out-of-band emission (dBm per MHz)']],
  radar: [['pulseUs', 'Pulse width (µs)'], ['prfHz', 'PRF (Hz)'], ['scanPeriodS', 'Scan period (s)'], ['beamwidthDeg', 'Beamwidth (°)'], ['sidelobeDb', 'Side lobe (dB)']],
};
const OIP3_NOTE = 'Real parts seldom have OIP3 this far from P1dB + 10 dB.';
const OOBE_TEXT = 'A filter at your site can’t fix this. Out-of-band emission from a 5G transmitter lands inside your receive band, so it must be reduced at the source.';
const STATE_RULE = 'Locked needs at least 1 dB of margin. Marginal is 0 to 1 dB. Below the need the FEC fails. Below −3 dB the demodulator loses the carrier.';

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

  function numInput(obj, key, rangeKey, k) {
    const [min, max] = RANGES[rangeKey], input = el('input');
    Object.assign(input, { type: 'number', min, max, step: 'any', value: +(+obj[key]).toFixed(3) });
    input.dataset.k = k;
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
      b.classList.toggle('active', S.stage === id);
      b.setAttribute('aria-pressed', S.stage === id);
      b.append(el('small', small));
      if (stage?.pastP1dB || stage?.peakPastP1dB) b.append(el('span', stage.pastP1dB ? 'past P1dB' : 'peaks past P1dB', 'badge'));
      b.addEventListener('click', () => { S.stage = id; render(); });
      return b;
    };
    const pre = el('label', 'Pre-filter', 'chainItem'), select = el('select');
    select.id = 'sitePreFilter';
    select.append(...Object.entries(PRE_FILTERS).map(([k, f]) => new Option(k === 'none' ? 'None' : f.name, k)));
    select.value = site.preFilter;
    select.addEventListener('change', () => { site.preFilter = select.value; commit(); });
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
    const parts = [el('h3', def.name)];
    const grid = el('div', undefined, 'siteFields');
    grid.append(...def.fields.map(([path, label]) => {
      const keys = path.split('.'), key = keys.pop(), obj = keys.length ? getPath(site, keys.join('.')) : site;
      return field(label, numInput(obj, key, path, `stage.${path}`));
    }));
    if (S.stage === 'dc') {
      const c = el('input');
      Object.assign(c, { type: 'checkbox', checked: site.dc.imageFilter });
      c.addEventListener('change', () => { site.dc.imageFilter = c.checked; commit(); });
      const l = el('label');
      l.append(c, 'Image filter in front of the mixer');
      grid.append(l);
    }
    parts.push(grid);
    const stage = r.stages.find((x) => x.id === S.stage);
    if (stage) {
      parts.push(el('p', `Input drive ${fmt(stage.inDbm)} dBm, which is ${fmt(stage.p1dbInDbm - stage.inDbm)} dB below the input P1dB of ${fmt(stage.p1dbInDbm)} dBm. A weak carrier's gain drops ${fmt(stage.smallGainDropDb, 2)} dB.`, 'note'));
    } else if (S.stage === 'feed') {
      parts.push(el('p', `The system noise temperature at the feed is ${fmt(r.tsysK)} K, from the antenna, the feed, the LNA and every later stage.`, 'note'));
    }
    box.replaceChildren(...parts);
  }

  function renderTabs(names) {
    const radar = S.site.interferers.find((i) => i.type === 'radar');
    $('siteTabsBox').hidden = !radar;
    if (!radar) return;
    // shortcut: fractions use the first radar, because every radar pulses together in this model (see stateNames).
    const duty = radar.pulseUs * 1e-6 * radar.prfHz, main = duty * (radar.beamwidthDeg / 360);
    const share = { clear: 1 - duty, sidePulse: duty - main, mainPulse: main };
    $('siteTabs').replaceChildren(...names.map((s) => {
      const b = el('button', STATE_NAMES[s]);
      const pct = share[s] * 100;
      b.append(el('small', `${pct >= 1 ? pct.toFixed(1) : pct.toPrecision(2)}% of the time`));
      b.classList.toggle('active', s === S.state);
      b.setAttribute('aria-pressed', s === S.state);
      b.addEventListener('click', () => { S.state = s; render(); });
      return b;
    }));
  }

  function renderSpectrum(r) {
    const v = VIEWS[S.node], node = r.nodes[S.node];
    $('siteNode').value = S.node;
    drawSiteSpectrum($('siteSpectrum'), { blocks: node.blocks, loHz: v.lo, hiHz: v.hi, floorDbmPerMHz: node.noiseDbmPerHz + 60, band: v.band });
  }

  function carrierFeedFormula(c, feed) {
    if (c.feedDbm !== undefined) return `Feed level typed in: ${fmt(feed)} dBm.`;
    const { diameterM, elDeg } = S.site.dish, path = fsplDb(slantRangeKm(elDeg), c.fMHz), atm = atmosphericLossDb(c.fMHz, elDeg), g = gainDbi(0, diameterM, c.fMHz * 1e6);
    return `Feed = EIRP ${fmt(c.eirpDbw)} dBW + 30 − free-space loss ${fmt(path)} dB − atmosphere ${fmt(atm, 2)} dB + dish gain ${fmt(g)} dBi = ${fmt(feed)} dBm.`;
  }

  function renderCarriers(runs, r, verdict) {
    const { site } = S, names = Object.keys(runs);
    $('siteCarrierHead').replaceChildren(row(['Carrier', 'f (MHz)', 'Rs (Msps)', 'MODCOD', 'Level', 'C (dBm)', 'N (dBm)', 'I (dBm)', 'C/(N+I) (dB)', 'Need (dB)', 'Margin (dB)',
      ...names.map((s) => (names.length > 1 ? STATE_NAMES[s] : 'State')), 'Outage', ''].map((t) => el('th', t))));
    $('siteCarrierNote').textContent = names.length > 1 ? `C, N, I, C/(N+I) and margin are for the ${STATE_NAMES[S.state].toLowerCase()} state, chosen in the tabs above the spectrum.` : '';
    $('siteCarriers').replaceChildren(...site.carriers.map((c, k) => {
      const x = r.carriers[k], feed = carrierFeedDbm(c, site), k0 = `carrier.${k}`;
      const modcod = el('select');
      modcod.append(...Object.keys(MODCODS).map((m) => new Option(m, m)));
      Object.assign(modcod, { value: c.modcod });
      modcod.dataset.k = `${k0}.modcod`;
      modcod.addEventListener('change', () => { c.modcod = modcod.value; commit(); });
      const typed = c.feedDbm !== undefined, mode = el('select');
      mode.append(new Option('EIRP dBW', 'eirp'), new Option('Feed dBm', 'feed'));
      mode.value = typed ? 'feed' : 'eirp';
      mode.dataset.k = `${k0}.mode`;
      mode.addEventListener('change', () => {
        if (mode.value === 'feed') c.feedDbm = Math.round(feed * 10) / 10; else delete c.feedDbm;
        commit();
      });
      const level = typed ? numInput(c, 'feedDbm', 'carrier.feedDbm', `${k0}.feedDbm`) : numInput(c, 'eirpDbw', 'carrier.eirpDbw', `${k0}.eirpDbw`);
      level.title = carrierFeedFormula(c, feed);
      const remove = el('button', 'Remove');
      remove.disabled = site.carriers.length <= 1;
      remove.addEventListener('click', () => { site.carriers.splice(k, 1); commit(); });
      const nPlusI = sumDbm(x.nDbm, x.iDbm), terms = x.iBreakdown.slice(0, 3).map((t) => `${t.label} ${fmt(t.dBm)} dBm`);
      const where = x.noSignal ? ' This carrier has no signal at the IF, because it sits on the LO or its feed level is not finite.' : x.outOfBand ? ' The carrier is outside the 3400 to 4200 MHz receive band.' : '';
      return row([
        cell(x.id, `Carrier ${x.id}.${where}`),
        wrap(numInput(c, 'fMHz', 'carrier.fMHz', `${k0}.fMHz`)), wrap(numInput(c, 'rsMsps', 'carrier.rsMsps', `${k0}.rsMsps`)), wrap(modcod), wrap(level, mode),
        cell(fmt(x.cDbm), `C = ${fmt(x.cDbm)} dBm at the IF. ${carrierFeedFormula(c, feed)} The chain then adds ${fmt(x.cDbm - feed)} dB.${where}`),
        cell(fmt(x.nDbm), `N = k × Tsys × Rs, carried to the IF = ${fmt(x.nDbm)} dBm. Tsys is ${fmt(r.tsysK)} K at the feed and Rs is ${fmt(c.rsMsps, 2)} Msps.`),
        cell(fmt(x.iDbm), terms.length ? `I = ${fmt(x.iDbm)} dBm, the sum of ${terms.join(', ')}${x.iBreakdown.length > 3 ? ` and ${x.iBreakdown.length - 3} more` : ''}. Each term counts only the part of the block that overlaps the carrier.` : 'I: nothing overlaps this carrier.'),
        cell(fmt(x.esN0Db), `C/(N+I) = C − (N + I) = ${fmt(x.cDbm)} − ${fmt(nPlusI)} = ${fmt(x.esN0Db)} dB, read as Es/(N+I) in the symbol-rate bandwidth.`),
        cell(fmt(x.needDb, 2), `Need = the Es/N0 a ${c.modcod} carrier needs for quasi-error-free DVB-S2 (ETSI EN 302 307-1): ${fmt(x.needDb, 2)} dB.`),
        cell(fmt(x.marginDb), `Margin = C/(N+I) − need = ${fmt(x.esN0Db)} − ${fmt(x.needDb, 2)} = ${fmt(x.marginDb)} dB.`),
        ...names.map((s) => {
          const st = runs[s].carriers[k];
          return cell(RECEIVER_NAMES[st.state], `${STATE_NAMES[s]}: margin ${fmt(st.marginDb)} dB, so ${RECEIVER_NAMES[st.state]}. ${STATE_RULE}`);
        }),
        cell(verdict.carriers[k].outage?.text ?? 'None', verdict.carriers[k].outage ? `The main beam passes for about ${fmt(verdict.carriers[k].outage.dwellMs, 0)} ms = beamwidth ÷ 360 × scan period. The main-beam pass never fails the site.` : undefined),
        wrap(remove),
      ]);
    }));
    $('siteAddCarrier').disabled = site.carriers.length >= MAX_CARRIERS;
    const failing = verdict.carriers.filter((c) => !c.pass).map((c) => c.id);
    const judged = names.length > 1 ? ' between pulses and during side-lobe pulses' : '';
    $('siteVerdict').textContent = verdict.pass
      ? `The site passes. Every carrier is Locked${judged}.`
      : `The site fails. ${failing.join(', ')} ${failing.length > 1 ? 'are' : 'is'} not Locked${judged}. The Rejection needed section below shows what a filter could recover.`;
    $('siteVerdict').className = verdict.pass ? 'verdict pass' : 'verdict fail';
  }

  function renderInterferers(r) {
    const { site } = S;
    $('siteInterferers').replaceChildren(...site.interferers.map((i, k) => {
      const card = el('div', undefined, 'card'), head = el('div', undefined, 'cardHead'), k0 = `int.${i.id}`;
      card.dataset.iid = i.id;
      const remove = el('button', 'Remove');
      remove.addEventListener('click', () => { site.interferers.splice(k, 1); commit(); });
      head.append(el('h3', `${i.id}, ${PRESET_NAMES[i.preset]}`), remove);
      const grid = el('div', undefined, 'siteFields');
      grid.append(...[...COMMON, ...BY_TYPE[i.type]].map(([key, label]) => field(label, numInput(i, key, `interferer.${key}`, `${k0}.${key}`))));
      const typed = el('input');
      Object.assign(typed, { type: 'checkbox', checked: i.feedDbm !== undefined });
      typed.dataset.k = `${k0}.typed`;
      const peak = i.type === 'radar' ? interfererFeed(i, site, 'mainPulse') : interfererFeed(i, site, 'clear');
      typed.addEventListener('change', () => {
        // A typed radar level is the main-beam peak, and a 5G level the average (see interfererFeed).
        if (typed.checked) i.feedDbm = Math.round((i.type === 'radar' ? peak.peakDbm : peak.avgDbm) * 10) / 10; else delete i.feedDbm;
        commit();
      });
      const tl = el('label');
      tl.append(typed, 'Type the feed level instead');
      grid.append(tl);
      if (i.feedDbm !== undefined) grid.append(field('Feed level (dBm)', numInput(i, 'feedDbm', 'interferer.feedDbm', `${k0}.feedDbm`)));

      const g = peak, level = i.type === 'radar' ? g.peakDbm : g.avgDbm, d = Math.max(i.distanceM, 1), dh = i.heightM - site.dish.heightM;
      const arrivalEl = (Math.atan2(dh, d) * 180) / Math.PI;
      const feedWhy = i.feedDbm !== undefined ? `Feed level typed in: ${fmt(level)} dBm.`
        : `Feed = EIRP ${fmt(i.peakEirpDbm)} dBm + toward the site ${fmt(i.towardSiteDb ?? 0)} dB − path ${fmt(g.pathDb)} dB + dish gain ${fmt(g.dishGainDbi)} dBi = ${fmt(level)} dBm. The path is free-space loss over ${fmt(Math.hypot(d, dh), 0)} m plus ${fmt(i.extraLossDb ?? 0)} dB extra loss and ${fmt(i.polLossDb ?? 3)} dB polarization loss.`;
      const fb = r.nodes.feed.blocks.find((b) => b.id === i.id), out = r.nodes.lnaOut.blocks.find((b) => b.id === i.id);
      const pre = fb ? blockLossDb((PRE_FILTERS[site.preFilter] ?? PRE_FILTERS.none).lossAtDb, fb) : 0;
      const roll = lnaOutOfBandDb(i.fMHz * 1e6, { slopeDbPerGHz: site.lna.oobSlopeDbPerGHz });
      const outWhy = fb && out
        ? `LNA output = ${fmt(fb.avgDbm)} dBm after the feed waveguide − pre-filter ${fmt(pre)} dB − LNA out-of-band roll-off ${fmt(roll)} dB + LNA gain ${fmt(site.lna.gainDb)} dB, with ${fmt(fb.avgDbm - pre - roll + site.lna.gainDb - out.avgDbm, 2)} dB of compression = ${fmt(out.avgDbm)} dBm in the ${STATE_NAMES[S.state].toLowerCase()} state.`
        : 'The radar sends nothing between pulses. Choose a pulse state in the tabs above the spectrum.';
      const dl = el('dl'), o = oobeBlock(i, site);
      const add = (name, value, why) => {
        const dd = el('dd', value, 'f');
        Object.assign(dd, { title: why, tabIndex: 0 });
        dl.append(el('dt', name), dd);
      };
      add(i.type === 'radar' ? 'Feed, main-beam peak' : 'Feed, average', `${fmt(level)} dBm`, feedWhy);
      add('Off-axis angle', `${fmt(g.offAxisDeg)}°`, `Angle between the dish pointing (azimuth ${fmt(site.dish.azDeg)}°, elevation ${fmt(site.dish.elDeg)}°) and the arrival direction (bearing ${fmt(i.bearingDeg)}°, elevation ${fmt(arrivalEl, 2)}°) = ${fmt(g.offAxisDeg)}°.`);
      add('Dish gain', `${fmt(g.dishGainDbi)} dBi`, `Dish gain at ${fmt(g.offAxisDeg)}° off axis for a ${fmt(site.dish.diameterM)} m dish at ${fmt(i.fMHz, 0)} MHz = ${fmt(g.dishGainDbi)} dBi.`);
      add('LNA roll-off', `${fmt(roll)} dB`, `assumption: the LNA gain falls ${fmt(site.lna.oobSlopeDbPerGHz)} dB per GHz outside 3400 to 4200 MHz, up to 40 dB. Edit it on the LNA in the chain.`);
      add('LNA output', out ? `${fmt(out.avgDbm)} dBm` : '—', outWhy);
      if (o) add('Out-of-band emission at the feed', `${fmt(o.avgDbm)} dBm`, `Emission of ${fmt(i.oobeDbmPerMHz)} dBm per MHz over 4000 to 4200 MHz, through the same path and dish gain at 4100 MHz = ${fmt(o.avgDbm)} dBm. No filter at the site removes it.`);
      card.append(head, grid, dl);
      return card;
    }));
    $('siteNoInterferers').hidden = site.interferers.length > 0;
    $('siteAddInterferer').disabled = site.interferers.length >= MAX_INTERFERERS;
  }

  function renderProducts(r) {
    const node = r.nodes.ifOut, carriers = node.blocks.filter((b) => b.kind === 'carrier');
    const stageOf = (b) => (b.kind === 'spur' || b.kind === 'image' ? 'Mixer' : b.id.startsWith('lna:') ? 'LNA' : 'Downconverter');
    const iip3 = (b) => (b.id.startsWith('lna:') ? S.site.lna.oip3Dbm - S.site.lna.gainDb : S.site.dc.iip3Dbm);
    const why = (b) => ({
      im3: b.id.split(':').length > 4 ? `P1 + P2 + P3 − 2 × IIP3 + 6 dB at the ${stageOf(b)} input, IIP3 ${fmt(iip3(b))} dBm` : `2 × P1 + P2 − 2 × IIP3 at the ${stageOf(b)} input, IIP3 ${fmt(iip3(b))} dBm`,
      im2: `P1 + P2 − IIP2 at the ${stageOf(b)} input`,
      self: `3 × P − 2 × IIP3 + 3 dB, spread over three times the block's width, IIP3 ${fmt(iip3(b))} dBm`,
      spur: 'the IF level + the spur chart dBc + (n − 1) × (RF drive + 10 dBm)',
      image: 'a signal below the LO converted through the image response',
    }[b.kind]);
    // Only what reaches the modem's 950 to 1750 MHz band can hurt a carrier.
    const list = node.blocks.filter((b) => !['carrier', 'interferer', 'oobe'].includes(b.kind) && overlapFraction(b, 950e6, 1750e6) > 0)
      .filter((b) => b.avgDbm >= node.noiseDbmPerHz + 10 * Math.log10(b.bwHz) - 20)
      .sort((a, b) => b.avgDbm - a.avgDbm).slice(0, 40);
    const rows = list.map((b) => {
      const hits = carriers.filter((c) => overlapFraction(b, c.fHz - c.bwHz / 2, c.fHz + c.bwHz / 2) > 0).map((c) => c.id);
      const sw = el('i');
      sw.style.background = SITE_KINDS[b.kind]?.color;
      const name = cell(b.origin ?? b.label, `${SITE_KINDS[b.kind]?.name}, made in the ${stageOf(b)}.`);
      name.prepend(sw);
      return row([name, cell(stageOf(b)), cell(fmt(b.fHz / 1e6)), cell(fmt(b.bwHz / 1e6, 2)),
        cell(fmt(b.avgDbm), `Level at the IF = ${fmt(b.avgDbm)} dBm, from ${why(b)}.`), cell(hits.length ? `Lands on ${hits.join(', ')}` : 'None')]);
    });
    if (!rows.length) {
      const td = el('td', 'No products or spurs within 20 dB of the noise floor in the 950 to 1750 MHz IF band.');
      td.colSpan = 6;
      rows.push(row([td]));
    }
    $('siteProducts').replaceChildren(...rows);
  }

  function renderRejection(verdict) {
    const { site } = S, failing = verdict.carriers.filter((c) => !c.pass), items = [];
    if (!failing.length) items.push('Every carrier is Locked, so no extra rejection is needed.');
    for (const c of failing) {
      const f = site.carriers[verdict.carriers.indexOf(c)].fMHz;
      if (!site.interferers.length) items.push(`${c.id} at ${f} MHz: no interferers are placed, so a filter cannot help. Raise the carrier level or lower the noise floor.`);
      for (const x of rejectionNeeded(site, c.id)) {
        const i = site.interferers.find((y) => y.id === x.interfererId);
        items.push(`${c.id} at ${f} MHz, ${x.interfererId} at ${i.fMHz} MHz: ${x.dB !== null
          ? (x.dB === 0 ? 'no added rejection is needed.' : `${fmt(x.dB)} dB more rejection in front of the LNA at ${i.fMHz} MHz restores Locked.`)
          : x.reason === 'oobe' ? OOBE_TEXT : `no filter at ${i.fMHz} MHz alone restores Locked. Something else limits this carrier.`}`);
      }
    }
    $('siteRejection').replaceChildren(...items.map((t) => el('li', t)));
  }

  function render() {
    if ($('siteBox').hidden) return;
    const keep = document.activeElement?.dataset?.k, names = stateNames(S.site);
    if (!names.includes(S.state)) S.state = 'clear';
    const runs = Object.fromEntries(names.map((s) => [s, runSite(S.site, s)])), r = runs[S.state], verdict = siteVerdict(S.site);
    renderChain(r);
    renderStage(r);
    renderTabs(names);
    renderSpectrum(r);
    renderCarriers(runs, r, verdict);
    renderInterferers(r);
    renderProducts(r);
    renderRejection(verdict);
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
  $('sitePreset').append(...Object.entries(PRESET_NAMES).map(([k, n]) => new Option(n, k)));
  $('siteAddInterferer').addEventListener('click', () => {
    const preset = $('sitePreset').value, ids = new Set(S.site.interferers.map((i) => i.id));
    let n = S.site.interferers.length + 1;
    while (ids.has(`${preset}-${n}`)) n++;
    // Same defaults as url.js, so an unedited interferer stays short in the address.
    S.site.interferers.push({ id: `${preset}-${n}`, preset, ...PRESETS[preset], distanceM: 2000, bearingDeg: 90, heightM: 30, extraLossDb: 0, polLossDb: 3 });
    commit();
  });
  $('siteAddCarrier').addEventListener('click', () => {
    const last = S.site.carriers.at(-1) ?? DEFAULT_SITE.carriers[0];
    S.site.carriers.push({ ...structuredClone(DEFAULT_SITE.carriers[0]), fMHz: Math.min(4200, last.fMHz + 30) });
    commit();
  });
  $('siteReset').addEventListener('click', () => { S.site = structuredClone(DEFAULT_SITE); commit(); });
  // Tap any number to read its formula in that section's formula line.
  const showFormula = (t) => {
    const f = t.closest('.f');
    if (!f?.title) return;
    const line = f.closest('section').querySelector('.formula');
    if (line) suite.text(line, f.title);
  };
  $('siteBox').addEventListener('click', (e) => showFormula(e.target));
  $('siteBox').addEventListener('keydown', (e) => { if (e.key === 'Enter') showFormula(e.target); });
  addEventListener('resize', () => { if (!$('siteBox').hidden) renderSpectrum(runSite(S.site, S.state)); });

  return {
    enter(lessonIndex = 0) {
      const q = new URLSearchParams(location.search);
      S.site = q.has('site') || !S.site ? decodeSite(q.get('site')) : S.site;
      S.lesson = lessonIndex;
      $('siteBox').hidden = false;
      onLessonChange?.(lessonIndex);
      commit();
    },
    leave() {
      clearTimeout(S.timer);
      $('siteBox').hidden = true;
    },
  };
}
