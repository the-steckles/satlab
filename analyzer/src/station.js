import { checkInput, mulberry32 } from './engine.js';
import { DC_BLOCK_LOSS_DB } from './settings.js';

const G = 1e9;
const cable = (id, name, gainDb, hz) => ({ id, kind: 'cable', name, gainDb, freq: { inHz: hz, outHz: hz }, specs: `${-gainDb} dB loss` });
const part = (id, kind, name, gainDb, inHz, outHz, specs) => ({ id, kind, name, gainDb, freq: { inHz, outHz }, specs });

// Totals close the loop at -25 dBm. The translator (-53 dB) and LNA (+54 dB) are tuned 3 and 1 dB off the nominal values.
export const CHAIN = [
  part('src', 'source', 'modem IF source', 0, 1.2 * G, 1.2 * G, '-25 dBm CW at 1.200 GHz'),
  cable('ifc1', 'IF cable', -3, 1.2 * G),
  part('upc', 'component', 'upconverter', 18, 1.2 * G, 14.25 * G, 'LO 13.05 GHz, +18 dB'),
  cable('cab1', 'cable to the HPA', -4, 14.25 * G),
  part('hpa', 'component', 'HPA', 60, 14.25 * G, 14.25 * G, '+60 dB, +46 dBm at the direct output (high power)'),
  part('cpl', 'coupler', 'HPA coupler', -40, 14.25 * G, 14.25 * G, 'sample port -40 dB'),
  cable('cab2', 'cable to the translator', -2, 14.25 * G),
  part('xlt', 'component', 'loop translator', -53, 14.25 * G, 11.95 * G, 'LO 2.3 GHz, -53 dB'),
  cable('cab3', 'cable to the LNA', -2, 11.95 * G),
  part('lci', 'coupler', 'LNA inject coupler', -30, 11.95 * G, 11.95 * G, 'coupling -30 dB'),
  part('lna', 'component', 'LNA', 54, 11.95 * G, 11.95 * G, '+54 dB, NF 1 dB, output noise -118 dBm/Hz'),
  cable('rxc', 'Rx cable', -10, 11.95 * G),
  part('dnc', 'component', 'downconverter', 15, 11.95 * G, 1.2 * G, 'LO 10.75 GHz, +15 dB'),
  cable('ifc2', 'IF return cable', -3, 1.2 * G),
  part('modem', 'component', 'modem IF input', 0, 1.2 * G, 1.2 * G, 'IF in'),
];

const LNA_NOISE_DBM_HZ = -118, DC_VOLTS = 15, DC_POINTS = ['lna:out', 'rxc:end', 'dnc:in'];

// Every point in chain order, with its healthy level. The coupler's sample port is a branch, but the path is linear after it.
const POINTS = [];
{
  let dbm = -25;
  for (const it of CHAIN) {
    const pt = (where, hz, danger) => POINTS.push({ id: `${it.id}:${where}`, itemId: it.id, where, dbm, hz, ...(danger && { danger }) });
    if (it.kind === 'source') pt('out', it.freq.outHz);
    else if (it.kind === 'cable') { dbm += it.gainDb; pt('end', it.freq.outHz); }
    else {
      pt('in', it.freq.inHz, it.id === 'cpl' ? 'hpa' : undefined);
      dbm += it.gainDb;
      if (it.id !== 'modem') pt('out', it.freq.outHz, it.id === 'hpa' ? 'hpa' : undefined);
    }
  }
}

export const TEST_POINTS = POINTS.map(({ id, itemId, where, danger }) => ({ id, itemId, where: where === 'end' ? 'cableEnd' : where, ...(danger && { danger }) }));

export const PICKS = [
  ...CHAIN.filter((it) => it.kind === 'cable').map(({ id, name }) => ({ id, name })),
  ...CHAIN.filter((it) => it.kind === 'component' && it.id !== 'modem').flatMap(({ id, name }) => [{ id, name }, { id: `${id}:connector`, name: `${name} input connector` }]),
];

export const expectedLevels = () => new Map(POINTS.map((p) => [p.id, p.dbm]));

const faultId = (f) => (f.kind === 'connector' ? `${f.itemId}:connector` : f.itemId);
const firstPoint = (f) => `${f.itemId}:${f.kind === 'cableLoss' ? 'end' : f.kind === 'lowGain' ? 'out' : 'in'}`;
const pointIndex = (id) => POINTS.findIndex((p) => p.id === id);

// Intermittent connector: alternate 0 / db, each state held 1.5-4 s, from the case seed alone.
function connectorOn(c, i, t) {
  const rand = mulberry32(c.seed + i * 7919);
  let on = rand() < 0.5, end = 0;
  for (;;) {
    end += 1.5 + 2.5 * rand();
    if (t < end) return on;
    on = !on;
  }
}

// Loss (dB) of every fault, per point; `always` holds connectors in their bad state (for hints).
function losses(c, t, always, faults = c.faults) {
  return POINTS.map((_, i) => faults.reduce((sum, f) => {
    const k = c.faults.indexOf(f);
    if (i < pointIndex(firstPoint(f))) return sum;
    return sum + (f.kind !== 'connector' || always || connectorOn(c, k, t) ? f.db : 0);
  }, 0));
}

export function connect(c, pointId, { dcBlock }, t) {
  const i = pointIndex(pointId), p = POINTS[i], loss = losses(c, t);
  const block = dcBlock ? DC_BLOCK_LOSS_DB : 0;
  const lna = pointIndex('lna:out');
  const input = { signals: [{ kind: 'cw', freqHz: p.hz, dbm: p.dbm - loss[i] - block }] };
  // The LNA's own gain loss does not touch its noise, so referring to the LNA output cancels it.
  if (i >= lna) input.extNoiseDbmHz = LNA_NOISE_DBM_HZ + (p.dbm - loss[i]) - (POINTS[lna].dbm - loss[lna]) - block;
  if (c.lnaType === 'dcOverCoax' && DC_POINTS.includes(pointId)) input.dcVolts = DC_VOLTS;
  return { input, damage: checkInput(input, { dcBlock }) };
}

// A reading is only trustworthy after at least one whole sweep since the last restart (connect, retune, setting change).
export const freshSweep = (sweepsDone) => sweepsDone > 0;

export function makeCase(template, rand) {
  const pool = [...template.faults];
  const faults = [];
  for (let n = template.pick ?? pool.length; n > 0; n--) {
    const { kind, itemId, dbMin, dbMax } = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    faults.push({ itemId, kind, db: Math.round((dbMin + rand() * (dbMax - dbMin)) * 10) / 10 });
  }
  const lnaType = template.lnaType === 'random' ? (rand() < 0.5 ? 'dcOverCoax' : 'separate') : template.lnaType ?? 'separate';
  return { id: template.id, faults, lnaType, showExpected: template.showExpected, seed: Math.floor(rand() * 2 ** 32) };
}

const IF_CABLE = { kind: 'cableLoss', itemId: 'ifc1', dbMin: 6, dbMax: 10 };
const UPC_GAIN = { kind: 'lowGain', itemId: 'upc', dbMin: 8, dbMax: 12 };
const XLT_CONN = { kind: 'connector', itemId: 'xlt', dbMin: 8, dbMax: 12 };
const RX_CABLE = { kind: 'cableLoss', itemId: 'rxc', dbMin: 6, dbMax: 10 };
const LNA_GAIN = { kind: 'lowGain', itemId: 'lna', dbMin: 8, dbMax: 12 };

export const CASES = [
  { id: 1, name: 'Weak signal', showExpected: true, faults: [IF_CABLE],
    text: 'The loopback signal comes back too weak. Probe along the path, log each level and compare it with Expected. The level drops where the fault is. Coupler ports read low by their coupling: add it back.' },
  { id: 2, name: 'Weak signal again', showExpected: true, faults: [UPC_GAIN],
    text: 'Weak again, with a different fault. Probe, log and compare. Remember to add the coupling back at a coupler port.' },
  { id: 3, name: 'Level jumps', showExpected: true, faults: [XLT_CONN],
    text: 'The level keeps jumping. Watch the trace live at each point and log what you see. Where does it start?' },
  { id: 4, name: 'No Expected column', showExpected: false, faults: [RX_CABLE], lnaType: 'dcOverCoax',
    text: 'Work the levels out from the part specs (hover over a part). Some cables carry power: hover the LNA before probing near it.' },
  { id: 5, name: 'Specs only', showExpected: false, faults: [LNA_GAIN], lnaType: 'separate',
    text: 'No Expected column. Find the fault from the part specs: hover over the parts.' },
  { id: 6, name: 'Two faults', showExpected: false, faults: [IF_CABLE, UPC_GAIN, XLT_CONN, RX_CABLE, LNA_GAIN], pick: 2, lnaType: 'random',
    text: 'Two faults at once, and the LNA may be powered over its cable. Find both and tick both.' },
];

const nameOf = (id) => CHAIN.find((it) => it.id === id).name;
const describe = (p) => (p.where === 'end' ? `the far end of the ${nameOf(p.itemId)}` : `the ${nameOf(p.itemId)}'s ${p.where === 'in' ? 'input' : 'output'}`);

export function checkAnswer(c, picked) {
  const names = c.faults.map(faultId);
  const correct = picked.filter((id) => names.includes(id)), wrong = picked.filter((id) => !names.includes(id));
  const done = names.every((id) => picked.includes(id));
  let hint = null;
  if (!done) {
    // Only faults not yet named, connectors held bad, so the first jump in (measured - expected) marks the next fault.
    const open = c.faults.filter((f) => !picked.includes(faultId(f)));
    const loss = losses(c, 0, true, open);
    const j = loss.findIndex((d, i) => i > 0 && Math.abs(d - loss[i - 1]) > 1);
    if (j > 0) hint = `Compare ${describe(POINTS[j - 1])} with ${describe(POINTS[j])}.`;
  }
  return { correct, wrong, hint, done };
}
