import { mulberry32 } from './engine.js';
import { DEFAULTS } from './settings.js';
import { setTraceMode } from './traces.js';
import { writeParts } from '../../lib/card.js';

const MHz = 1e6;
// Carriers are numbered 1-5 left to right. Offsets are from the center, chosen so the 1.2x-wide spectra never touch.
const PLAN = [[-16.5, 1, -46], [-13, 2, -42], [-7.5, 4, -48], [0, 6, -40], [11.5, 8, -44]];
export const TRANSPONDER = {
  centerHz: 1168 * MHz, widthHz: 36 * MHz, extNoiseDbmHz: -135,
  carriers: PLAN.map(([off, rs, dbm], i) => ({ id: i + 1, freqHz: 1168 * MHz + off * MHz, symbolRateHz: rs * MHz, dbm })),
};
// Both sit in gaps between carriers: the unknown carrier between 4 and 5, the burst between 2 and 3.
const NEW_CARRIER = { kind: 'carrier', freqHz: 1168 * MHz + 5.15 * MHz, dbm: -45, symbolRateHz: 2 * MHz };
const BURST = { kind: 'cw', freqHz: 1168 * MHz - 10.85 * MHz, dbm: -35 };

const TYPES = ['drop', 'slip', 'new', 'burst'];
// Concept tags for WATCH_PARTS, walked by lib/concepts.test.js after the Station cases.
export const WATCH_TAGS = { introduces: [], uses: ['trace', 'trace-mode', 'max-hold', 'trace-average', 'burst', 'carrier'] };
export const WATCH_PARTS = [
  { label: 'Set up', text: 'Press Start. Trace 1 (yellow) is live, Trace 2 (blue) averages 20 sweeps, and Trace 3 (purple) is Max Hold. Wait until the Avg label shows Avg 20/20. Then press TRACE, the Trace 2 softkey, then View to freeze Trace 2 as the normal level. Trace 3 restarts. Then press TRACE, the Trace 1 softkey, then Average. Trace 1’s Avg Count is already 20. Unlike in Learn, average Trace 1 too. After View, the Auto detector goes back to Normal, which reads 5 to 10 dB higher than an average, so an averaged Trace 1 is the fair comparison with Trace 2. Trace 3 restarts again. Wait for Trace 1 to settle.' },
  { label: 'Watch for', text: 'Carrier dropped: a carrier falls to the noise floor on Trace 1. Level dropped: Trace 1 sits about 3 to 6 dB below Trace 2. New carrier: a new signal appears. Short burst: a brief signal that stays on Trace 3. Judge both kinds of drop against Trace 2, because Max Hold sits about 10 dB above the average. Carriers 1–5 are the five carriers on screen at Start, numbered at the top of the analyzer screen. A carrier that appears later has no number.' },
  { label: 'Report', text: 'As soon as you see an event, pick the event type in the event-type menu, check the time box next to the menu (the box follows the clock until you type in it, and shows typed while it holds your time), pick the carrier for a Carrier dropped or a Level dropped, then press Add. A report up to 20 s before an event, or any time after the event, counts. A report more than 20 s after the event is marked (late). More reports of one event show as Seen again, and Seen again lines do not count against you.' },
  { label: 'Check', see: true, text: 'Check unlocks at 03:00, and the results show under the Check button. Extra means a report that matches no event. Right event, wrong carrier means the time and type match but the carrier does not.' },
];
// The numbers drawn over the five carriers on screen at Start. A carrier that appears later gets none.
export const carrierLabels = () => TRANSPONDER.carriers.map((c) => ({ hz: c.freqHz, text: String(c.id) }));
export const TYPE_LABEL = { drop: 'Carrier dropped', slip: 'Level dropped', new: 'New carrier', burst: 'Short burst' };

// 3-4 events of distinct types, one per slot of the run, so times are always >= 20 s apart.
export const RUN_S = 180;
export const canCheck = (elapsedS) => elapsedS >= RUN_S;
export function makeTimeline(rand, durationS = RUN_S) {
  const types = TYPES.map((t) => [rand(), t]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, 3 + Math.floor(rand() * 2));
  // Events start after 45 s, the time the Set up presses take, and end by 02:50.
  const slot = (durationS - 55) / types.length, ids = TRANSPONDER.carriers.map((c) => c.id);
  return types.map((type, i) => {
    const ev = { type, atS: Math.round(45 + i * slot + rand() * (slot - 22)) };
    if (type === 'drop' || type === 'slip') ev.carrierId = ids.splice(Math.floor(rand() * ids.length), 1)[0];
    if (type === 'slip') ev.db = Math.round((3 + rand() * 3) * 10) / 10;
    if (type === 'burst') Object.assign(ev, { durS: Math.round((0.05 + rand() * 0.25) * 100) / 100, periodS: 15 + Math.floor(rand() * 16) });
    return ev;
  }).sort((a, b) => a.atS - b.atS);
}

// Seconds the burst is on in [atS, t].
const onTime = (t, { atS, durS, periodS }) => {
  const x = t - atS;
  return x <= 0 ? 0 : Math.floor(x / periodS) * durS + Math.min(x % periodS, durS);
};

export function watchInput(timeline, simTimeS, windowS = 0) {
  // The noise hump is a 36 MHz flat carrier at -135 dBm/Hz: the engine has only one global noise floor.
  const hump = { kind: 'carrier', freqHz: TRANSPONDER.centerHz, symbolRateHz: TRANSPONDER.widthHz, rolloff: 0.01,
    dbm: TRANSPONDER.extNoiseDbmHz + 10 * Math.log10(TRANSPONDER.widthHz) };
  const live = timeline.filter((e) => simTimeS >= e.atS);
  const signals = [hump];
  for (const c of TRANSPONDER.carriers) {
    if (live.some((e) => e.type === 'drop' && e.carrierId === c.id)) continue;
    const slip = live.find((e) => e.type === 'slip' && e.carrierId === c.id);
    signals.push({ kind: 'carrier', ...c, dbm: c.dbm - (slip?.db ?? 0) });
  }
  if (live.some((e) => e.type === 'new')) signals.push({ ...NEW_CARRIER });
  const burst = timeline.find((e) => e.type === 'burst');
  if (burst) {
    if (windowS > 0) {
      const q = (onTime(simTimeS + windowS, burst) - onTime(simTimeS, burst)) / windowS;
      if (q > 0) signals.push({ ...BURST, q });
    } else if (simTimeS >= burst.atS && (simTimeS - burst.atS) % burst.periodS < burst.durS) signals.push({ ...BURST });
  }
  return { signals, extNoiseDbmHz: -Infinity, dcVolts: 0 };
}

export const MATCH_S = 20;
// Every event lasts to the end of the run (a drop stays dropped, a burst repeats), so a pick up to MATCH_S early or any
// time later is in time. Each event takes the nearest in-time pick of its type (and carrier, for drop and slip).
// Further picks of a matched event are repeats, not extras: a learner may log each burst they see.
// A same-type pick in time on the wrong carrier leaves the event missed and is listed under wrongCarrier, not extra.
export function checkReport(timeline, picks) {
  let free = [...picks];
  const matched = [], missed = [], wrongCarrier = [], repeats = [];
  const nearest = (ev, ok) => { let best = -1; free.forEach((p, i) => { if (ok(p) && (best < 0 || Math.abs(p.approxS - ev.atS) < Math.abs(free[best].approxS - ev.atS))) best = i; }); return best; };
  for (const ev of timeline) {
    const inTime = (p) => p.type === ev.type && p.approxS >= ev.atS - MATCH_S;
    const same = (p) => inTime(p) && (ev.carrierId == null || p.carrierId === ev.carrierId);
    const best = nearest(ev, same);
    if (best >= 0) {
      matched.push({ event: ev, pick: free.splice(best, 1)[0] });
      repeats.push(...free.filter(same));
      free = free.filter((p) => !same(p));
      continue;
    }
    missed.push(ev);
    const wrong = nearest(ev, inTime);
    if (wrong >= 0) wrongCarrier.push({ event: ev, pick: free.splice(wrong, 1)[0] });
  }
  return { matched, missed, wrongCarrier, repeats, extra: free };
}

// ---- Tab UI ---------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const parseTime = (t) => { const m = /^(\d{1,2}):([0-5]\d)$/.exec(t.trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
const describe = (e) => `${TYPE_LABEL[e.type]}${e.carrierId ? ` (carrier ${e.carrierId})` : ''}${e.type === 'slip' ? `, ${e.db} dB` : ''}${e.type === 'burst' ? `, ${Math.round(e.durS * 1000)} ms every ${e.periodS} s` : ''}`;

// How late a pick was: a burst repeats, so measure from the latest repeat at or before the pick.
const lateS = (e, s) => s - (e.type === 'burst' ? e.atS + Math.max(0, Math.floor((s - e.atS) / e.periodS)) * e.periodS : e.atS);

export function resultLines(timeline, r) {
  return timeline.map((e) => {
    const m = r.matched.find((x) => x.event === e), w = r.wrongCarrier.find((x) => x.event === e);
    const tail = m ? ` — you: ${mmss(m.pick.approxS)}${e.carrierId ? ` carrier ${m.pick.carrierId}` : ''}${lateS(e, m.pick.approxS) > MATCH_S ? ' (late)' : ''}`
      : w ? ` — right event, wrong carrier: you said ${w.pick.carrierId ? `carrier ${w.pick.carrierId}` : 'no carrier'}` : ' (missed)';
    return `${mmss(e.atS)} ${describe(e)}${tail}`;
  });
}

// One report from the Add row. A drop is about one carrier, so "carrier: any" can't match it and is refused. Other types ignore the carrier.
export function makePick(type, approxS, carrierId) {
  if (['drop', 'slip'].includes(type)) return carrierId ? { type, approxS, carrierId } : { error: `Pick the carrier for a ${TYPE_LABEL[type]} report.` };
  return { type, approxS };
}

export function mountWatch({ state, panel, setInputSource, suite }) {
  const w = { seed: 0, timeline: [], runStart: null, picks: [], opened: false };
  let shown = '';
  const elapsed = () => (w.runStart == null ? 0 : Math.min(RUN_S, Math.max(0, state.sweep.simTimeS - w.runStart)));
  // Before Start the timeline is empty, so the transponder is steady.
  const source = (t, win) => watchInput(w.timeline, t - (w.runStart ?? t), win);
  const msg = (t) => { $('wMsg').textContent = t; };
  const addMsg = (t) => { $('wAddMsg').textContent = t; }; // Add's own errors show next to the Add row

  function renderPicks() {
    $('wList').replaceChildren(...w.picks.map((p, i) => {
      const li = document.createElement('li'), rm = Object.assign(document.createElement('button'), { textContent: '×', title: 'Remove', onclick: () => { w.picks.splice(i, 1); renderPicks(); } });
      li.append(`${mmss(p.approxS)}  ${TYPE_LABEL[p.type]}${p.carrierId ? ` (carrier ${p.carrierId})` : ''} `, rm);
      return li;
    }));
    $('wListBox').scrollTop = 1e9;
  }

  function start() {
    // The seed is deliberate (1000 + run) so everyone gets the same first scenario.
    Object.assign(w, { timeline: makeTimeline(mulberry32(1000 + ++w.seed)), runStart: state.sweep.simTimeS, picks: [], typed: false });
    $('wStart').textContent = 'Restart';
    $('wResult').replaceChildren();
    msg(''); addMsg(''); renderPicks();
    $('wCheck').disabled = true;
    setInputSource(source);
  }

  function check() {
    if (w.runStart == null || !canCheck(elapsed())) return;
    const r = checkReport(w.timeline, w.picks), out = $('wResult');
    const line = (cls, text) => Object.assign(document.createElement('div'), { className: cls, textContent: text });
    out.replaceChildren(
      line('ok', `Matched ${r.matched.length} of ${w.timeline.length}. Missed ${r.missed.length}. Extra ${r.extra.length}. Seen again ${r.repeats.length}.`),
      ...(r.extra.length ? [line('ok', 'Extra means a report that matches no event.')] : []),
      ...r.extra.map((p) => line('bad', `Extra: ${mmss(p.approxS)} ${TYPE_LABEL[p.type]}`)),
      ...r.repeats.map((p) => line('ok', `Seen again: ${mmss(p.approxS)} ${TYPE_LABEL[p.type]}`)),
      line('hd', 'What happened:'),
      ...resultLines(w.timeline, r).map((t, i) => line(r.missed.includes(w.timeline[i]) ? 'bad' : 'ok', t)),
    );
  }

  writeParts($('wParts'), WATCH_PARTS, suite.text);
  $('wType').innerHTML = TYPES.map((t) => `<option value="${t}">${TYPE_LABEL[t]}</option>`).join('');
  $('wCarrier').innerHTML = `<option value="">carrier: any</option>${TRANSPONDER.carriers.map((c) => `<option value="${c.id}">carrier ${c.id}</option>`).join('')}`;
  $('wStart').addEventListener('click', start);
  $('wAdd').addEventListener('click', () => {
    if (w.runStart == null) return addMsg('Press Start first.');
    const typedTime = $('wTime').value;
    w.typed = false; $('wTyped').textContent = ''; // any Add, good or not, lets the box follow the clock again
    const approxS = parseTime(typedTime);
    if (Number.isNaN(approxS)) return addMsg('Time as mm:ss, for example 01:30.');
    const pick = makePick($('wType').value, approxS, Number($('wCarrier').value) || undefined);
    if (pick.error) return addMsg(pick.error);
    addMsg('');
    w.picks.push(pick);
    renderPicks();
  });
  $('wCheck').addEventListener('click', check);
  $('wTime').value = '00:00';
  $('wTime').addEventListener('input', () => { w.typed = true; $('wTyped').textContent = 'typed'; }); // the box holds a typed time until the next Add

  return {
    enter() {
      if (!w.opened) { // the first visit opens on the whole transponder; after that main keeps Watch's own settings
        w.opened = true;
        const s = setTraceMode(setTraceMode({ ...DEFAULTS, centerHz: TRANSPONDER.centerHz, spanHz: 50 * MHz }, 1, 'avg'), 2, 'max');
        s.traces[1].count = 20; // the three-trace method: live, averaged normal, max hold
        // Ready for the text's "average Trace 1 too", so its Avg Count matches Trace 2's. Trace 1 is still DEFAULTS' frozen object, so replace it.
        s.traces = s.traces.map((t, k) => (k === 0 ? { ...t, count: 20 } : t));
        panel.commit(s);
      }
      setInputSource(source);
    },
    tick() { // every frame, but the DOM is touched only when the second changes
      const t = w.runStart == null ? '--:--' : mmss(elapsed());
      if (t === shown) return;
      shown = t;
      $('wClock').textContent = t;
      const over = w.runStart != null && canCheck(elapsed());
      $('wCheck').disabled = !over;
      if (over) msg('Watch over: press Check');
      if (!w.typed && w.runStart != null) $('wTime').value = t; // follows the clock until the learner types a time
    },
  };
}
