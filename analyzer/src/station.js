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
  part('upc', 'component', 'upconverter', 18, 1.2 * G, 14.25 * G, 'shifts the signal up in frequency, +18 dB'),
  cable('cab1', 'cable to the HPA', 36, 14.25 * G),
  part('hpa', 'component', 'HPA', 60, 14.25 * G, 14.25 * G, '+60 dB, +46 dBm at the direct output (high power)'),
  part('cpl', 'coupler', 'HPA coupler', -40, 14.25 * G, 14.25 * G, 'sample port -40 dB'),
  cable('cab2', 'cable to the translator', 18, 14.25 * G),
  part('xlt', 'component', 'loop translator', -53, 14.25 * G, 11.95 * G, 'turns the transmit signal around into the receive path and shifts the signal down in frequency, -53 dB'),
  cable('cab3', 'cable to the LNA', 20, 11.95 * G),
  part('lci', 'coupler', 'LNA inject coupler', -30, 11.95 * G, 11.95 * G, 'coupling -30 dB'),
  part('lna', 'component', 'LNA', 54, 11.95 * G, 11.95 * G, '+54 dB, NF 1 dB, output noise -118 dBm/Hz'),
  tee('rxt', 'LNA end'),
  cable('rxc', 'Rx cable', 100, 11.95 * G),
  tee('rxt2', 'downconverter end'),
  part('dnc', 'component', 'downconverter', 15, 11.95 * G, 1.2 * G, 'shifts the signal down in frequency, +15 dB'),
  cable('ifc2', 'IF return cable', 100, 1.2 * G),
  part('modem', 'component', 'modem IF input', 0, 1.2 * G, 1.2 * G, 'IF in'),
];

const LNA_NOISE_DBM_HZ = -118, DC_VOLTS = 15, OPEN_POINTS = ['lna:out', 'rxc:end', 'dnc:in'];
const OPEN_NOTE = 'The line is open, so the LNA has no power. Read the two test tees, with the DC block in, instead';
export const INPUT_NOTE = 'Input port: only noise here. Read the cable end that feeds the part';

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

// hidden: the coupler's input sits on the 40 W line beside the ⚠ HPA output, and as an input port it could only ever show the noise floor, so it isn't drawn.
export const TEST_POINTS = POINTS.map(({ id, itemId, where, danger }) => ({ id, itemId, where: where === 'end' ? 'cableEnd' : where, ...(danger && { danger }), ...(id === 'cpl:in' && { hidden: true }) }));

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

// A tone's top is about one Res BW wide, so the peak may sit up to half a Res BW (at least 2 points) off the expected frequency.
export function readingProblem({ overload, uncal, toneDbm, floorDbm, peakHz, expectHz, binHz, rbwHz = 0 }) {
  if (overload) return 'IF OVERLOAD: raise the Ref Level until the warning clears (raising the Ref Level raises the attenuation).';
  if (uncal) return 'MEAS UNCAL: set Sweep Time back to Auto.';
  if (Math.abs(peakHz - expectHz) > Math.max(2 * binHz, rbwHz / 2) || toneDbm - floorDbm < 10) return 'Tone not found above the noise floor: narrow the Span or Res BW.';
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
    const { kind, itemIds, dbMin, dbMax } = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    // Each variant picks the faulty part, never one that already has a fault.
    const free = itemIds.filter((id) => !faults.some((f) => f.itemId === id));
    faults.push({ itemId: free[Math.floor(rand() * free.length)], kind, db: Math.round((dbMin + rand() * (dbMax - dbMin)) * 10) / 10 });
  }
  const lnaType = template.lnaType === 'random' ? (rand() < 0.5 ? 'dcOverCoax' : 'separate') : template.lnaType ?? 'separate';
  return { id: template.id, faults, lnaType, showExpected: template.showExpected, seed: Math.floor(rand() * 2 ** 32) };
}

// The parts each fault kind can land on. New variant picks one at random.
const CABLES = CHAIN.filter((it) => it.kind === 'cable').map((it) => it.id);
const COMPONENTS = CHAIN.filter((it) => it.kind === 'component' && it.id !== 'modem').map((it) => it.id);
// Large enough that turning the HPA up a little could not hide it.
const CABLE_LOSS = { kind: 'cableLoss', itemIds: CABLES, dbMin: 15, dbMax: 20 };
const BAD_CONNECTOR = { kind: 'connector', itemIds: COMPONENTS, dbMin: 8, dbMax: 12 };
const RX_CABLE = { kind: 'cableLoss', itemIds: ['rxc'], dbMin: 6, dbMax: 10 }; // case 4 is about the DC-carrying Rx cable
const LOW_GAIN = { kind: 'lowGain', itemIds: COMPONENTS, dbMin: 8, dbMax: 12 };
const LOW_GAIN_NOT_HPA = { ...LOW_GAIN, itemIds: COMPONENTS.filter((id) => id !== 'hpa') }; // case 2 already has the weak HPA

// Concept tags for HOWTO, walked before the cases. Update them with that text.
export const HOWTO_TAGS = { introduces: ['cable-loss', 'dc-block'], uses: ['noise-floor', 'peak-search', 'test-tone', 'coupler', 'ref-level-offset', 'power-db'] };
// How to work a case, at the top of the Station's card, as labelled parts.
export const HOWTO = [
  { label: 'Diagram', text: 'The station diagram, at the top of the page, shows the transmit (Tx) path on the top row and the receive (Rx) path on the bottom row. The loop translator, at the right end, turns the transmit signal around into the receive path, so the station can test itself. Antenna / load marks where the transmit path would go to the dish, and here a load takes the power. Feed marks where the dish would bring signals into the receive path. IF means intermediate frequency, the lower frequency between the modem and the RF parts. CW means continuous wave, a single steady tone.' },
  { label: 'Connecting', text: 'Click a ○ test point on the station diagram to connect the analyzer there. A ⚠ point would damage the analyzer. A ○ test point turns green once you log a reading at that test point. An input port has no signal coming out of the input port, so the analyzer shows only the noise floor there. To read what reaches a part, connect to the end of the cable that feeds the part. A test tee, on the Rx cable, has a test port 20 dB below the line, and the main line passes straight through.' },
  { label: 'Cable loss', text: 'A cable’s loss is the cable’s length in feet, divided by 100, times the loss per 100 ft at the frequency the cable carries. For example, 36 ft at 14.25 GHz loses 36 ÷ 100 × 11.1 = 4.0 dB.' },
  { label: 'Logging', text: 'Find the tone, then press the Log reading button, above the reading log. Log reading runs a peak search and logs the tone’s level. A range such as −99.3 … −95.1 in the Read column means the reading wobbled from sweep to sweep.' },
  { label: 'DC', text: 'A DC block passes the signal and stops DC, at a cost of 0.5 dB. To read DC volts, turn on the Meter button, in the bar under the station diagram, then click a ○. The meter reads DC volts without connecting the analyzer. Tick DC block, next to the Meter button, before you connect to a line that carries DC.' },
  { label: 'Strong points', text: 'Points near the HPA are strong, up to about +6 dBm, so raise the Ref Level to about +10 dBm there before you log. The Ref Lvl Offset softkey, in the AMPTD menu, adds a known loss back, such as a coupler’s 40 dB, when you want the real line level. The offset only relabels the screen, so with a 40 dB offset on, raise the Ref Level to about +50 dBm on screen at those points.' },
  { label: 'Answering', text: 'To answer, turn on the Mark fault button, next to the Meter button. Then click each faulty part on the station diagram. To mark a bad input connector, click the part’s ○ input point instead. A marked part gets a red outline, and a second click unmarks the part. On a phone, tap the part’s name in the list instead. Then press Check, next to the Mark fault button. The result shows under this card.' },
];

export const CASES = [
  // introduces and uses: concept ids from lib/concepts.js, walked by lib/concepts.test.js after the Learn steps and HOWTO_TAGS.
  { id: 1, name: 'Weak signal', showExpected: true, autoTune: true, faults: [CABLE_LOSS], introduces: ['loopback'], uses: ['test-tone', 'power-db'],
    what: 'The loopback signal is a test tone that the station sends out through the transmit path, the top row of the station diagram, and back through the receive path, the bottom row. The loopback signal comes back too weak. The Station starts from preset, with no Ref Lvl Offset.',
    do: 'First open How to work a case, just above this text, to learn the Station’s controls. Then probe along the path and log each level. Compare each reading with the Expected column in the reading log. If Log reading says the tone was not found at a point close to the noise floor, narrow the Res BW to about 300 Hz or less, until the tone stands clear of the noise floor.',
    see: 'The level drops where the fault is. On the level plot, next to the reading log, an orange dot marks a reading more than 3 dB below Expected. Expected already allows for coupler and tee ports, so compare readings as they are.', },
  { id: 2, name: 'Weak signal again', showExpected: true, autoTune: true, askHpa: true, faults: [LOW_GAIN], introduces: [], uses: ['hpa', 'coupler', 'gain', 'ref-level-offset'],
    what: 'Weak again, with a different kind of fault. The HPA output is too hot to connect to, so work from the coupler sample port. A Ref Lvl Offset only relabels the screen: turning on a 40 dB offset moves the Ref Level label from +10 to +50 dBm by itself.',
    do: 'Probe, log and compare with Expected. Points near the HPA can overload the analyzer at preset, so raise the Ref Level to about +10 dBm there first. Also report the HPA output in the HPA output box, under this card. The box has its own check, separate from Case solved. After the sample port and the cable after it, set the Ref Lvl Offset back to 0 dB and the Ref Level back to 0 dBm.', },
  { id: 3, name: 'Level jumps', showExpected: true, faults: [BAD_CONNECTOR], introduces: [], uses: ['trace', 'gain'],
    what: 'The level keeps jumping. From this case on, connecting no longer tunes the analyzer for you.',
    do: 'Hover over or tap a part to see the part’s specs and frequencies in the bar under the station diagram. Set the Span first, for example to 1 MHz, then the Center, because at full span the center can’t move. Watch the trace live at each point and log each point several times. Find the first part whose output jumps while the cable end feeding the part is steady. For the HPA, the sample port stands in for the HPA’s output. Mark that part’s input connector: turn on the Mark fault button and click the part’s ○ input point.',
    see: 'A level that jumps points to a loose connector. A level that is steadily low points to a weak part. The reading log keeps the lowest and highest reading at each point.', },
  { id: 4, name: 'No Expected column', showExpected: false, faults: [RX_CABLE], lnaType: 'dcOverCoax', introduces: [], uses: ['lna', 'dc-block', 'cable-loss'],
    what: 'No Expected column: work the levels out from the part specs. This LNA gets 15 V DC up the Rx cable. Connecting at the LNA output, the Rx cable far end or the downconverter input breaks the Rx cable, and with it the LNA’s DC.',
    do: 'Instead, compare the two test tees on the Rx cable, with the DC block in. The Meter button shows where DC is. Type your expected level for each logged point into the Expected column of the reading log. The loop signal enters the receive path through the inject coupler’s −30 dB port, so count that 30 dB. Tune as in case 3.',
    see: 'The level plot draws your expected levels as a line.', },
  { id: 5, name: 'Specs only', showExpected: false, faults: [LOW_GAIN_NOT_HPA], lnaType: 'separate', introduces: [], uses: ['gain', 'cable-loss'],
    what: 'No Expected column.',
    do: 'Work out the levels from the part specs and type them into the Expected column, as in case 4. Tune as in case 3.', },
  { id: 6, name: 'Two faults', showExpected: false, faults: [CABLE_LOSS, LOW_GAIN, BAD_CONNECTOR], pick: 2, lnaType: 'random', introduces: [], uses: ['lna'], // CABLE_LOSS already covers the Rx cable
    what: 'Two faults at once, and the LNA may be powered over its cable.',
    do: 'Hover over the LNA: the LNA’s specs say how the LNA is powered, or use the Meter. With two faults, compare how much each part changes the level, the step from the part’s input cable to the part’s output, rather than each level against Expected. Find both faults and mark both faults. Tune as in case 3, and type your expected levels into the Expected column, as in case 4.', },
];

// One log row per test point keeps the lowest and highest reading. A new offset or Res BW starts the row again,
// so min and max never mix offsets, or a noise-lifted wide-RBW reading with a narrow one (which would look like a jump).
export function addReading(log, { id, dbm, off, rbwHz }) {
  const r = log.find((x) => x.id === id);
  if (r && r.off === off && r.rbwHz === rbwHz) { r.min = Math.min(r.min, dbm); r.max = Math.max(r.max, dbm); }
  else if (r) Object.assign(r, { min: dbm, max: dbm, off, rbwHz });
  else log.push({ id, min: dbm, max: dbm, off, rbwHz });
}

export function checkAnswer(c, picked, loggedIds = []) {
  const names = c.faults.map(faultId);
  const correct = picked.filter((id) => names.includes(id)), wrong = picked.filter((id) => !names.includes(id));
  const done = !wrong.length && names.every((id) => picked.includes(id)); // marking every part is no answer
  let hint = null;
  // With every real fault already marked, the only thing to do is unmark the extras, so no hint sends the learner off to log more.
  if (wrong.length && !names.every((id) => picked.includes(id))) {
    // Faults not yet named, connectors held bad: a jump in (faulty - expected) between logged neighbours brackets one.
    const loss = losses(c, 0, true, c.faults.filter((f) => !picked.includes(faultId(f))));
    const logged = loggedIds.map(pointIndex).sort((a, b) => a - b);
    const k = logged.findIndex((j, n) => n > 0 && Math.abs(loss[j] - loss[logged[n - 1]]) > 1);
    hint = k > 0 ? `Your log changes between ${pointLabel(POINTS[logged[k - 1]].id)} and ${pointLabel(POINTS[logged[k]].id)}: look between those two points.` : 'Log more points along the path.';
    // The right part marked as the wrong kind of fault is the likeliest slip, so say exactly what to mark instead.
    const near = wrong.map((id) => c.faults.find((f) => f.itemId === id.split(':')[0] && !picked.includes(faultId(f)))).filter(Boolean);
    if (near.length) hint = near.map((f) => {
      const n = CHAIN.find((it) => it.id === f.itemId).name;
      return f.kind === 'connector'
        ? `The fault is at the ${n}, but the ${n} itself is not faulty. Mark the ${n}’s input connector instead: click the ${n}’s ○ input point.`
        : `The ${n}’s input connector is fine, but the ${n} itself is faulty. Mark the ${n} itself instead: click the ${n}’s box.`;
    }).join(' ');
  }
  return { correct, wrong, hint, done };
}
