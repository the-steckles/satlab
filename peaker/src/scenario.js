// Learn's fixed world: the same satellites, station, dish and clock for every learner, with no catalog or network.

// Copied field for field from the bundled catalog snapshot, sats.json (CelesTrak, epoch 2026-11-21).
const G16 = { OBJECT_NAME: 'GALAXY 16 (G-16)', OBJECT_ID: '2006-023A', EPOCH: '2026-11-21T14:55:43.512960', MEAN_MOTION: 1.00271215, ECCENTRICITY: 0.00027758, INCLINATION: 0.0623, RA_OF_ASC_NODE: 100.7453, ARG_OF_PERICENTER: 140.8562, MEAN_ANOMALY: 303.9891, EPHEMERIS_TYPE: 0, CLASSIFICATION_TYPE: 'U', NORAD_CAT_ID: 29236, ELEMENT_SET_NO: 999, REV_AT_EPOCH: 7455, BSTAR: 0, MEAN_MOTION_DOT: -0.00000103, MEAN_MOTION_DDOT: 0 };
const G13 = { OBJECT_NAME: 'GALAXY 13 (HORIZONS-1)', OBJECT_ID: '2003-044A', EPOCH: '2026-11-21T15:10:48.550368', MEAN_MOTION: 1.00274363, ECCENTRICITY: 0.00039936, INCLINATION: 1.8216, RA_OF_ASC_NODE: 81.6663, ARG_OF_PERICENTER: 169.6131, MEAN_ANOMALY: 247.0828, EPHEMERIS_TYPE: 0, CLASSIFICATION_TYPE: 'U', NORAD_CAT_ID: 27954, ELEMENT_SET_NO: 999, REV_AT_EPOCH: 4815, BSTAR: 0, MEAN_MOTION_DOT: 0.00000157, MEAN_MOTION_DDOT: 0 };

export const LEARN_SATS = {
  g16: { omm: G16, beacon: { freqMHz: 11701, pol: 'V', beam: 'Conus', label: '11701.000 MHz', source: 'Frequency Plan Satellites', url: null } },
  g13: { omm: G13, beacon: { freqMHz: 11700.5, pol: 'V', beam: 'North America', label: '11700.500 MHz', source: 'Frequency Plan Satellites', url: null } },
};

export const LEARN_STATION = { lat: 39.7392, lon: -104.9903, altM: 1609 }; // Denver
export const LEARN_DISH_M = 2.4;
export const LEARN_START = Date.parse('2026-11-21T20:00:00Z'); // Galaxy 13 is mid-swing, so a fixed dish falls fast (at 18:00Z it turns, losing only 0.5 dB in an hour)

// Angles in degrees on the sky.
export const LEARN_MISPOINT = { azSky: 3, el: 2 }; // where each step starts
export const LEARN_BIAS = { azSky: 0.3, el: -0.25 }; // the compass and levelling error Go to predicted leaves
export const LEARN_NEW_MISPOINT = { azSky: 1.2, el: -0.9 };

// An azimuth step covers less sky at higher elevation, so sky degrees become azimuth degrees through cos(el).
export const offsetPoint = (look, { azSky, el }) => ({
  az: (((look.az + azSky / Math.cos((look.el * Math.PI) / 180)) % 360) + 360) % 360,
  el: look.el + el,
});

// The mount's readout of a pointing, the inverse of offsetPoint. The bias is a fixed raw azimuth at the satellite's elevation, so jogging in elevation leaves the azimuth readout still.
export const readPoint = (point, look, { azSky, el }) => ({
  az: (((point.az - azSky / Math.cos((look.el * Math.PI) / 180)) % 360) + 360) % 360,
  el: point.el - el,
});
