// The explanations behind the right-column readouts, opened from their labels (lib/suite.js popup) instead of standing on the page.
// id: the label element in index.html. title: the dialog heading. They are not glossary terms, so they stay out of TERMS.
const JOG = 'Arrow keys and the buttons follow the selected jog mode.';
export const POPUPS = [
  { id: 'dtCn', title: 'C/N in 3 kHz', text: 'C/N in 3 kHz is how far the beacon stands above the noise floor in the tracking receiver’s own 3 kHz filter, not in the analyzer’s RBW.' },
  { id: 'dtFixed', title: 'Fixed dish would read', text: 'Fixed dish would read is the level a dish left still at your last peak would read now. That level shows what tracking saves.' },
  { id: 'dtLobe', title: 'Lobe check', text: 'Lobe check compares Beacon level with Expected on-axis: “main lobe” within 3 dB, “main lobe, off peak” within 8 dB, and “side lobe or far off” further down. Lobe check reads “no signal” when C/N in 3 kHz is below 3 dB.' },
  { id: 'dtOffset', title: 'True offset', text: 'True offset stays hidden until you press Reveal offset, below the arrow buttons, because a real dish cannot know its own pointing error.' },
  { id: 'speedLabel', title: 'Jog mode', text: JOG },
  { id: 'stepLabel', title: 'Jog mode', text: JOG },
  { id: 'dtDoppler', title: 'Doppler', text: 'Doppler is how far the satellite’s motion toward or away from your station shifts the beacon’s frequency, small for a geostationary satellite and large for a low orbit.' },
  { id: 's580Label', title: 'Dashed line', text: 'Dashed line: the ITU-R S.580 envelope, the limit a dish’s side lobes should stay under so the dish does not pick up the satellites next door. The dot appears after Reveal offset.' },
];
