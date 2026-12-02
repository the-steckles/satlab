import { checkInput, mulberry32 } from './engine.js';
import { DC_BLOCK_LOSS_DB } from './settings.js';

const G = 1e9;
// One coax type throughout. Its loss rises with frequency, so the learner looks up the row for the frequency a cable carries.
const COAX_DB_PER_100FT = [[1.2 * G, 3.0], [11.95 * G, 10.0], [14.25 * G, 11.1]];
const COAX_SPEC = `loss per 100 ft: ${COAX_DB_PER_100FT.map(([hz, db]) => `${db.toFixed(1)} dB at ${hz / G} GHz`).join(', ')}`;
const cable = (id, name, ft, hz) => {
  const gainDb = -Math.round(ft * COAX_DB_PER_100FT.find(([f]) => f === hz)[1] / 10) / 10; // the spec sheet's 0.1 dB
  return { id, kind: 'cable', name, gainDb, freq: { inHz: hz, outHz: hz }, specs: `${ft} ft of coax, ${COAX_SPEC}` };
};
const part = (id, kind, name, gainDb, inHz, outHz, specs) => ({ id, kind, name, gainDb, freq: { inHz, outHz }, specs });
// A tee at each end of the Rx cable: with the line live, only the two tee ports tell a cable loss from a weak downconverter.
const tee = (id, end) => ({ id, kind: 'tee', name: `Rx line test tee (${end})`, end, gainDb: 0, coupling: -20, freq: { inHz: 11.95 * G, outHz: 11.95 * G }, specs: 'test port -20 dB, main line passes through' });

// Totals close the loop at -25 dBm. The translator (-53 dB) and LNA (+54 dB) are tuned 3 and 1 dB off the nominal values.
export const CHAIN = [
  part('src', 'source', 'modem IF source', 0, 1.2 * G, 1.2 * G, '-25 dBm CW at 1.200 GHz'),
  cable('ifc1', 'IF cable', 100, 1.2 * G),
  part('upc', 'component', 'upconverter', 18, 1.2 * G, 14.25 * G, 'LO 13.05 GHz, +18 dB'),
  cable('cab1', 'cable to the HPA', 36, 14.25 * G),
  part('hpa', 'component', 'HPA', 60, 14.25 * G, 14.25 * G, '+60 dB, +46 dBm at the direct output (high power)'),
  part('cpl', 'coupler', 'HPA coupler', -40, 14.25 * G, 14.25 * G, 'sample port -40 dB'),
  cable('cab2', 'cable to the translator', 18, 14.25 * G),
  part('xlt', 'component', 'loop translator', -53, 14.25 * G, 11.95 * G, 'LO 2.3 GHz, -53 dB'),
  cable('cab3', 'cable to the LNA', 20, 11.95 * G),
  part('lci', 'coupler', 'LNA inject coupler', -30, 11.95 * G, 11.95 * G, 'coupling -30 dB'),
  part('lna', 'component', 'LNA', 54, 11.95 * G, 11.95 * G, '+54 dB, NF 1 dB, output noise -118 dBm/Hz'),
  tee('rxt', 'LNA end'),
  cable('rxc', 'Rx cable', 100, 11.95 * G),
  tee('rxt2', 'downconverter end'),
  part('dnc', 'component', 'downconverter', 15, 11.95 * G, 1.2 * G, 'LO 10.75 GHz, +15 dB'),
  cable('ifc2', 'IF return cable', 100, 1.2 * G),
  part('modem', 'component', 'modem IF input', 0, 1.2 * G, 1.2 * G, 'IF in'),
];

const LNA_NOISE_DBM_HZ = -118, DC_VOLTS = 15, OPEN_POINTS = ['lna:out', 'rxc:end', 'dnc:in'];
const OPEN_NOTE = 'The line is open, so the LNA has no power';
export const INPUT_NOTE = 'An input port has no signal coming out of it. Measure the cable end or output that feeds it';

// Every point in chain order, with its healthy level. The coupler's sample port is a branch, but the path is linear after it.
const POINTS = [];
{
  let dbm = -25;
  for (const it of CHAIN) {
    const pt = (where, hz, danger) => POINTS.push({ id: `${it.id}:${where}`, itemId: it.id, where, dbm, hz, ...(danger && { danger }) });
    if (it.kind === 'source') pt('out', it.freq.outHz);
    else if (it.kind === 'tee') { dbm += it.coupling; pt('out', it.freq.outHz); dbm -= it.coupling; }
    else if (it.kind === 'cable') { dbm += it.gainDb; pt('end', it.freq.outHz); }
    else {
      pt('in', it.freq.inHz);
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

// Plot data in chain order, offsets taken out: the Expected column when the case shows it, else the learner's typed levels.
export function levelPlotPoints(c, log, typedExpected) {
  const levels = c.showExpected ? expectedLevels() : typedExpected;
  const order = (rows) => rows.sort((a, b) => pointIndex(a.id) - pointIndex(b.id));
  return {
    expected: POINTS.filter((p) => levels.has(p.id)).map((p) => ({ id: p.id, dbm: levels.get(p.id) })),
    measured: order(log.map((r) => ({ id: r.id, min: r.min - r.off, max: r.max - r.off }))),
  };
}

const WHERE = { in: 'input', out: 'output', end: 'far end' };
const LABELS = { 'cpl:out': 'HPA coupler sample port', 'lci:in': 'LNA inject port', 'lci:out': 'Inject coupler to LNA', 'rxt:out': 'LNA-end test tee port', 'rxt2:out': 'Downconverter-end test tee port', 'modem:in': 'Modem IF input' };
export function pointLabel(id) {
  if (LABELS[id]) return LABELS[id];
  const [itemId, where] = id.split(':'), name = CHAIN.find((it) => it.id === itemId).name;
  return `${name[0].toUpperCase()}${name.slice(1)} ${WHERE[where]}`;
}

const faultId = (f) => (f.kind === 'connector' ? `${f.itemId}:connector` : f.itemId);
// A bad input connector is unmated while the analyzer reads the cable end, so it first shows at the part's output.
const firstPoint = (f) => `${f.itemId}:${f.kind === 'cableLoss' ? 'end' : 'out'}`;
export const isInputPort = (pointId) => pointId.endsWith(':in');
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

// The downconverter's bias tee feeds 15 V up the Rx cable, so the DC sits on the whole connected line.
export const meterVolts = (c, pointId) => (c.lnaType === 'dcOverCoax' && [...OPEN_POINTS, 'rxt:out', 'rxt2:out'].includes(pointId) ? DC_VOLTS : 0);

export function connect(c, pointId, { dcBlock }, t) {
  if (c.lnaType === 'dcOverCoax' && OPEN_POINTS.includes(pointId)) {
    // Probing here opens the line: the LNA loses power, and only the bias tee side still has DC.
    const input = { signals: [], ...(pointId === 'dnc:in' && { dcVolts: DC_VOLTS }) };
    return { input, damage: checkInput(input, { dcBlock }), note: OPEN_NOTE };
  }
  if (isInputPort(pointId)) {
    const input = { signals: [], dcVolts: meterVolts(c, pointId) };
    return { input, damage: checkInput(input, { dcBlock }), note: INPUT_NOTE };
  }
  const i = pointIndex(pointId), p = POINTS[i], loss = losses(c, t);
  const block = dcBlock ? DC_BLOCK_LOSS_DB : 0;
  const lna = pointIndex('lna:out');
  const input = { signals: [{ kind: 'cw', freqHz: p.hz, dbm: p.dbm - loss[i] - block }] };
  // A low-gain LNA (same NF) puts out less noise by its gain loss; faults before the LNA leave its noise alone.
  const lnaFault = c.faults.reduce((sum, f) => sum + (f.itemId === 'lna' && f.kind === 'lowGain' ? f.db : 0), 0);
  if (i >= lna) input.extNoiseDbmHz = LNA_NOISE_DBM_HZ - lnaFault + (p.dbm - loss[i]) - (POINTS[lna].dbm - loss[lna]) - block;
  input.dcVolts = meterVolts(c, pointId);
  return { input, damage: checkInput(input, { dcBlock }) };
}

export function readingProblem({ overload, uncal, toneDbm, floorDbm, peakHz, expectHz, binHz }) {
  if (overload || uncal) return 'Clear OVERLOAD/UNCAL first.';
  if (Math.abs(peakHz - expectHz) > 2 * binHz || toneDbm - floorDbm < 10) return 'Tone not found above the noise floor: narrow the span or RBW.';
  return null;
}

export const hpaOutputDbm = (c) => { const i = pointIndex('hpa:out'); return POINTS[i].dbm - losses(c, 0, true)[i]; };
export const checkHpa = (c, dbm) => Math.abs(dbm - hpaOutputDbm(c)) <= 1;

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

// Large enough that turning the HPA up a little could not hide it.
const IF_CABLE = { kind: 'cableLoss', itemId: 'ifc1', dbMin: 15, dbMax: 20 };
const UPC_GAIN = { kind: 'lowGain', itemId: 'upc', dbMin: 8, dbMax: 12 };
const XLT_CONN = { kind: 'connector', itemId: 'xlt', dbMin: 8, dbMax: 12 };
const RX_CABLE = { kind: 'cableLoss', itemId: 'rxc', dbMin: 6, dbMax: 10 };
const LNA_GAIN = { kind: 'lowGain', itemId: 'lna', dbMin: 8, dbMax: 12 };

export const CASES = [
  { id: 1, name: 'Weak signal', showExpected: true, autoTune: true, faults: [IF_CABLE],
    text: 'The loopback signal comes back too weak. Probe along the path and log each level. Compare each reading with the Expected column in the reading log to the right. The level drops where the fault is. Expected already allows for coupler and tee ports, so compare readings as they are.' },
  { id: 2, name: 'Weak signal again', showExpected: true, autoTune: true, askHpa: true, faults: [UPC_GAIN],
    text: 'Weak again, with a different fault. Probe, log and compare with Expected. Also report the HPA output in the box below. The HPA output is too hot to connect to, so work from the coupler sample port.' },
  { id: 3, name: 'Level jumps', showExpected: true, faults: [XLT_CONN],
    text: 'The level keeps jumping. Watch the trace live at each point and log it several times: the log keeps the lowest and highest reading. Where does it start?' },
  { id: 4, name: 'No Expected column', showExpected: false, faults: [RX_CABLE], lnaType: 'dcOverCoax',
    text: 'No Expected column: work the levels out from the part specs. This LNA gets 15 V DC up the Rx cable, so opening that cable unpowers the LNA. Instead, compare the two test tees on the Rx cable, with the DC block in. The Meter button, in the bar under the station diagram, shows where DC is.' },
  { id: 5, name: 'Specs only', showExpected: false, faults: [LNA_GAIN], lnaType: 'separate',
    text: 'No Expected column. Find the fault from the part specs: hover over the parts.' },
  { id: 6, name: 'Two faults', showExpected: false, faults: [IF_CABLE, UPC_GAIN, XLT_CONN, RX_CABLE, LNA_GAIN], pick: 2, lnaType: 'random',
    text: 'Two faults at once, and the LNA may be powered over its cable. Find both and tick both.' },
];

export function checkAnswer(c, picked, loggedIds = []) {
  const names = c.faults.map(faultId);
  const correct = picked.filter((id) => names.includes(id)), wrong = picked.filter((id) => !names.includes(id));
  const done = names.every((id) => picked.includes(id));
  let hint = null;
  if (wrong.length) {
    // Faults not yet named, connectors held bad: a jump in (faulty - expected) between logged neighbours brackets one.
    const loss = losses(c, 0, true, c.faults.filter((f) => !picked.includes(faultId(f))));
    const logged = loggedIds.map(pointIndex).sort((a, b) => a - b);
    const k = logged.findIndex((j, n) => n > 0 && Math.abs(loss[j] - loss[logged[n - 1]]) > 1);
    hint = k > 0 ? `Your log changes between ${pointLabel(POINTS[logged[k - 1]].id)} and ${pointLabel(POINTS[logged[k]].id)}: look between them.` : 'Log more points along the path.';
  }
  return { correct, wrong, hint, done };
}
