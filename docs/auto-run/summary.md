# Auto run: summary for the owner

The big changes from the automated part 3 run, one section per lab. The calls the stand-in made, and the items left for you, are listed in `progress.md` under "For the owner".

## Spectrum Analyzer Lab

Branch `auto/analyzer`, merged into `overnight/simulators-auto`. Preview: https://auto-analyzer-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/

This lab had already been reworked for the new audience. The run finished its clarity loops: five rounds each for Learn and for Station and Watch, which is the cap. The stand-in picked the fixes each round.

**Learn** (`?lesson=N`):
- Pass checks now match the text, and the reviewers confirmed each one refuses an early attempt:
  - lesson 7 waits for the sweep line after the preamp restarts the sweep, then allows a PEAK a few points off the tip;
  - lesson 10 needs a PEAK after MEAS UNCAL lights;
  - lesson 16 needs a finished Channel Power sweep, with Marker 1 on the carrier;
  - lesson 17 allows ±1.5 dB around −3 dB from the flat top;
  - lesson 19 needs the swept trace to have reached the weak tone;
  - lesson 20 needs the Res BW lowered;
  - lesson 22 waits for Avg 20/20;
  - lesson 23 needs the 40 dB offset (it used to pass on opening).
- Text:
  - The sweep line is named in lesson 7, where it first shows. Lesson 13 says to press Avg Type once.
  - Lesson 16 defines a symbol and names the Chan BW entry line. Lesson 17 gives step sizes and says the Δ reading jitters by about 1 dB, and its C/N arithmetic is spelled out.
  - Lesson 18 has a recovery hint for pressing FFT too soon. Lesson 22 is "Job: carrier watch" and explains the detector gap. Lesson 23 defines the modem and loop translator.
- Lesson 3 now introduces the ▲/▼ step keys (see the front panel below).

**Station** (`?tab=station`):
- Log reading:
  - names its cure for IF OVERLOAD;
  - allows the peak half a Res BW off;
  - gives the open-line note at a DC-fed Rx line instead of "Tone not found";
  - starts a log row again when the Res BW changes, so noise no longer looks like a loose connector.
- Case texts say:
  - how to tune, and to set the Span first (from case 3);
  - to undo the Ref Level and offset after the sample port, and that the offset moves the Ref Level label by itself;
  - where typed Expected levels go and how to count the inject coupler's 30 dB;
  - how to work two faults at once.
- The how-to is five labeled parts: Diagram, Reading, DC, Strong points and Answering. It explains Tx and Rx, IF, CW, test tees and the DC block, and it starts closed.
- Case 5 no longer repeats case 2's weak HPA. Case 6 really does power the LNA over its cable sometimes (that setting used to sit inside a code comment).
- The coupler input point on the 40 W line is no longer drawn.

**Watch** (`?tab=watch`):
- The five carriers on screen at Start are numbered on the screen.
- Set up freezes Trace 2, then averages Trace 1. The live Normal-detector trace sits 5 to 10 dB high, so a Level dropped would otherwise hide.
- Events start at 45 s, after the Set up presses.
- Add refuses "carrier: any" for a drop and shows its errors on its own line. A "typed" cue shows while the time box holds a typed time.
- "Extra" and "right event, wrong carrier" are explained.
- The desktop layout is two columns: instructions on the left, and the report list above the results on the right.

**Front panel, on every tab:**
- ▲/▼ step keys under the knob, also on Page Up and Page Down. The step keys take big steps and the knob fine ones: a marker moves one column or one point, the center by CF Step or span/100, the reference level by one division or 1 dB, and the span by 1-2-5 or a finer round ladder.

**Glossary, which every lab shows:** VBW, Noise figure and FFT analysis no longer use ideas the analyzer teaches later.

**Concept map:** `lib/concepts.js`, with a test that walks the analyzer's Learn steps, the Station how-to and cases, and Watch, in order.
