// The Calculator's sliders: [id, name, min, max, step, unit, decimals], in groups.
export const GROUPS = [
  ['Transmit site', [['txPowerW', 'Power at the HPA', 1, 400, 1, 'W', 0], ['txDishM', 'Dish diameter', 0.6, 13, 0.1, 'm', 1], ['txLossDb', 'Waveguide loss', 0, 3, 0.1, 'dB', 1], ['txPointDeg', 'Pointing error', 0, 0.4, 0.01, '°', 2], ['txElDeg', 'Elevation', 5, 90, 1, '°', 0], ['upRainDb', 'Uplink rain', 0, 15, 0.5, 'dB', 1]]],
  ['Satellite', [['satGtDb', 'Satellite G/T', -5, 10, 0.5, 'dB/K', 1], ['sfdDbWm2', 'Saturated flux density', -100, -75, 0.5, 'dBW/m²', 1], ['satEirpDbw', 'Saturated EIRP', 40, 58, 0.5, 'dBW', 1], ['otherCarriers', 'Other carriers, each at nominal level', 0, 5, 1, '', 0]]],
  ['Receive site', [['rxDishM', 'Dish diameter', 0.6, 9, 0.1, 'm', 1], ['rxTempK', 'System temperature', 50, 300, 5, 'K', 0], ['rxPointDeg', 'Pointing error', 0, 1.5, 0.01, '°', 2], ['rxElDeg', 'Elevation', 5, 90, 1, '°', 0], ['downRainDb', 'Downlink rain', 0, 15, 0.5, 'dB', 1]]],
  ['Carrier', [['rsMsps', 'Symbol rate', 1, 30, 0.5, 'Msym/s', 1]]],
];
export const CONTROLS = GROUPS.flatMap(([, list]) => list);
export const stepOf = (id) => CONTROLS.find((c) => c[0] === id)[4];
