// Analyzer helpers shared by Peaker and the Spectrum Analyzer Lab: auto RBW, and click or drag on a plot.

// Analyzer bandwidths come in 1-3-10 steps, so "nearest" is judged on a log scale.
export function nearestStep(value, steps) {
  return steps.reduce((a, b) => (Math.abs(Math.log(b / value)) < Math.abs(Math.log(a / value)) ? b : a));
}

export const autoRbwHz = (spanHz, steps, ratio = 100) => nearestStep(spanHz / ratio, steps);

// frac is 0 at the left plot edge and 1 at the right.
export const freqAt = (frac, centerHz, spanHz) => centerHz + (frac - 0.5) * spanHz;

export function boxView(fracA, fracB, centerHz, spanHz, minSpanHz, maxSpanHz) {
  const lo = freqAt(Math.min(fracA, fracB), centerHz, spanHz), hi = freqAt(Math.max(fracA, fracB), centerHz, spanHz);
  return { centerHz: (lo + hi) / 2, spanHz: Math.min(maxSpanHz, Math.max(minSpanHz, hi - lo)) };
}

export const CLICK_PX = 6;

// A press that barely moves is a click. A wider horizontal drag draws a box.
export function attachPlotPointer(canvas, plot, { click, box, drag }) {
  canvas.style.touchAction = 'pan-y'; // Vertical swipes keep scrolling the page on phones.
  let start = null, startX = 0;
  const frac = (e) => {
    const r = canvas.getBoundingClientRect(), w = r.width - plot.left - plot.right;
    return Math.min(1, Math.max(0, (e.clientX - r.left - plot.left) / w));
  };
  canvas.addEventListener('pointerdown', (e) => {
    // A second finger, or a press on the axis labels, would otherwise jump the view.
    if (!e.isPrimary || e.button !== 0 || start !== null) return;
    const x = e.clientX - canvas.getBoundingClientRect().left;
    if (x < plot.left || x > canvas.getBoundingClientRect().width - plot.right) return;
    start = frac(e); startX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (start !== null && Math.abs(e.clientX - startX) >= CLICK_PX) drag(start, frac(e));
  });
  canvas.addEventListener('pointerup', (e) => {
    if (start === null) return;
    const a = start;
    start = null;
    drag(a, null);
    if (Math.abs(e.clientX - startX) < CLICK_PX) click(a);
    else box(a, frac(e));
  });
  // Capture can also be lost without a pointerup (focus change, a dialog opening), which must end the drag too.
  for (const type of ['pointercancel', 'lostpointercapture']) canvas.addEventListener(type, () => {
    if (start === null) return;
    const a = start;
    start = null;
    drag(a, null);
  });
}
