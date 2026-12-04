import { MODCODS } from '../../../lib/modcods.js';
import { receiverState } from '../../../lib/receiver.js';
import { voltsToDbm } from '../../../lib/tones.js';
import { filterLossAtDb } from '../model.js';
import { preFilterOf, block, blockLossDb, dbmToMw, mwToDbm, overlapFraction, waveguideLossDb, lnaOutOfBandDb } from './blocks.js';
import { driveOf, limiterScale, mixBlocks, secondOrderProducts, stageGains, thirdOrderProducts } from './nonlinear.js';
import { carrierFeedDbm, carrierOutOfBand, channelsOf, interfererFeed, oobeBlock, radarMode } from './sources.js';

const K_MW = 1.380649e-20; // Boltzmann constant in mW/Hz/K
const T0 = 290;
export const LO_HZ = 2450e6;
// shortcut: one noise density for the whole band, with filter losses read at 4100 MHz; carry noise per carrier if skirt loss matters.
const NOISE_REF_HZ = 4100e6;
const fromDb = (d) => 10 ** (d / 10);
const shift = (b, dB) => ({ ...b, avgDbm: b.avgDbm + dB, peakDbm: b.peakDbm + dB });
const sumDbm = (blocks, key) => mwToDbm(blocks.reduce((t, b) => t + dbmToMw(b[key]), 0));
// A passive loss L at 290 K: the density falls by L and the loss adds its own thermal noise.
const lossy = (n, L) => n / L + K_MW * T0 * (1 - 1 / L);

// assumption: the image filter is a 5-pole bandpass with 3 dB edges at 3400/4200 MHz, 0.5 dB loss and 80 dB stopband, typical for a downconverter.
const imageLossDb = (fHz) => filterLossAtDb({ centerMHz: Math.sqrt(3400 * 4200), bwMHz: 800, poles: 5, lossDb: 0.5 }, fHz / 1e6);

export const carriersOf = (site) => site.carriers.map((c, k) => ({ ...c, id: c.id ?? `c${k + 1}` }));

function feedBlocks(site, state, atten) {
  const out = carriersOf(site).map((c) => block({
    id: c.id, kind: 'carrier', label: `${c.fMHz} MHz carrier`, fHz: c.fMHz * 1e6, bwHz: c.rsMsps * 1e6 * (1 + c.rolloff),
    avgDbm: carrierFeedDbm(c, site), noiseLike: true,
  }));
  for (const i of site.interferers) {
    const a = atten?.id === i.id ? atten.dB : 0;
    // A radar adds one block per pulse channel, and rejection added at the radar's site reaches every channel.
    for (const c of i.type === 'radar' ? channelsOf(i) : [i]) {
      const radar = c.type === 'radar', mode = radar ? radarMode(state, c.id) : 'clear', f = interfererFeed(c, site, mode);
      // Each state is modeled as steady, so during a pulse the radar sits at its pulse peak.
      const avg = radar && mode !== 'clear' ? f.peakDbm : f.avgDbm;
      out.push(block({ id: c.id, kind: 'interferer', label: c.id, fHz: c.fMHz * 1e6, bwHz: c.bwMHz > 0 ? c.bwMHz * 1e6 : 1e3,
        avgDbm: avg - a, peakDbm: f.peakDbm - a, noiseLike: c.type === '5g' }));
    }
    const o = oobeBlock(i, site);
    if (o) out.push(o); // the added rejection never reaches the OOBE, because a site filter passes it
  }
  return out.filter((b) => Number.isFinite(b.avgDbm)).map((b) => shift(b, -waveguideLossDb(b.fHz)));
}

// Drive, compression and products of one nonlinear stage. Products are input-referred.
function nonlinear(blocks, { id, name, gainDb, p1dbOutDbm, iip3Dbm, iip2Dbm, pulse, noProducts }) {
  const s = limiterScale(p1dbOutDbm, gainDb);
  const { largeDb, smallDb } = stageGains({ s, drive: driveOf(blocks, { pulse }) });
  const p1dbInDbm = p1dbOutDbm - gainDb + 1, inDbm = sumDbm(blocks, 'avgDbm');
  const stage = { id, name, inDbm, p1dbInDbm, pastP1dB: inDbm > p1dbInDbm, peakPastP1dB: sumDbm(blocks, 'peakDbm') > p1dbInDbm, smallGainDropDb: -smallDb };
  const sat = { satInDbm: voltsToDbm(s) };
  const products = noProducts ? [] : [...thirdOrderProducts(blocks, iip3Dbm, sat), ...secondOrderProducts(blocks, iip2Dbm, sat)]
    .map((p) => ({ ...p, id: `${id}:${p.id}` }));
  const driver = blocks.reduce((m, b) => (m && m.avgDbm >= b.avgDbm ? m : b), null);
  // The block that sets the drive sees the large-signal gain, every other block the small-signal gain.
  const compress = (b) => shift(b, b === driver ? largeDb : smallDb);
  return { stage, products, compress, smallDb };
}

export function runSite(site, state, { noProducts = false, atten = null } = {}) {
  const pulse = state !== 'clear', { lna, dc, dish } = site;
  const pre = preFilterOf(site.preFilter, site.preFilterEdit?.[site.preFilter]);
  const carriers = carriersOf(site);

  const feed = feedBlocks(site, state, atten);
  const lFeed = fromDb(waveguideLossDb(NOISE_REF_HZ) + pre.lossAtDb(NOISE_REF_HZ));
  let n = K_MW * dish.antTempK, g = 1;
  const feedNode = { blocks: feed, noiseDbmPerHz: mwToDbm(n) };
  n = lossy(n, lFeed); g /= lFeed;

  const lnaIn = feed.map((b) => shift(b, -blockLossDb(pre.lossAtDb, b) - lnaOutOfBandDb(b.fHz, { slopeDbPerGHz: lna.oobSlopeDbPerGHz })));
  const L = nonlinear(lnaIn, { id: 'lna', name: 'LNA', gainDb: lna.gainDb, p1dbOutDbm: lna.p1dbDbm, iip3Dbm: lna.oip3Dbm - lna.gainDb,
    iip2Dbm: lna.oip2Dbm - lna.gainDb, pulse, noProducts });
  // shortcut: products get the small-signal gain like any weak block, the cubic model already overstates them past P1dB.
  const lnaOut = [...lnaIn, ...L.products].map((b) => shift(L.compress(b), lna.gainDb));
  const gLna = fromDb(lna.gainDb + L.smallDb);
  n = (n + K_MW * lna.tempK) * gLna; g *= gLna;
  const lnaNode = { blocks: lnaOut, noiseDbmPerHz: mwToDbm(n) };

  const lCable = fromDb(site.cableLossDb);
  let dcIn = lnaOut.map((b) => shift(b, -site.cableLossDb));
  n = lossy(n, lCable); g /= lCable;
  if (dc.imageFilter) {
    dcIn = dcIn.map((b) => shift(b, -blockLossDb(imageLossDb, b)));
    const lImg = fromDb(imageLossDb(NOISE_REF_HZ));
    n = lossy(n, lImg); g /= lImg;
  }
  // assumption: dc.p1dbDbm is output P1dB like the LNA's, and convGainDb includes the IF gain.
  const D = nonlinear(dcIn, { id: 'dc', name: 'Downconverter', gainDb: dc.convGainDb, p1dbOutDbm: dc.p1dbDbm, iip3Dbm: dc.iip3Dbm,
    iip2Dbm: dc.iip2Dbm ?? dc.iip3Dbm + 25, pulse, noProducts }); // assumption: IIP2 25 dB above IIP3 when unset, typical for a balanced mixer
  let ifOut = mixBlocks([...dcIn.map(D.compress), ...D.products.map(D.compress)], { loHz: LO_HZ, convGainDb: dc.convGainDb });
  if (noProducts) ifOut = ifOut.filter((b) => b.kind !== 'spur');
  const gDc = fromDb(dc.convGainDb + D.smallDb);
  n = (n + K_MW * T0 * (fromDb(dc.nfDb) - 1)) * gDc; g *= gDc;
  const ifNode = { blocks: ifOut, noiseDbmPerHz: mwToDbm(n) };

  const ids = new Set(carriers.map((c) => c.id));
  const rows = carriers.map((c) => {
    // No IF block when the carrier sits at the LO or its feed level is not finite: the row stays, with no signal.
    const b = ifOut.find((x) => x.id === c.id), rs = c.rsMsps * 1e6, half = (rs * (1 + c.rolloff)) / 2;
    const fIf = b ? b.fHz : Math.abs(c.fMHz * 1e6 - LO_HZ), cDbm = b ? b.avgDbm : -Infinity;
    const terms = ifOut.filter((x) => !ids.has(x.id))
      .map((x) => {
        const overlap = overlapFraction(x, fIf - half, fIf + half);
        return { label: x.label, kind: x.kind, overlap, blockDbm: x.avgDbm, mw: (dbmToMw(x.avgDbm) * overlap) / (1 + c.rolloff) };
      })
      .filter((t) => t.mw > 0).sort((p, q) => q.mw - p.mw);
    const nMw = n * rs, iMw = terms.reduce((t, x) => t + x.mw, 0);
    const esN0Db = cDbm - mwToDbm(nMw + iMw), needDb = MODCODS[c.modcod];
    return {
      id: c.id, fMHz: c.fMHz, cDbm, nDbm: mwToDbm(nMw), iDbm: mwToDbm(iMw), esN0Db, needDb, marginDb: esN0Db - needDb,
      state: receiverState(esN0Db, needDb), iBreakdown: terms.map((t) => ({ label: t.label, kind: t.kind, dBm: mwToDbm(t.mw), overlap: t.overlap, blockDbm: t.blockDbm })),
      outOfBand: carrierOutOfBand(c), noSignal: !b,
    };
  });

  return { nodes: { feed: feedNode, lnaOut: lnaNode, ifOut: ifNode }, stages: [L.stage, D.stage], tsysK: n / (K_MW * g), carriers: rows };
}
