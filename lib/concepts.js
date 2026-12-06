// Every concept the suite teaches, and the check that each one is introduced before it is used.
// Design: docs/superpowers/specs/2026-12-03-part3-audience-rework-design.md (Concept map).
import { TERMS } from './suite.js';

// A concept that is also a glossary term takes the term's name and definition, so the two always agree.
// A concept with a close but different glossary term names it in seeAlso, so whoever edits one sees the other.
const fromTerm = (term) => ({ name: term, term, def: TERMS[term] });

const floor = (name, def) => ({ name, def, floor: true });

export const CONCEPTS = {
  // The floor: what a learner knows on arrival at lab 1.
  frequency: floor('Frequency', 'How many times a second a signal repeats, in Hz, kHz, MHz or GHz.'),
  'power-db': floor('Power in dB and dBm', 'Power written in decibels: dB for a ratio, and dBm for a level compared with 1 milliwatt.'),
  signal: floor('Signal', 'Power sent on purpose to carry something, such as a tone or data.'),
  noise: floor('Noise', 'Random power that every circuit and every warm object makes, which hides weak signals.'),
  'satellite-relay': floor('Satellites relay signals', 'A satellite receives signals from one ground station and sends the signals back down to others.'),

  // Lab 1, Spectrum Analyzer Lab.
  spectrum: { name: 'Spectrum', def: 'A plot of power against frequency.' },
  trace: { name: 'Trace', def: 'The line an analyzer draws across its screen, showing the power the analyzer measured at each frequency.' },
  'test-tone': { name: 'Test tone', def: 'A single steady frequency used to test equipment, drawn as a spike on the analyzer screen.', seeAlso: 'CW' },
  'noise-floor': { name: 'Noise floor', def: 'The ragged band of noise along the bottom of the analyzer screen. A signal weaker than the noise floor cannot be seen.', seeAlso: 'DANL' },
  marker: fromTerm('Marker'),
  'peak-search': { name: 'Peak search', def: 'The PEAK key, which puts a marker on the highest point of the trace.' },
  'center-frequency': { name: 'Center frequency', def: 'The frequency at the vertical center line of the analyzer screen.' },
  filter: { name: 'Filter', def: 'A part that passes a band of frequencies and blocks the frequencies outside that band.' },
  span: fromTerm('Span'),
  rbw: fromTerm('RBW'),
  'auto-setting': { name: 'Auto setting', def: 'A setting the analyzer chooses by itself to suit the other settings.' },
  'reference-level': fromTerm('Reference level'),
  attenuation: fromTerm('Attenuation'),
  mixer: { name: 'Mixer', def: 'A part that multiplies a signal by a steady local signal to move the signal to new frequencies. The analyzer’s first stage is one, and every mixer distorts when the signal reaching the mixer is too strong.' },
  overload: fromTerm('Overload'),
  'manual-setting': { name: 'Manual setting', def: 'A setting taken off Auto, marked with a # sign on the analyzer screen.' },
  intermodulation: { name: 'Intermodulation', def: 'False tones an overdriven mixer or amplifier makes from two or more real signals.', seeAlso: 'IM3' },
  gain: { name: 'Gain', def: 'How many dB stronger an amplifier makes a signal.' },
  'noise-figure': fromTerm('Noise figure'),
  preamp: fromTerm('Preamp'),
  'sweep-time': fromTerm('Sweep time'),
  'next-peak': { name: 'Next peak', def: 'The Next Peak, Next Pk Left and Next Pk Right softkeys, which move a marker from one peak to another.' },
  uncal: fromTerm('UNCAL'),
  vbw: fromTerm('VBW'),
  detector: fromTerm('Detector'),
  'display-point': { name: 'Display point', def: 'One of the 1001 points the analyzer draws across the screen, each covering a slice of the span.' },
  'log-power-average': { name: 'Log and power averaging', def: 'Averaging in dB reads the noise floor about 2.5 dB lower than averaging in power, which gives the true noise power.' },
  'db-per-div': { name: 'dB per division', def: 'How many dB separate two neighboring horizontal lines on the analyzer screen.' },
  burst: { name: 'Burst', def: 'A signal that is on only for short moments.' },
  'trace-mode': { name: 'Trace mode', def: 'How a trace is drawn on each sweep, such as Clear/Write, which redraws the trace every sweep.' },
  'max-hold': fromTerm('Max hold'),
  'delta-marker': { name: 'Delta marker', def: 'A marker that reads the difference in frequency and level from a reference point.' },
  'noise-marker': fromTerm('Noise marker'),
  'step-keys': { name: 'Step keys', def: 'The ▲ and ▼ keys below the knob, which move a setting in big steps while the knob makes fine ones.' },
  carrier: { name: 'Carrier', def: 'A signal that carries data.' },
  'symbol-rate': fromTerm('Symbol rate'),
  'roll-off': { name: 'Roll-off', def: 'How much a carrier’s transmit filter widens the carrier beyond its symbol rate, such as 20%.' },
  'channel-power': fromTerm('Channel power'),
  'occupied-bandwidth': { name: 'Occupied bandwidth', def: 'The full width a carrier fills, the symbol rate times 1 plus the roll-off, which must stay clear of other carriers.' },
  '3db-bandwidth': { name: '3 dB bandwidth', def: 'The width between the two points 3 dB below a carrier’s flat top, equal to the symbol rate. Also called the noise bandwidth or effective bandwidth.' },
  cn: fromTerm('C/N'),
  fft: fromTerm('FFT analysis'),
  'start-stop': { name: 'Start and stop frequency', def: 'The frequencies at the left and right edges of the analyzer screen.' },
  'trace-average': { name: 'Trace averaging', def: 'A trace mode that averages a set number of sweeps, which can then be frozen with View for comparison.' },
  lna: fromTerm('LNA'),
  hpa: fromTerm('HPA'),
  coupler: fromTerm('Coupler'),
  'dc-block': fromTerm('DC block'),
  'ref-level-offset': { name: 'Reference level offset', def: 'A setting that adds a known loss back to every reading, so the analyzer shows the real level on the line.' },
  'cable-loss': { name: 'Cable loss', def: 'The power a cable loses, which grows with the cable’s length and with the frequency the cable carries.' },
  loopback: { name: 'Loopback', def: 'A test tone a station sends out through its transmit path and back through its receive path.' },

  // Lab 2, Peaker.
  beacon: fromTerm('Beacon'),
  'geostationary-orbit': { name: 'Geostationary orbit', def: 'An orbit about 36,000 km above the equator, where a satellite circles the Earth once a day and so stays over one spot in the sky.' },
  'look-angles': { name: 'Look angles', def: 'The azimuth and elevation a dish must point to, to face a satellite from the dish’s own location.' },
  'antenna-gain': { name: 'Antenna gain', def: 'How many dB stronger a dish makes a signal that arrives from straight ahead, compared with an antenna that picks up every direction equally.', seeAlso: 'dBi' },
  beamwidth: { name: 'Beamwidth', def: 'The angle across a dish’s main lobe, between the two points where the received power has fallen 3 dB.' },
  'main-lobe': { name: 'Main lobe', def: 'The strongest and widest beam of an antenna’s pattern, which points straight out from the dish.' },
  'pointing-loss': { name: 'Pointing loss', def: 'The dB of signal a dish loses when the dish points away from the center of the main lobe.' },
  peaking: { name: 'Peaking', def: 'Moving a dish in small steps, one axis at a time, until the received signal is at its strongest.' },
  'side-lobe': fromTerm('Side lobe'),
  'auto-peak': { name: 'Auto-peak', def: 'A button that peaks the dish by itself, by trying small moves and keeping the moves that raise the signal.' },
  'inclined-orbit': { name: 'Inclined orbit', def: 'A geostationary orbit that has tilted over the years, so the satellite traces a narrow figure-8 in the sky each day.' },
  'program-track': { name: 'Program track', def: 'A tracking method that points the dish along the satellite’s predicted path.' },
  'step-track': fromTerm('Step-track'),

  // Lab 3, Mixer Lab.
  'frequency-conversion': { name: 'Frequency conversion', def: 'Moving a signal to another frequency, such as moving a 4 GHz carrier down to L-band for a modem.' },
  'l-band': fromTerm('L-band'),
  lo: fromTerm('LO'),
  'sum-difference': { name: 'Sum and difference', def: 'The two main products a mixer makes from an input and the LO, one at the sum of the two frequencies and one at the difference.' },
  'conversion-loss': { name: 'Conversion loss', def: 'How many dB weaker the wanted product comes out of a mixer than the input went in.' },
  spur: { name: 'Spur', def: 'Any product a mixer makes other than the wanted product, an unwanted signal.' },
  dbc: fromTerm('dBc'),
  if: fromTerm('IF'),
  image: { name: 'Image', def: 'A signal as far from the LO on the other side as the wanted input, which the mixer moves onto the same output frequency as the wanted input.' },
  'lo-leakage': { name: 'LO leakage', def: 'Some of the LO that leaks through a mixer to the output, as a line at the LO frequency.' },
  'balanced-mixer': { name: 'Balanced mixer', def: 'A mixer with matched diodes whose LO currents cancel at the output, so less LO leaks through.' },
  'two-tone-test': { name: 'Two-tone test', def: 'A test that measures intermodulation with two equal tones close together.' },
  ip3: fromTerm('IP3'),
  compression: fromTerm('Compression'),
  p1db: fromTerm('P1dB'),
  saturation: fromTerm('Saturation'),
  'lo-drive': { name: 'LO drive', def: 'The level of the LO reaching a diode mixer, which must be strong enough to switch the diodes fully on and off.' },
  'high-side-lo': { name: 'High-side LO', def: 'An LO set above the input frequency, so the wanted product is the LO minus the input.' },
  'spectral-inversion': fromTerm('Spectral inversion'),
  lnb: fromTerm('LNB'),
  'image-filter': { name: 'Image filter', def: 'A filter before the mixer that stops the image while the image is still at a different frequency from the carrier.' },
  buc: fromTerm('BUC'),
  'insertion-loss': { name: 'Insertion loss', def: 'The loss a filter adds inside the filter’s passband, the band the filter passes.' },
  transponder: fromTerm('Transponder'),
  twta: fromTerm('TWTA'),
  backoff: { name: 'Backoff', def: 'Running an amplifier below saturation on purpose, so the amplifier is more linear and adds less intermodulation.', seeAlso: 'IBO' },
  'c-n-i': fromTerm('C/(N+I)'),
  'link-margin': { name: 'Link margin', def: 'How many dB a carrier’s C/(N+I) sits above the value the carrier’s MODCOD needs, such as the Need column on the C-band site or Needed in the Link Budget Lab.' },
  'lock-state': { name: 'Lock state', def: 'How well a receiver holds a carrier, from the carrier’s margin: Locked, Marginal, still locked onto the carrier while the receiver’s error correction fails, or Lost, when C/(N+I) itself falls below −3 dB.' },
  desensitization: fromTerm('Desensitization'),
  tsys: fromTerm('Tsys'), // Tsys, system noise temperature
  'spectral-regrowth': fromTerm('Spectral regrowth'),
  'out-of-band-emission': fromTerm('Out-of-band emission'),
  'radar-time-states': { name: 'Radar time states', def: 'The three states a sweeping radar puts a site in: between pulses, during a side-lobe pulse, and during a main-beam pulse.' },
  'duty-cycle': fromTerm('Duty cycle'),

  // Lab 4, Link Budget Lab.
  'link-budget': { name: 'Link budget', def: 'Every gain and loss from the transmitter to the receiver, added in dB, to find whether the carrier arrives far enough above the receiver’s noise.' },
  dbw: fromTerm('dBW'),
  eirp: fromTerm('EIRP'),
  'free-space-path-loss': { name: 'Free-space path loss', def: 'The spreading of the power over distance, which nothing absorbs.' },
  'atmospheric-loss': { name: 'Atmospheric loss', def: 'What the air absorbs on the way, small in clear sky.' },
  sfd: fromTerm('SFD'),
  'thermal-noise': { name: 'Thermal noise', def: 'Noise power k·T·B, which rises with temperature and with bandwidth.' },
  'g-t': fromTerm('G/T'),
  cn0: fromTerm('C/N0'),
  'es-n0': fromTerm('Es/N0'),
  'nonlinear-distortion': { name: 'Nonlinear distortion', def: 'Noise-like damage a tube near saturation does to a carrier’s own shape. It grows as the tube is driven harder.' },
  modcod: fromTerm('MODCOD'),
  fec: fromTerm('FEC'),
  throughput: { name: 'Throughput', def: 'The data rate, symbol rate × bits per symbol × code rate, approximate because framing takes a few percent.' },
  'eb-n0': fromTerm('Eb/N0'),
  mer: fromTerm('MER'),
  'rain-fade': { name: 'Rain fade', def: 'Rain absorbs the carrier and the wet air adds noise, so C/N falls on both counts.' },
  'shared-transponder': { name: 'Shared transponder', def: 'One tube’s output is shared, so the power one carrier takes comes from the others.' },

  // Lab 5, Interference Lab.
  interference: { name: 'Interference', def: 'Any unwanted signal that lands in a receiver’s band. The demodulator counts that power together with the receiver’s noise.' },
  'c-i': fromTerm('C/I'),
  cw: fromTerm('CW'),
  iq: fromTerm('IQ'),
  constellation: fromTerm('Constellation'),
  alc: fromTerm('ALC'),
  waterfall: { name: 'Waterfall', def: 'A plot of the spectrum over time, newest at the top, with colour for level, which shows signals that come and go.' },
  'modulated-interference': { name: 'Modulated interference', def: 'Interference with width, a modulated signal, which acts like extra noise on the carrier and shows as a block on the analyzer.' },
  'swept-interference': { name: 'Swept interference', def: 'Interference that moves across the band and back, hurting each carrier only while crossing that carrier.' },
  reacquisition: { name: 'Reacquisition', def: 'The time a receiver needs to find a carrier again after losing the carrier, so service stays down after the cause has passed.' },
  'interference-path': { name: 'Interference path', def: 'Where interference enters: on the uplink the interference reaches every site, and on the downlink only the site where the interference is received.' },
  'adjacent-satellite-interference': { name: 'Adjacent satellite interference', def: 'Carriers from a neighbouring satellite that a small or mispointed dish receives. Repeaking lowers them faster than the carrier rises.' },
  polarization: { name: 'Polarization', def: 'The orientation of a radio wave. A satellite reuses each frequency on two polarizations, and a feed is aligned to receive one.' },
  'cross-polarization': { name: 'Cross-polarization', def: 'A carrier on the other polarization leaking into yours, through the feed’s isolation, often from a badly aligned feed.' },
  'power-robbing': { name: 'Power robbing', def: 'A strong signal taking a shared tube’s output, so every other carrier falls though nothing lands on the other carriers.' },
  geolocation: { name: 'Geolocation', def: 'Finding where an uplink is, by comparing the uplink’s signal through two satellites. Satellite operators do this.' },

  // Lab 6, DVB-S2 Overlay Lab.
  'transport-stream': { name: 'Transport stream', def: 'The stream of packets that carries a channel’s video, audio and service information, including the IDs a receiver uses to find the channel.' },
  plheader: fromTerm('PLHEADER'),
  ldpc: fromTerm('LDPC'),
  bch: fromTerm('BCH'),
  overlay: { name: 'Overlay', def: 'A second signal of the same kind sent on the same frequency as a carrier, from another uplink, which the satellite relays along with the carrier.' },
  'es-n-i': fromTerm('Es/(N+I)'),
  'service-monitoring': { name: 'Service monitoring', def: 'Watching whether a service decodes and how clean the service’s signal is, such as MER, not only the service’s level, because an overlay can take a service down while the level barely moves.' },
  acquisition: { name: 'Acquisition', def: 'The steps a receiver takes to lock onto a signal: search for frame headers, frame sync, carrier lock, then FEC lock.' },
  capture: { name: 'Capture', def: 'A receiver locking onto a stronger signal of the same kind instead of the wanted carrier. Until FEC decodes the stream, the receiver cannot tell whose signal the receiver follows.' },
  'service-identity': { name: 'Service identity', def: 'The channel name and IDs carried inside the decoded stream, which show whose channel a receiver is decoding. They can be read only after FEC locks, and a label is evidence, not proof.' },
  hysteresis: fromTerm('Hysteresis'),
  'content-authentication': { name: 'Content authentication', def: 'A signature check on decoded content, so a receiver shows only content the channel’s owner signed. Authentication keeps injected content off screen but cannot restore the service.' },
  cid: fromTerm('CID'),

  // Lab 7, Field Troubleshooter.
  'troubleshooting-method': { name: 'Troubleshooting method', def: 'A fixed order for finding a fault: read the symptom, check levels and settings in signal-flow order, form a cause, test that cause by changing one thing, then write the report.' },
  'lnb-power': { name: 'LNB power', def: 'The DC voltage a modem sends up the coax to run the LNB. With the LNB power off, the LNB has no gain, and no carrier reaches the modem.' },
  'search-range': { name: 'Search range', def: 'How far from the tuned frequency a modem looks for a carrier. The symbol rate the modem expects sets the range, so a narrow carrier leaves little room for a frequency error.' },
  noc: fromTerm('NOC'),
  escalation: { name: 'Escalation', def: 'The order in which a site raises a fault the site cannot fix: capture evidence, make local checks, call the NOC, compare sites, then report to the satellite operator.' },
};

// Walks the steps in order. Returns one string per fault, and an empty list when the path is clean.
export function checkPath(steps, concepts = CONCEPTS) {
  const out = [], firstAt = new Map();
  for (const { where, introduces, uses } of steps) {
    if (!Array.isArray(introduces) || !Array.isArray(uses)) { out.push(`${where}: needs introduces and uses lists`); continue; }
    const unknown = [...introduces, ...uses].filter((id) => !concepts[id]);
    for (const id of unknown) out.push(`${where}: unknown concept ${id}`);
    for (const id of introduces.filter((x) => concepts[x])) {
      if (concepts[id].floor) out.push(`${where}: introduces ${id}, which is known on arrival`);
      else if (firstAt.has(id)) out.push(`${where}: introduces ${id} again, first introduced at ${firstAt.get(id)}`);
      else firstAt.set(id, where);
    }
    for (const id of uses.filter((x) => concepts[x] && !concepts[x].floor && !firstAt.has(x))) out.push(`${where}: uses ${id} before any step introduces it`);
  }
  for (const [id, c] of Object.entries(concepts)) if (!c.floor && !firstAt.has(id)) out.push(`${id}: never introduced`);
  return out;
}
