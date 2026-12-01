import { mulberry32 } from './engine.js';
import { DEFAULTS, FREQ_MIN_HZ, FREQ_MAX_HZ, DC_BLOCK_LOSS_DB, POINTS } from './settings.js';
import { CHAIN, TEST_POINTS, PICKS, CASES, expectedLevels, makeCase, connect, checkAnswer, freshSweep } from './station.js';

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
const WHERE = { in: 'input', out: 'output', cableEnd: 'far end' };
const hzOf = (p) => { const f = item(p.itemId).freq; return p.where === 'in' ? f.inHz : f.outHz; };
const pointName = (id) => { const p = TEST_POINTS.find((x) => x.id === id); return `${cap(item(p.itemId).name)} ${WHERE[p.where]}`; };
const num = (v) => v.toFixed(1).replace('-', '−');
const WHY = {
  power: "That is more than the analyzer's input can take (+30 dBm, 1 W). The coupler's sample port is 40 dB lower, so measure there.",
  dc: 'This cable carries 15 V DC up to the LNA. A DC block in the line keeps it out of the analyzer.',
};

// Two rows of 187 px slots: Tx left to right, Rx right to left, the loop translator at the right end.
const STEP = 187, BOX_W = 160, BOX_H = 54, ROW_Y = [14, 102];
const slotOf = (i) => (i < 8 ? i : 15 - i);
const rowOf = (i) => (i < 8 ? 0 : 1);

export function mountStation({ state, panel, setInputSource, onAction }) {
  const st = { caseIdx: 0, caseObj: null, point: null, dcBlock: false, picks: new Set() };
  const specs = $('stSpec'), status = $('stStatus');
  const ring = new Map();

  function specText(it) {
    const f = it.freq;
    let t = `${cap(it.name)}: ${it.specs}. ${f.inHz === f.outHz ? ghz(f.inHz) : `${ghz(f.inHz)} in, ${ghz(f.outHz)} out`}.`;
    if (it.id === 'lna') t += st.caseObj.lnaType === 'dcOverCoax' ? ' Powered over its output cable (DC on the Rx cable).' : ' Separate DC supply.';
    return t;
  }

  function draw() {
    const root = svg('svg', { viewBox: '0 0 1500 170', role: 'group', 'aria-label': 'Loopback station: Tx path above, Rx path below' });
    root.id = 'stSvg';
    const at = (i) => ({ x: 12 + slotOf(i) * STEP, y: ROW_Y[rowOf(i)] });
    CHAIN.forEach((it, i) => {
      const { x, y } = at(i), cy = y + BOX_H / 2;
      if (i > 0 && i !== 8) { const a = at(i - 1); svg('line', { x1: rowOf(i) ? a.x : a.x + BOX_W, x2: rowOf(i) ? x + BOX_W : x, y1: cy, y2: cy, class: 'wire' }, root); }
      if (i === 8) svg('line', { x1: x + BOX_W / 2, x2: x + BOX_W / 2, y1: ROW_Y[0] + BOX_H, y2: y, class: 'wire' }, root);
      const g = svg('g', { class: `part ${it.kind}` }, root);
      svg('rect', { x, y, width: BOX_W, height: BOX_H, rx: 6 }, g);
      const words = cap(it.name).split(' '), mid = Math.ceil(words.length / 2);
      const lines = words.length > 2 ? [words.slice(0, mid).join(' '), words.slice(mid).join(' ')] : [words.join(' ')];
      lines.forEach((ln, k) => { svg('text', { x: x + BOX_W / 2, y: cy + 4 + (k - (lines.length - 1) / 2) * 14, 'text-anchor': 'middle' }, g).textContent = ln; });
      const show = () => { specs.textContent = specText(it); };
      g.addEventListener('pointerenter', show);
      g.addEventListener('click', show);
      for (const p of TEST_POINTS.filter((q) => q.itemId === it.id)) {
        // Rx row runs right to left, so its input is on the right edge.
        const right = (p.where === 'in') === (rowOf(i) === 1);
        const cx = right ? x + BOX_W : x;
        const tp = svg('g', { class: `tp${p.danger ? ' danger' : ''}`, role: 'button', tabindex: '0', 'aria-label': `${pointName(p.id)}, ${ghz(hzOf(p))}${p.danger ? ', high power' : ''}` }, g);
        svg('circle', { class: 'ring', cx, cy, r: 14 }, tp);
        svg('circle', { class: 'dot', cx, cy, r: 8 }, tp);
        if (p.danger) svg('text', { class: 'warn', x: cx, y: cy - 14, 'text-anchor': 'middle' }, tp).textContent = '⚠';
        tp.addEventListener('click', (e) => { e.stopPropagation(); plug(p.id); });
        tp.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); plug(p.id); } });
        ring.set(p.id, tp);
      }
    });
    const hx = at(4).x + BOX_W + STEP / 2 - (STEP - BOX_W) / 2;
    svg('text', { class: 'dangerNote', x: hx, y: 90, 'text-anchor': 'middle' }, root).textContent = '⚠ High power — use the coupler sample port';
    $('stationBar').prepend(root);
  }

  function renderStatus() {
    for (const [id, tp] of ring) tp.classList.toggle('on', id === st.point);
    status.textContent = st.point ? `Connected: ${pointName(st.point)}` : 'Nothing connected';
  }

  function renderLog() {
    const c = st.caseObj, exp = c.showExpected && expectedLevels(c);
    $('stLog').innerHTML = `<tr><th>Point</th><th>Read</th>${exp ? '<th>Expected</th>' : ''}</tr>${state.log.map((r) =>
      `<tr><td>${pointName(r.id)}</td><td>${num(r.dbm)} dBm</td>${exp ? `<td>${num(exp.get(r.id))} dBm</td>` : ''}</tr>`).join('')}`;
    $('stLogBox').scrollTop = 1e9;
  }

  function newCase(seedFn) {
    const t = CASES[st.caseIdx];
    st.caseObj = makeCase(t, mulberry32(seedFn()));
    st.point = null; st.picks.clear(); state.log = [];
    $('stText').textContent = t.text;
    $('stMsg').textContent = '';
    $('stResult').textContent = '';
    document.querySelectorAll('#stPicks input').forEach((b) => { b.checked = false; });
    renderLog(); renderStatus();
    specs.textContent = 'Hover over a part to see its specs.';
    setInputSource(source);
  }

  const source = (t) => (st.point ? connect(st.caseObj, st.point, { dcBlock: st.dcBlock }, t).input : { signals: [] });

  function burn(damage) {
    st.point = null; // nothing stays connected through a burn-out
    setInputSource(source);
    renderStatus();
    $('damageText').textContent = `${damage.text} ${WHY[damage.cause]}`;
    $('damageNote').textContent = '; your reading log is kept';
    $('damageDialog').showModal();
  }

  function plug(id) {
    const r = connect(st.caseObj, id, { dcBlock: st.dcBlock }, state.sweep.simTimeS);
    if (r.damage) return burn(r.damage);
    const hz = r.input.signals[0].freqHz, s = state.s, half = s.spanHz / 2;
    // Keep the learner's span if the CW stays inside the analyzer's range, otherwise zoom in.
    panel.commit({ ...s, centerHz: hz, ...(hz - half < FREQ_MIN_HZ || hz + half > FREQ_MAX_HZ ? { spanHz: 1e6 } : {}) });
    st.point = id;
    $('stMsg').textContent = '';
    setInputSource(source);
    renderStatus();
  }

  function logReading() {
    const msg = (t) => { $('stMsg').textContent = t; };
    if (!st.point) return msg('Connect a test point first.');
    // setInputSource restarts the sweep, so done counts only sweeps of this connection.
    if (!freshSweep(state.sweep.done)) return msg('Wait for the sweep to finish.');
    if (!state.markers.length) panel.commit({ ...state.s, markers: [{ mode: 'normal', idx: (POINTS - 1) / 2, trace: 0 }] });
    onAction('peak', 0); // marker 1 may sit on noise; always read the CW
    const m = state.markers[0], v = state.traces[m.trace ?? 0][m.idx];
    msg('');
    const i = state.log.findIndex((r) => r.id === st.point);
    state.log[i < 0 ? state.log.length : i] = { id: st.point, dbm: v };
    renderLog();
  }

  return {
    enter() { setInputSource(source); renderStatus(); },
    reset() {
      panel.commit({ ...DEFAULTS });
      state.ref = null; state.showRef = false;
      setInputSource(source);
    },
    init() {
      draw();
      $('stCase').innerHTML = CASES.map((c, i) => `<option value="${i}">${c.id} · ${c.name}</option>`).join('');
      $('stPicks').innerHTML = PICKS.map((p) => `<label><input type="checkbox" value="${p.id}"> ${cap(p.name)}</label>`).join('');
      $('stCase').addEventListener('change', (e) => { st.caseIdx = Number(e.target.value); newCase(() => st.caseIdx * 1000 + 1); });
      $('stNew').addEventListener('click', () => newCase(() => Math.floor(Math.random() * 2 ** 32)));
      $('stLogBtn').addEventListener('click', logReading);
      $('stDcBlock').addEventListener('change', (e) => {
        st.dcBlock = e.target.checked;
        if (!st.point) return;
        const r = connect(st.caseObj, st.point, { dcBlock: st.dcBlock }, state.sweep.simTimeS);
        if (r.damage) burn(r.damage); else setInputSource(source);
      });
      $('stCheck').addEventListener('click', () => {
        const picked = [...document.querySelectorAll('#stPicks input:checked')].map((b) => b.value);
        const r = checkAnswer(st.caseObj, picked), nm = (ids) => ids.map((id) => PICKS.find((p) => p.id === id).name).join(', ');
        $('stResult').textContent = r.done ? `Case solved. ${nm(r.correct)}.`
          : [r.correct.length && `Right: ${nm(r.correct)}.`, r.wrong.length && `Not the fault: ${nm(r.wrong)}.`, r.hint].filter(Boolean).join(' ') || 'Pick the faulty parts, then Check.';
      });
      $('stDcNote').textContent = `The block adds ${DC_BLOCK_LOSS_DB} dB loss to every reading.`;
      newCase(() => 1);
    },
  };
}
