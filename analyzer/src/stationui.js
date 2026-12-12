import { mulberry32 } from './engine.js';
import { DEFAULTS, FREQ_MIN_HZ, FREQ_MAX_HZ, DC_BLOCK_LOSS_DB, POINTS, displayDbm } from './settings.js';
import { freqOf } from './markers.js';
import { writeParts } from '../../lib/card.js';
import { addReading, CHAIN, TEST_POINTS, PICKS, CASES, HOWTO, expectedLevels, makeCase, connect, checkAnswer, freshSweep, pointLabel, meterVolts, readingProblem, hpaOutputDbm, checkHpa, levelPlotPoints, isInputPort, INPUT_NOTE } from './station.js';

const NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);
const svg = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.append(e);
  return e;
};
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const item = (id) => CHAIN.find((it) => it.id === id);
const ghz = (hz) => `${Number((hz / 1e9).toFixed(3))} GHz`;
const hzOf = (p) => { const f = item(p.itemId).freq; return p.where === 'in' ? f.inHz : f.outHz; };
const pointName = pointLabel;
const num = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1).replace('-', '−')}`; // a sign on every level, so +6.0 never reads like a loss
const WHY = {
  power: "That is more than the analyzer's input can take (+30 dBm, 1 W). The coupler's sample port is 40 dB lower, so measure there.",
  dc: 'This line carries 15 V DC up to the LNA. A DC block in the line keeps it out of the analyzer.',
};

// Two rows: Tx left to right in 187 px slots, Rx right to left, the loop translator at the right end.
// The Rx row has two narrow test tees inline, so it packs them close to their neighbours to keep the same width.
const STEP = 187, BOX_W = 160, TEE_W = 108, BOX_H = 54, ROW_Y = [14, 102];
const rowOf = (i) => (i < 8 ? 0 : 1);
const XS = [];
for (let i = 0, right = 12 + 7 * STEP + BOX_W; i < CHAIN.length; i++) {
  const w = CHAIN[i].kind === 'tee' ? TEE_W : BOX_W, tight = CHAIN[i].kind === 'tee' || CHAIN[i + 1]?.kind === 'tee';
  if (i < 8) XS.push({ x: 12 + i * STEP, w });
  else { XS.push({ x: right - w, w }); right -= w + (tight ? 6 : STEP - BOX_W); }
}
// Coupled ports leave the coupler off its main line: the HPA sample port above it, the LNA inject port below.
const dyRight = (id) => ({ cpl: -12, lci: 12 }[id] ?? 0);

export function mountStation({ state, panel, setInputSource, onAction, suite }) {
  const st = { caseIdx: 0, caseObj: null, point: null, note: '', dcBlock: false, meter: false, meterMsg: '', visited: false, mark: false, picks: new Set(), typed: new Map() };
  const specs = $('stSpec'), status = $('stStatus');
  const ring = new Map(), partEls = new Map();
  const tmpl = () => CASES[st.caseIdx];
  const pickable = (id) => PICKS.some((p) => p.id === id);
  // In Mark fault mode a part marks the part, and a part's input point marks that part's input connector.
  const pickOf = (pointId) => { const [itemId, where] = pointId.split(':'); return where === 'in' ? `${itemId}:connector` : null; };
  function toggleMark(id) {
    if (!id || !pickable(id)) { st.meterMsg = 'Only amplifiers, converters and cables can be faulty here. Couplers, test tees and the modem are never the fault.'; return renderStatus(); }
    st.meterMsg = '';
    if (!st.picks.delete(id)) st.picks.add(id);
    renderStatus();
  }

  function specText(it) {
    const f = it.freq;
    let t = `${cap(it.name)}: ${it.specs}. ${f.inHz === f.outHz ? `Carries ${ghz(f.inHz)}` : `${ghz(f.inHz)} in, ${ghz(f.outHz)} out`}.`;
    if (it.id === 'lna') t += st.caseObj.lnaType === 'dcOverCoax' ? ' Powered over the LNA’s output cable (DC on the Rx line).' : ' Separate DC supply.';
    return t;
  }

  function draw() {
    const root = svg('svg', { viewBox: '0 0 1500 170', role: 'group', 'aria-label': 'Loopback station: Tx path above, Rx path below' });
    root.id = 'stSvg';
    const at = (i) => ({ ...XS[i], y: ROW_Y[rowOf(i)], cy: ROW_Y[rowOf(i)] + BOX_H / 2 });
    const txt = (x, y, t, cls, g, anchor = 'middle') => { svg('text', { x, y, 'text-anchor': anchor, ...(cls && { class: cls }) }, g).textContent = t; };
    const ln = (d, g, cls = 'ln') => svg('path', { d, class: cls }, g);
    CHAIN.forEach((it, i) => {
      const { x, y, cy, w } = at(i);
      if (i > 0 && i !== 8) {
        const a = at(i - 1), prev = CHAIN[i - 1].id;
        const [x1, y1, x2, y2] = rowOf(i) ? [a.x, a.cy, x + w, cy + dyRight(it.id)] : [a.x + a.w, a.cy + dyRight(prev), x, cy];
        ln(`M${x1} ${y1}H${(x1 + x2) / 2}V${y2}H${x2}`, root, 'wire');
      }
      if (i === 8) svg('line', { x1: x + BOX_W / 2, x2: x + BOX_W / 2, y1: ROW_Y[0] + BOX_H, y2: y, class: 'wire' }, root);
      const g = svg('g', { class: `part ${it.kind}` }, root);
      const drawn = it.kind === 'coupler' || it.kind === 'tee';
      svg('rect', { x, y, width: w, height: BOX_H, rx: 6, ...(drawn && { class: 'hit' }) }, g);
      if (it.id === 'cpl') {
        ln(`M${x} ${cy}H${x + 110}V78M${x + 102} 78h16M${x + 105} 81h10M${x + 108} 84h4`, g);
        txt(x + 110, 97, 'Antenna / load', 'small', g);
        svg('rect', { x: x + 24, y: cy - 19, width: 80, height: 26, class: 'body' }, g);
        ln(`M${x + 30} ${cy - 12}H${x + BOX_W}`, g);
        txt(x + 64, cy + 22, 'HPA coupler', '', g);
        txt(x + 140, cy - 21, 'sample −40 dB', 'small', g, 'end');
      } else if (it.id === 'lci') {
        txt(x + 100, 87, 'Feed', 'small', g);
        ln(`M${x + 100} 90V${cy}H${x}`, g);
        svg('rect', { x: x + 30, y: cy - 7, width: 80, height: 26, class: 'body' }, g);
        ln(`M${x + BOX_W} ${cy + 12}H${x + 36}`, g);
        txt(x + 70, cy + 34, 'LNA inject coupler', '', g);
        txt(x + BOX_W + 20, cy - 12, 'inject −30 dB', 'small', g, 'end');
      } else if (it.kind === 'tee') {
        ln(`M${x} ${cy}H${x + w}M${x + w / 2} ${cy}V${cy + 14}`, g);
        svg('circle', { cx: x + w / 2, cy, r: 3, class: 'joint' }, g);
        txt(x + w / 2, cy - 19, 'Rx test tee', '', g);
        txt(x + w / 2, cy - 6, it.end, 'small', g);
        txt(x + w / 2 + 12, cy + 30, '−20 dB', 'small', g, 'start');
      } else {
        const words = cap(it.name).split(' '), mid = Math.ceil(words.length / 2);
        const lines = words.length > 2 ? [words.slice(0, mid).join(' '), words.slice(mid).join(' ')] : [words.join(' ')];
        lines.forEach((t, k) => txt(x + BOX_W / 2, cy + 4 + (k - (lines.length - 1) / 2) * 14, t, '', g));
      }
      const show = () => { specs.textContent = specs.title = specText(it); };
      g.addEventListener('pointerenter', show);
      g.addEventListener('click', () => { show(); if (st.mark) toggleMark(it.id); });
      if (pickable(it.id)) { // keyboard users mark a part the same way the test points connect: Tab to it, then Enter or Space
        Object.assign(g, { tabIndex: 0 });
        g.setAttribute('role', 'button');
        g.setAttribute('aria-label', `${cap(it.name)}: show specs, or mark faulty while Mark fault is on`);
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(); if (st.mark) toggleMark(it.id); } });
      }
      partEls.set(it.id, [g]);
      for (const p of TEST_POINTS.filter((q) => q.itemId === it.id && !q.hidden)) {
        // Rx row runs right to left, so its input is on the right edge.
        const right = (p.where === 'in') === (rowOf(i) === 1);
        const [cx, py] = it.kind === 'tee' ? [x + w / 2, cy + 22] : [right ? x + BOX_W : x, cy + (right ? dyRight(it.id) : 0)];
        const tp = svg('g', { class: `tp${p.danger ? ' danger' : ''}`, role: 'button', tabindex: '0', 'aria-label': `${pointName(p.id)}, ${ghz(hzOf(p))}${p.danger ? ', high power, about +46 dBm' : ''}` }, g);
        svg('circle', { class: 'ring', cx, cy: py, r: 14 }, tp);
        svg('circle', { class: 'dot', cx, cy: py, r: 8 }, tp);
        if (p.danger) svg('text', { class: 'warn', x: cx, y: py - 14, 'text-anchor': 'middle' }, tp).textContent = '⚠';
        tp.addEventListener('click', (e) => { e.stopPropagation(); point(p.id); });
        tp.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); point(p.id); } });
        ring.set(p.id, [tp]);
      }
    });
    txt((at(4).x + BOX_W + at(5).x) / 2, 10, '≈ +46 dBm (40 W) nominal', 'dangerNote', root);
    txt(at(4).x + BOX_W / 2, 90, '⚠ High power — use the coupler sample port', 'dangerNote', root);
    $('stationBar').prepend(root);
    drawList();
  }

  // Phones get the chain as a list: one row per part, each test point a button.
  function drawList() {
    const list = document.createElement('div');
    list.id = 'stList';
    for (const it of CHAIN) {
      const row = document.createElement('div'), name = document.createElement('button');
      name.className = 'stPart';
      name.textContent = cap(it.name);
      name.addEventListener('click', () => { specs.textContent = specs.title = specText(it); if (st.mark) toggleMark(it.id); });
      partEls.get(it.id).push(name);
      row.append(name);
      for (const p of TEST_POINTS.filter((q) => q.itemId === it.id && !q.hidden)) {
        const b = document.createElement('button'), l = pointName(p.id);
        b.className = `stTp${p.danger ? ' danger' : ''}`;
        b.textContent = `${p.danger ? '⚠ ' : ''}${l.startsWith(cap(it.name)) ? l.slice(it.name.length + 1) || 'input' : l}${p.danger ? ' ≈ +46 dBm' : ''}`;
        b.setAttribute('aria-label', `${l}, ${ghz(hzOf(p))}${p.danger ? ', high power, about +46 dBm' : ''}`);
        b.addEventListener('click', () => point(p.id));
        ring.get(p.id).push(b);
        row.append(b);
      }
      list.append(row);
    }
    $('stSvg').after(list);
  }

  // Level against chain position: the expected staircase, and the logged points (bars when the level jumps).
  function drawPlot() {
    const p = $('stPlot'), W = p.clientWidth || 230, H = p.clientHeight || 100, L = 30, T = 6, B = 14;
    const { expected, measured } = levelPlotPoints(st.caseObj, state.log, st.typed);
    p.replaceChildren();
    p.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const exp = new Map(expected.map((e) => [e.id, e.dbm]));
    // Scale to the levels being compared (logged points and their expected levels): the +46 dBm HPA points would squash the rest.
    const inView = measured.length ? measured.flatMap((m) => [m.min, m.max, ...(exp.has(m.id) ? [exp.get(m.id)] : [])])
      : expected.filter((e) => !TEST_POINTS.find((q) => q.id === e.id).danger).map((e) => e.dbm);
    svg('text', { x: L, y: H - 3, class: 'cap' }, p).textContent = inView.length ? 'dBm without offset · line expected, dots logged' : 'Log readings to plot them';
    if (!inView.length) return;
    const hi = Math.ceil((Math.max(...inView) + 2) / 10) * 10, lo = Math.min(Math.floor((Math.min(...inView) - 2) / 10) * 10, hi - 30);
    const x = (id) => L + TEST_POINTS.findIndex((q) => q.id === id) * (W - L - 8) / (TEST_POINTS.length - 1);
    const y = (v) => T + (hi - v) * (H - T - B - 6) / (hi - lo);
    for (let v = lo; v <= hi; v += hi - lo > 40 ? 20 : 10) {
      svg('line', { x1: L, x2: W - 6, y1: y(v), y2: y(v), class: 'grid' }, p);
      svg('text', { x: L - 3, y: y(v) + 3, class: 'cap', 'text-anchor': 'end' }, p).textContent = String(v).replace('-', '−');
    }
    const clip = svg('clipPath', { id: 'stPlotClip' }, p);
    svg('rect', { x: 0, y: y(hi), width: W, height: y(lo) - y(hi) }, clip);
    if (expected.length) svg('path', { class: 'exp', 'clip-path': 'url(#stPlotClip)', d: expected.map((e, i) => (i ? `H${x(e.id)}V${y(e.dbm)}` : `M${x(e.id)} ${y(e.dbm)}`)).join('') }, p);
    // Off-scale expected levels get an arrow at the edge instead of stretching the scale.
    for (const e of expected) {
      if (e.dbm > hi) svg('text', { x: x(e.id), y: y(hi) + 8, class: 'off', 'text-anchor': 'middle' }, p).textContent = '▲';
      if (e.dbm < lo) svg('text', { x: x(e.id), y: y(lo) - 1, class: 'off', 'text-anchor': 'middle' }, p).textContent = '▼';
    }
    for (const m of measured) {
      const g = svg('g', { class: `meas${exp.has(m.id) && m.min < exp.get(m.id) - 3 ? ' low' : ''}` }, p);
      if (m.max - m.min > 0.5) svg('line', { x1: x(m.id), x2: x(m.id), y1: y(m.min), y2: y(m.max) }, g);
      else svg('circle', { cx: x(m.id), cy: y(m.max), r: 4 }, g);
      svg('title', {}, g).textContent = `${pointName(m.id)}: ${num(m.min)}${m.max - m.min > 0.5 ? ` … ${num(m.max)}` : ''} dBm`;
    }
  }

  // The analyzer lead from RF IN to the test point, with the DC block drawn in series when it is on.
  function drawHookup() {
    const h = $('stHook');
    h.replaceChildren();
    svg('text', { x: 0, y: 15, class: 'rf' }, h).textContent = 'RF IN';
    svg('path', { d: st.dcBlock ? 'M34 11H74M74 4V18M80 4V18M80 11H120' : 'M34 11H120', class: `lead${st.point ? '' : ' off'}` }, h);
    svg('circle', { cx: 124, cy: 11, r: 4, class: `end${st.point ? ' on' : ''}` }, h);
    $('stDcNote').textContent = st.dcBlock ? `DC block in: ${DC_BLOCK_LOSS_DB} dB loss` : '';
  }

  const expectHz = () => hzOf(TEST_POINTS.find((p) => p.id === st.point));
  const offScreen = (s = state.s) => Math.abs(expectHz() - s.centerHz) > s.spanHz / 2;

  const pickNames = (ids) => ids.map((id) => cap(PICKS.find((p) => p.id === id).name)).join(', ');
  function statusText() {
    if (st.mark) return st.meterMsg || `Marked faulty: ${st.picks.size ? pickNames([...st.picks]) : 'nothing yet'}.`;
    if (st.meter) return st.meterMsg || 'Meter on: click a test point to read its DC volts.';
    if (!st.point) return 'Nothing connected';
    const tune = offScreen() && !isInputPort(st.point) ? ' Tune the analyzer to the frequency you expect here.' : '';
    return `Connected: ${pointName(st.point)}.${st.note ? ` ${st.note}.` : ''}${tune}`;
  }

  function renderStatus() {
    for (const [id, els] of ring) els.forEach((e) => { e.classList.toggle('on', id === st.point); e.classList.toggle('faulty', st.picks.has(pickOf(id))); });
    for (const [id, els] of partEls) els.forEach((e) => { e.classList.toggle('faulty', st.picks.has(id)); if (pickable(id)) e.setAttribute('aria-pressed', String(st.picks.has(id))); });
    status.textContent = status.title = statusText();
    drawHookup();
  }

  function renderLog() {
    const c = st.caseObj, exp = c.showExpected && expectedLevels(c);
    const read = (r) => (r.max - r.min > 0.5 ? `${num(r.min)} … ${num(r.max)}` : num(r.max));
    // Typed levels are kept without the offset, like the Expected column, so they follow a change of offset.
    const typed = (r) => `<input type="number" step="0.1" data-id="${r.id}" aria-label="Your expected level at ${pointName(r.id)}, dBm" value="${st.typed.has(r.id) ? Number((st.typed.get(r.id) + r.off).toFixed(1)) : ''}">`;
    $('stLog').innerHTML = `<tr><th>Point</th><th title="Level read on the analyzer, dBm">Read</th><th${exp ? '' : ' title="Your expected level: work it out from the part specs and type it in"'}>Expected</th></tr>${state.log.map((r) =>
      `<tr><td title="${pointName(r.id)}">${pointName(r.id)}</td><td>${read(r)}</td><td>${exp ? num(exp.get(r.id) + r.off) : typed(r)}</td></tr>`).join('')}`;
    $('stLogBox').scrollTop = 1e9;
    for (const [id, els] of ring) els.forEach((e) => e.classList.toggle('logged', state.log.some((r) => r.id === id)));
    drawPlot();
  }

  // Meter and Mark fault both take over a click on a test point, so only one is on at a time.
  function setMode(meter, mark) {
    Object.assign(st, { meter, mark, meterMsg: '' });
    $('stMeter').setAttribute('aria-pressed', String(meter));
    $('stMark').setAttribute('aria-pressed', String(mark));
    // The bar under the station diagram is one line, so the how-to for marking sits above the reading log.
    $('stMsg').textContent = mark ? 'Click a part’s box to mark the part, or the part’s ○ input point to mark the part’s input connector.' : '';
    renderStatus();
  }

  // A new case or variant starts clean: nothing connected or marked, no DC block, and the analyzer at preset.
  function newCase(seedFn) {
    const t = tmpl();
    st.caseObj = makeCase(t, mulberry32(seedFn()));
    st.point = null; st.picks.clear(); st.typed.clear(); st.meterMsg = ''; state.log = [];
    st.dcBlock = false; $('stDcBlock').checked = false;
    setMode(false, false);
    // init runs on another tab, which keeps its own settings. UNDO stops at the new case's start.
    if (state.tab === 'station') { panel.commit({ ...DEFAULTS }); panel.clearUndo('station'); }
    $('stMsg').textContent = '';
    $('stMsg').textContent = '';
    $('stResult').textContent = '';
    $('stHpaRow').hidden = !t.askHpa;
    suite.open(null); // after the HPA output box shows or hides, so the text's references match
    const kind = document.createElement('span');
    kind.className = 'tcard-kind';
    kind.textContent = `Case ${t.id} ·`;
    $('stTitle').replaceChildren(kind, ` ${t.name}`);
    writeParts($('stParts'), [{ label: 'What’s happening', text: t.what }, { label: 'Do', text: t.do }, { label: 'What you’ll see', text: t.see, see: true }], suite.text);
    $('stHpa').value = '';
    $('stHpaRes').textContent = '';
    renderLog(); renderStatus();
    specs.textContent = specs.title = 'Hover over or tap a part on the station diagram to see the part’s specs here.';
    setInputSource(source);
  }

  const source = (t) => (st.point ? connect(st.caseObj, st.point, { dcBlock: st.dcBlock }, t).input : { signals: [] });

  function burn(damage) {
    st.point = null; // nothing stays connected through a burn-out
    setInputSource(source);
    renderStatus();
    $('damageText').textContent = `${damage.text} ${WHY[damage.cause]}`;
    $('damageNote').textContent = '. Your reading log is kept';
    $('damageDialog').showModal();
  }

  function point(id) {
    if (st.mark) return toggleMark(pickOf(id));
    plug(id);
  }

  function plug(id) {
    if (st.meter) {
      st.meterMsg = `Meter at ${pointName(id)}: ${meterVolts(st.caseObj, id).toFixed(1)} V DC`;
      return renderStatus();
    }
    const r = connect(st.caseObj, id, { dcBlock: st.dcBlock }, state.sweep.simTimeS);
    if (r.damage) return burn(r.damage);
    if (tmpl().autoTune) {
      const hz = hzOf(TEST_POINTS.find((p) => p.id === id)), s = state.s, half = s.spanHz / 2;
      // Keep the learner's span if the CW stays inside the analyzer's range, otherwise zoom in.
      panel.commit({ ...s, centerHz: hz, ...(hz - half < FREQ_MIN_HZ || hz + half > FREQ_MAX_HZ ? { spanHz: 1e6 } : {}) });
    }
    st.point = id;
    st.note = r.note ?? '';
    $('stMsg').textContent = '';
    setInputSource(source);
    renderStatus();
  }

  function logReading() {
    const msg = (t) => { $('stMsg').textContent = t; };
    if (!st.point) return msg('Connect a test point first.');
    if (isInputPort(st.point) || st.note) return msg(`${st.note || INPUT_NOTE}.`); // an input port, or an open line: no tone to log
    // setInputSource restarts the sweep, so done counts only sweeps of this connection.
    if (!freshSweep(state.sweep.done)) return msg('Wait for the sweep to finish.');
    if (!state.markers.length) panel.commit({ ...state.s, markers: [{ mode: 'normal', idx: (POINTS - 1) / 2, trace: 0 }] });
    onAction('peak', 0); // marker 1 may sit on noise; always read the CW
    const s = state.s, m = state.markers[0], tr = state.traces[m.trace ?? 0], v = tr[m.idx];
    const live = [...tr].filter(Number.isFinite).sort((a, b) => a - b);
    const problem = readingProblem({
      overload: state.overload, uncal: state.c.uncal, toneDbm: v, floorDbm: live[live.length >> 1],
      peakHz: freqOf(m.idx, s), expectHz: expectHz(), binHz: s.spanHz / (POINTS - 1), rbwHz: state.c.rbwHz,
    });
    if (problem) return msg(offScreen(s) && problem.startsWith('Tone') ? 'Tune the analyzer to the frequency you expect here.' : problem);
    msg('');
    const dbm = displayDbm(v, s), off = s.refOffsetDb;
    addReading(state.log, { id: st.point, dbm, off, rbwHz: state.c.rbwHz });
    renderLog();
  }

  return {
    enter() {
      if (!st.visited) panel.commit({ ...DEFAULTS }); // the first visit starts from preset, not from Learn's or Bench's settings
      st.visited = true;
      setInputSource(source); renderStatus(); drawPlot(); // the plot is sized from its box, hidden until now
    },
    tick() { // every frame: the tune hint follows the learner's retuning; the DOM is touched only when the text changes
      if (state.tab !== 'station' || st.meter) return;
      const t = statusText();
      if (t !== status.textContent) status.textContent = status.title = t;
    },
    reset() {
      panel.commit({ ...DEFAULTS });
      setInputSource(source);
    },
    init() {
      draw();
      writeParts($('stHowParts'), HOWTO, suite.text);
      $('stCase').innerHTML = CASES.map((c, i) => `<option value="${i}">${c.id} · ${c.name}</option>`).join('');
      $('stCase').addEventListener('change', (e) => { st.caseIdx = Number(e.target.value); newCase(() => st.caseIdx * 1000 + 1); });
      $('stNew').addEventListener('click', () => newCase(() => Math.floor(Math.random() * 2 ** 32)));
      $('stLogBtn').addEventListener('click', logReading);
      $('stLog').addEventListener('input', (e) => {
        const id = e.target.dataset.id, v = parseFloat(e.target.value);
        if (Number.isFinite(v)) st.typed.set(id, v - state.log.find((r) => r.id === id).off); else st.typed.delete(id);
        drawPlot();
      });
      $('stDcBlock').addEventListener('change', (e) => {
        st.dcBlock = e.target.checked;
        drawHookup();
        if (!st.point) return;
        const r = connect(st.caseObj, st.point, { dcBlock: st.dcBlock }, state.sweep.simTimeS);
        if (r.damage) burn(r.damage); else setInputSource(source);
      });
      $('stMeter').addEventListener('click', () => setMode(!st.meter, false));
      $('stMark').addEventListener('click', () => setMode(false, !st.mark));
      $('stHpaBtn').addEventListener('click', () => {
        const v = parseFloat($('stHpa').value), c = st.caseObj;
        $('stHpaRes').textContent = !Number.isFinite(v) ? 'Type the level in dBm first.'
          : checkHpa(c, v) ? `Right: about ${hpaOutputDbm(c) >= 0 ? '+' : '−'}${Math.abs(Math.round(hpaOutputDbm(c)))} dBm.`
          : 'Not yet: read the sample port and add its 40 dB (or set Ref Lvl Offset 40 dB).';
      });
      $('stCheck').addEventListener('click', () => {
        const r = checkAnswer(st.caseObj, [...st.picks], state.log.map((x) => x.id)), nm = pickNames;
        $('stResult').textContent = r.done ? `Case solved. ${nm(r.correct)}.`
          : [r.correct.length && `Right: ${nm(r.correct)}.`,
            r.wrong.length && `Not the fault: ${nm(r.wrong)}. Unmark ${r.wrong.length > 1 ? 'those parts' : 'that part'}, because a wrong mark stops the case from being solved.`,
            r.hint, !r.wrong.length && r.correct.length && 'Another fault is still unmarked.'].filter(Boolean).join(' ')
            || 'Turn on the Mark fault button, in the bar under the station diagram, click the faulty parts, then press Check.';
      });
      newCase(() => 1);
    },
  };
}
