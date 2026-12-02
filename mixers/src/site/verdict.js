import { RECEIVER_NAMES } from '../../../lib/receiver.js';
import { runSite } from './cascade.js';
import { radarOutage, stateNames } from './sources.js';

// The main-beam pass never fails the site (spec, "Site verdict with radar"), so only these states are judged.
const JUDGED = ['clear', 'sidePulse'];
const judged = (site) => stateNames(site).filter((s) => JUDGED.includes(s));
const allRuns = (site) => Object.fromEntries(stateNames(site).map((s) => [s, runSite(site, s)]));

// runs: { state: runSite(site, state) } for every state, when the caller already has them.
export function siteVerdict(site, runs = allRuns(site)) {
  const rows = Object.fromEntries(Object.entries(runs).map(([s, r]) => [s, r.carriers]));
  const radars = site.interferers.filter((i) => i.type === 'radar');
  const carriers = rows.clear.map((row, k) => {
    const byState = Object.fromEntries(Object.entries(rows).map(([s, r]) => [s, r[k].state]));
    const out = { id: row.id, pass: judged(site).every((s) => byState[s] === 'locked'), byState };
    const main = byState.mainPulse;
    if (main && main !== 'locked') {
      // shortcut: all radars pulse together (see stateNames), so the longest dwell is reported.
      const o = radars.map(radarOutage).reduce((a, b) => (b.dwellMs > a.dwellMs ? b : a));
      out.outage = { ...o, text: `${RECEIVER_NAMES[main]} for about ${Math.round(o.dwellMs)} ms once every ${o.everyS} s` };
    }
    return out;
  });
  return { pass: carriers.every((c) => c.pass), carriers };
}

export const REJECTION_STEP_DB = 0.5;

// runs: the unattenuated runs, reused for 0 dB. memo: shared across carriers of one site, because the attenuated
// runs do not depend on the carrier.
export function rejectionNeeded(site, carrierId, { runs, memo = new Map() } = {}) {
  const run = (s, id, dB) => {
    if (dB === 0) return runs?.[s] ?? runSite(site, s);
    const key = `${s}|${id}|${dB}`;
    if (!memo.has(key)) memo.set(key, runSite(site, s, { atten: { id, dB } }));
    return memo.get(key);
  };
  return site.interferers.map((i) => {
    const rows = (dB) => judged(site).map((s) => run(s, i.id, dB).carriers.find((r) => r.id === carrierId));
    const ok = (dB) => rows(dB).every((r) => r.state === 'locked');
    const most = rows(120);
    if (!most.every((r) => r.state === 'locked')) {
      const oobe = most.some((r) => r.state !== 'locked' && r.iBreakdown[0]?.kind === 'oobe');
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
