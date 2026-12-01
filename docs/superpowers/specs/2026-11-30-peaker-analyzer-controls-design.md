# Peaker analyzer controls: design

Approved by the user on 2026-11-30.

## Why

Moving the analyzer view should be quick, and the RBW Peaker suggests should be the one a real analyzer would pick. The display updates almost instantly, which hides how slow a narrow RBW would be on real hardware.

## Goals

- "Az −" and "Az +" at the two ends of the daily motion plot's x-axis, because the plot read as mirrored without them.
- A click on the spectrum or waterfall sets the center frequency to that point.
- Dragging a box on the spectrum or waterfall zooms to the boxed frequency range.
- RBW gets an Auto setting that follows the span the way a real analyzer does.

## Non-goals

- Realistic sweep time. The display stays fast, and the new Spectrum Analyzer Lab teaches the trade-off between sweep time and RBW. The user chose this.
- Scroll-wheel zoom and zoom buttons. Nobody asked for them.
- VBW in Peaker.

## Approaches

1. **Pointer handling on the existing canvases (chosen).** Reuse the screen-to-frequency mapping that `display.js` already draws with. `drawSpectrum` also draws the drag box.
2. **Separate zoom controls or a library.** Rejected, because it adds UI and code for what two gestures cover.

## Design

- **Click:** a press that moves less than a few pixels is a click. It sets `centerHz`, updates the Center field, and clears max hold and averaging, as Recenter does.
- **Drag:** sets the center and span from the box edges. The span can be any value, as on a real analyzer. The Span select shows that value as a custom option, and you zoom back out with the Span select. Only horizontal drags count, so vertical swipes still scroll the page on phones.
- **Auto RBW:** the first choice in the RBW select and the default. It uses Span ÷ 100, rounded on a log scale to the nearest step in `RBWS`, and shows its value as "Auto (10 kHz)". Picking any other RBW turns Auto off, and the existing slow-sweep warning still applies. The user chose ÷ 100 over the current ÷ 300, accepting about 5 dB more displayed noise at the default span.
- **Az labels:** drawn at the left and right ends of the motion plot's x-axis.

## Tests

- Converting a click position to a frequency.
- Converting a box to a center and span.
- Auto RBW rounding to the nearest step.

## Left to the builder

- The exact pixel threshold between a click and a drag.
- The drag box's styling.
