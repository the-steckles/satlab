import { RECEIVER_NAMES } from '../../../lib/receiver.js';
import { runSite } from './cascade.js';
import { radarOutage, stateNames } from './sources.js';

// The main-beam pass never fails the site (spec, "Site verdict with radar"), so only these states are judged.
const JUDGED = ['clear', 'sidePulse'];
const judged = (site) => stateNames(site).filter((s) => JUDGED.includes(s));

export function siteVerdict(site) {
  const runs = Object.fromEntries(stateNames(site).map((s) => [s, runSite(site, s).carriers]));
  const radars = site.interferers.filter((i) => i.type === 'radar');
  const carriers = runs.clear.map((row, k) => {
    const byState = Object.fromEntries(Object.entries(runs).map(([s, rows]) => [s, rows[k].state]));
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

export function rejectionNeeded(site, carrierId) {
  return site.interferers.map((i) => {
    const rows = (dB) => judged(site).map((s) => runSite(site, s, { atten: { id: i.id, dB } }).carriers.find((r) => r.id === carrierId));
    const ok = (dB) => rows(dB).every((r) => r.state === 'locked');
    if (!ok(120)) {
      const oobe = rows(120).some((r) => r.state !== 'locked' && r.iBreakdown[0]?.kind === 'oobe');
      return { interfererId: i.id, dB: null, reason: oobe ? 'oobe' : 'other' };
    }
    let lo = 0, hi = 120;
    if (ok(0)) hi = 0;
    while (hi - lo > 0.5) {
      const mid = (lo + hi) / 2;
      if (ok(mid)) hi = mid; else lo = mid;
    }
    return { interfererId: i.id, dB: hi, reason: null };
  });
}
