import { RECEIVER_NAMES } from '../../../lib/receiver.js';
import { runSite } from './cascade.js';
import { overlapText, pairOverlap, radarOutage, stateKind, stateNames, stateRadars } from './sources.js';

// Main-beam passes and two-radar overlaps never fail the site (spec, "Site verdict with radar"), so only these kinds are judged.
const JUDGED = ['clear', 'side'];
const judged = (site) => stateNames(site).filter((s) => JUDGED.includes(stateKind(s)));
const allRuns = (site) => Object.fromEntries(stateNames(site).map((s) => [s, runSite(site, s)]));

// A carrier that is not Locked in a state the verdict does not judge. Text has no radar names, so the page adds them.
function event(site, s, rx) {
  const r = stateRadars(s).map((id) => site.interferers.find((i) => i.id === id)), name = RECEIVER_NAMES[rx];
  if (stateKind(s) === 'main') {
    const o = radarOutage(r[0]);
    return { state: s, kind: 'main', radars: stateRadars(s), ...o, text: `${name} for about ${Math.round(o.dwellMs)} ms once every ${+o.everyS.toPrecision(3)} s` };
  }
  const o = pairOverlap(site, s);
  return { state: s, kind: stateKind(s), radars: stateRadars(s), ...o, text: `${name} ${overlapText(o)}` };
}

// runs: { state: runSite(site, state) } for every state, when the caller already has them.
// Each carrier gets its receiver state per site state, the worst state of each kind, and the events the verdict reports.
export function siteVerdict(site, runs = allRuns(site)) {
  const keep = judged(site);
  const carriers = runs.clear.carriers.map((row, k) => {
    const byState = {}, worst = {}, events = [];
    for (const [s, r] of Object.entries(runs)) {
      const x = r.carriers[k], kind = stateKind(s);
      byState[s] = x.state;
      if (!worst[kind] || x.marginDb < worst[kind].marginDb) worst[kind] = { state: s, rx: x.state, marginDb: x.marginDb };
      if (!keep.includes(s) && x.state !== 'locked') events.push(event(site, s, x.state));
    }
    return { id: row.id, pass: keep.every((s) => byState[s] === 'locked'), byState, worst, events };
  });
  return { pass: carriers.every((c) => c.pass), carriers };
}

export const REJECTION_STEP_DB = 0.5;

// runs: the unattenuated runs, reused for 0 dB. memo: shared across carriers of one site, because the attenuated
// runs do not depend on the carrier.
export function rejectionNeeded(site, carrierId, { runs, memo = new Map() } = {}) {
  const radarIds = new Set(site.interferers.filter((i) => i.type === 'radar').map((i) => i.id));
  const run = (s, id, dB) => {
    // A radar that sends nothing in this state is not changed by rejection at its frequency.
    if (dB === 0 || (radarIds.has(id) && !stateRadars(s).includes(id))) return runs?.[s] ?? runSite(site, s);
    const key = `${s}|${id}|${dB}`;
    if (!memo.has(key)) memo.set(key, runSite(site, s, { atten: { id, dB } }));
    return memo.get(key);
  };
  const row = (s, id, dB) => run(s, id, dB).carriers.find((r) => r.id === carrierId);
  // More rejection only weakens an interferer, so a state where the carrier is already Locked stays Locked.
  const failing = judged(site).filter((s) => row(s, null, 0).state !== 'locked');
  return site.interferers.map((i) => {
    // Stops at the first state that is still not Locked, so a failing probe costs one run.
    const ok = (dB) => failing.every((s) => row(s, i.id, dB).state === 'locked');
    if (!ok(120)) {
      const oobe = failing.map((s) => row(s, i.id, 120)).some((r) => r.state !== 'locked' && r.iBreakdown[0]?.kind === 'oobe');
      return { interfererId: i.id, dB: null, reason: oobe ? 'oobe' : 'other' };
    }
    let lo = 0, hi = 120;
    if (ok(0)) hi = 0;
    while (hi - lo > REJECTION_STEP_DB) {
      const mid = (lo + hi) / 2;
      if (ok(mid)) hi = mid; else lo = mid;
    }
    return { interfererId: i.id, dB: hi, reason: null };
  });
}
