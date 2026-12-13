# One text card, clickable on-screen references

Date: 2026-12-12. Status: approved in the brainstorming session, pending the owner's read of this document.
Mockups (fragments for the brainstorm companion, open through its server or read the markup): `mockups/2026-12-12-text-card/`.

## Why

Learners lose their place in the guided text across SatLab:

- They can't tell when a word in the text means something on the screen. Today every named row gets an outline box the moment a step opens (`suite.spotlight`). That puts many boxes on screen at once, for example 19 on Peaker step 7. It also doesn't tie any one word to its box.
- The Learn text spans the whole page width in Peaker, the Mixer Lab and the Spectrum Analyzer, so the lines are tiring to read.
- Those strips have a fixed height (196 px, 216 px, and 246 to 292 px), so short steps leave a large empty box.
- Text styling differs between pages. Only the C-Band Site shows a teal "What you'll see" block before the step is done. Experiments, tickets and scenes are single unlabelled paragraphs. Back and Next look different in Learn and in experiments. Tabs sit in four different places.

Success means the learner can read any page's guided text comfortably. They can tell at a glance which words point at the screen, and they can find any named element in one click without hunting. Every page's text looks and behaves the same.

## Goals

1. **One text card component** for every page that explains things: Learn, experiments, scenes, the C-Band Site, Station, Watch, tickets and Diagnose.
   - It has the same title row, the same labelled parts, the same teal "What you'll see" part, the same foot line and the same navigation.
2. **Comfortable reading:**
   - no paragraph in the card runs longer than about 68 characters per line;
   - the card is as tall as its text, never a fixed height.
3. **On-screen references:** a word that names an on-screen element is shaded. Hovering it previews the element, and clicking it scrolls to the element and outlines it.
4. **Edge glow on hover:** while you hover a reference whose element is out of view, the edge of the area holding that element flashes.
5. **Text card stays in view** while the instruments scroll, with the placement chosen per lab below.
6. **Peaker:**
   - Pointing's experiment list folds into a picker;
   - the explanation paragraphs inside Peaker's right-hand instrument cards become pop-ups on the row names.
7. **Tabs** sit in the same place in every lab.

## Non-goals

- New lesson content. Text changes are limited to these:
  - splitting existing paragraphs into the labelled parts;
  - removing location hints that clicking now replaces, such as "(scroll down)" and "scroll back up for Beacon level";
  - the wording edits that splitting needs.
- The C-Band Site's card layout. Its layout stays. Only the text card, references and navigation change.
- The Spectrum Analyzer Bench tab. It has no guided text and keeps its layout.
- The Photonics Lab. It isn't built yet, but it adopts this card when it is.
- Explanation paragraphs in instrument cards outside Peaker's right column. They are listed as a follow-up below.

## Anti-goals: this fails even if it technically works when

- **Readouts the learner needs together get split apart.** For example, if Peaker's Beacon level and Pointing cards no longer fit in view at the same time.
- **The analyzer's front panel loses height,** or the knob drops below the fold.
- **Boxes appear that nobody asked for.** No outline appears until the learner hovers or clicks a reference.
- **Glossary terms and references can be confused.** They must stay visually distinct.
- **A reference points at nothing.** Every shaded word must have a visible target, or the word stays plain.

## Approaches considered

1. **Box every named element automatically.** This is today's approach. It was rejected because it's noisy and ties no word to its box.
2. **Shade the words, and outline the element only on hover or click.** Chosen.
3. **Placement of the card.** The owner compared mockups of each option:
   - a full-width strip with two capped columns;
   - a side card in its own fourth column, which costs about 370 px of spectrum width;
   - the top of an existing column, pinned, with that column's other cards scrolling in their own area under it.

   The owner chose the pinned column for most labs, the left column for Peaker and the Analyzer's Station and Watch, and the two-column top strip for the Analyzer's Learn tab.

## The text card

Each part of the card, top to bottom:

- **Title row:** a muted kind and position, then the name. For example, "Step 5 of 14 · Antenna gain in dBi", "Guided experiment · A healthy link" or "Ticket 1 · New site, nothing on the modem".
- **Parts:** each part has a small uppercase muted label, then the text. The labels and their order are "What's happening", "Do", then "What you'll see".
  - **"What you'll see":** it has a 3 px teal left bar and a teal label. In Learn it appears once the step is done, as today, but it is renamed from "What happened" (owner-approved mockups).
  - **Other labels:** the Analyzer's Watch tab uses "Set up", "Watch for", "Report" and "Check". The Troubleshooter's Interference report card is a numbered list, not parts.
  - **Line length:** each part's paragraph is capped at `max-width: 68ch`.
- **Foot line** (optional): the existing hint, progress or "Done when …" line, in the accent colour as now. It can contain references.
- **Navigation:** the same buttons and order everywhere: Restart, Back, then Next, with Next highlighted when it's ready. Experiments add "n of N" between Back and Next. Learn keeps its position in the title.
- **Placement** of the related-lab link and the "Open the X tab" button: unchanged, in the foot.

The card replaces `#learnBox`, `#lessonBox` and the C-Band Site's text block. It also replaces the Analyzer's Station text, Watch text and Learn row, the Interference Diagnose ticket text, and the Troubleshooter ticket text. Interactive parts move out of the card and into their own cards, so the card holds only text. Examples:
- Diagnose's eleven answer buttons go into a "Your answer" card directly under the text card.
- The Analyzer Station's case picker sits in the card's nav row.

## Placement per page

At 1440 × 900, the widths are those in the mockups.

| Lab | Page | Card goes | Under or beside it |
|---|---|---|---|
| Peaker | Learn | Top of the **left** column, pinned. The column grows from 300 to 360 px. | Satellite, Ground station, Antenna and beacon scroll under it. The right column is unchanged. |
| Peaker | Pointing | Same as Learn. The card holds a one-line muted page note, the experiment picker, the experiment's parts and a "Done when" foot. | Same as Learn. |
| Spectrum Analyzer | Learn | **Top strip** over the screen and softkeys only. Two columns: What's happening on the left, Do and What you'll see on the right. Auto height. | The front panel keeps its full height on the right. The screen keeps today's width and takes the remaining height. |
| Spectrum Analyzer | Station | **Left** column (340 px), pinned. | The station diagram stays across the top. The bottom strip keeps only the reading log and the level plot. |
| Spectrum Analyzer | Watch | **Left** column, pinned. It has four parts and may use the whole column height. | The bottom strip keeps only the event menu, the reports and Check. |
| Spectrum Analyzer | Bench | No card. | Unchanged. |
| Mixer | Learn, Scenes | Top of the **right** column (370 px), pinned. Learn leaves its full-width strip. | Measured at this point and Output against input scroll under it. |
| Mixer | C-Band Site | Its current place, with its layout unchanged. | Only the card's styling, parts, references and navigation change. |
| Link Budget | Learn, Calculator | Top of the right column, pinned. | Result scrolls under it. |
| Interference | Learn, Experiments, Sandbox | Top of the right column, pinned. | Site comparison, the power box and, outside Learn, the IQ constellation and Field guide scroll under it (changed, see below). |
| Interference | Diagnose | Top of the right column, pinned. The ticket text only. | "Your answer" and the power box scroll under it (changed, see below). |
| DVB-S2 | Learn, Simulator | Top of the right column, pinned. This replaces Learn's own fourth column. | Simulation scrolls under it (changed, see below). |
| Troubleshooter | Learn, Tickets | Top of the right column, pinned. | The ticket's checklist, report details and so on scroll under it. |
| Troubleshooter | Interference report | Top of the right column, pinned. "What to do, in order" styled as a card list. | Nothing. The form and report keep two equal columns. |

**The pinned column:**
- **Pinning:** the column is `position: sticky` and as tall as the window below the header.
- **Card height:** the card takes its natural height, up to 60% of the column, and scrolls inside past that. With nothing under it, the card may use the whole column.
- **The area under the card:** it scrolls on its own. The page's other columns scroll with the page as now.
- **Narrow screens:** at the existing narrow breakpoint of 1180 px, nothing is pinned. The card goes first, at full width, with the same 68ch cap, and the instruments stack under it.
- **Phones:** this matches how phones work today.

**Changed during the build:**
- **Interference:** in Learn and Diagnose the IQ constellation sits in the left column, and on Diagnose so does Site comparison. Reason: the area under the card is too short to show both readouts together.
- **Interference, Experiments and Sandbox:** Site comparison comes first under the card, not the Field guide. Five experiments put the box their Do watches first. Reason: the learner reads that box while working.
- **DVB-S2:** Monitoring position and Simulator truth sit in the left column in both tabs. Reason: they did not fit under the card beside the readings each step compares.
- **Troubleshooter:** the card may grow until 170 px stay under it (236 px in Learn 6), and is never held under 60% of the column. Reason: at 60%, the Do of Learn 3, 4 and 5 ended below the card's edge.
- **Troubleshooter:** the pinned column is 30 px shorter. Reason: the "Still in work" line takes that height.
- **Analyzer Station:** the card may use the whole column, and the HPA answer box and the Check result sit under it. Reason: the card holds only text.
- **Analyzer Learn:** the top strip scrolls inside itself when the screen would fall below 300 px. Reason: the screen must stay readable on a short window.
- **Mixer and Peaker:** the subtitle follows the tabs. Reason: the tabs come directly after the lab name in every lab.

## On-screen references

**Which words get a reference:**
- **Source of names:** a word becomes a reference when it names a row in the lab's `ROW_NAMES`. These maps and their matching (`namedRows` in `lib/learn.js`, with each lab's case flags) already exist.
- **Only visible targets:** the word gets a reference only if the row is currently shown. A row hidden by a step's progressive reveal leaves the word plain.
- **Every occurrence:** every occurrence in the card is shaded, not only the first.
- **Words that are also glossary terms:** when a word is both a reference and a glossary term, the reference wins. The glossary link then goes on the term's first use outside a reference.
- **Rendering:** the shared text writer (`text()` in `lib/suite.js`, which already splits glossary terms) renders references too, so every page gets them through the same call.

**Look:**
- **References:** a teal-tinted background, `rgba(accent, .13)`, rising to `.28` on hover or focus. Radius 3 px, horizontal padding 3 px, and no line break inside.
- **Glossary terms:** they keep the dotted underline.

**Off-screen arrow:**
- When the target is outside the area it scrolls in, a small teal ↓ or ↑ follows the word. That area is the page, the area under the card, or a sideways-scrolling table.
- A table's right-hand columns get →.
- The arrow updates on scroll and on resize.
- **Changed during the build:** ↓ and ↑ show while less than half of the target shows, and → shows when a column loses more than a quarter of its width. Reason: a target cut off at the edge is still hard to read.
- **Changed during the build:** a target that is fixed to the window, such as Peaker's phone dock, never gets an arrow or a glow. Reason: nothing can scroll it.

**Hover or keyboard focus:**
- **Preview:** a faint outline at 35% accent appears on the target, with no scrolling.
- **Edge glow:** if the target is out of view, a 30 px teal gradient flashes on that edge of the target's own scroll area. It flashes at the bottom edge for ↓ and the top edge for ↑. This reuses today's glow look. It shows only while you hover or focus.

**Click, tap, Enter or Space:**
- **Scroll:** the target scrolls into view (`block: nearest`, and `inline: nearest` for tables). The scroll is smooth, or instant under `prefers-reduced-motion`.
- **Outline:** the target's outline fades in to full accent, with one soft pulse.
- **Clearing:** the outline stays until one of these happens:
  - the pointer enters the target;
  - the learner uses the target (input, focus or click inside it);
  - another reference is clicked;
  - the step or experiment changes;
  - Escape is pressed.

**Targets inside canvases:** these are named regions, not DOM elements, so each gets an invisible positioned overlay element:
- the Analyzer's screen labels, using `SPOT_IDS` in `analyzer/src/screen.js` and the rectangles it already computes for today's spots;
- plot legend entries;
- the Troubleshooter's dashed line and shaded band;
- **Changed during the build:** the points of Link Budget's level diagram, and the Yours, Other and Beacon labels on Interference's spectrum. Reason: the text names them. The level diagram no longer rings the points a step names, because no outline appears until the learner asks for one.

**Accessibility:**
- References are real buttons, reachable with Tab, with an accessible name such as "Show Peak gain".
- The arrow and the glow are `aria-hidden`.
- The outline is drawn as an outline plus a pulse, so it doesn't depend on colour alone.

**Removed:**
- **Automatic boxes:** the automatic `.spot` boxes from Learn steps, experiments and tickets. `suite.spotlight` and its callers in every lab go, along with the Analyzer's own automatic screen spots.
- **The automatic below-screen glow:** the glow on step open goes, replaced by the hover glow.
- **Location hints in the text** that clicking now replaces.

## Peaker specifics

- **Experiment picker:** Pointing's five-item experiment list becomes one picker in the card, reading "Experiment 1 of 5: Find the beacon ▾".
- **Explanation pop-ups:** the explanation paragraphs inside the right-column instrument cards move into pop-ups on the row names. Today these paragraphs are in Beacon level, Pointing, Auto control, Daily satellite motion and Antenna pattern. One example: "C/N in 3 kHz is how far the beacon stands above the noise floor…".
  - **Look and behaviour:** the same as glossary terms, so they get a dotted underline and the same dialog.
  - **Result:** the readings and the arrow pad sit closer together.
  - **"How it works":** the collapsible section in the middle column stays.
  - **Changed during the build:** Auto control and Daily satellite motion keep their live notes, and Daily satellite motion keeps its plot key. Reason: Learn's steps name the live notes, and a key belongs beside its plot.

## Tabs

The tabs go on the header row, directly after the lab name, as Peaker and the Spectrum Analyzer do today. In the other labs they move from their current spots:
- the Mixer Lab's centred tabs;
- Link Budget's tabs on the right;
- the second row in Interference, DVB-S2 and the Troubleshooter.

The Troubleshooter's "Still in work" banner stays below the header.

## Text rules

The existing learner-text rules still apply:
- no semicolons;
- "the noise floor" only for the analyzer screen;
- name the box when locating something;
- repeat nouns instead of "it" or "its";
- each part at most 600 characters, and What's happening plus Do at most 700.

Splitting a paragraph into parts must keep these rules. "Name the box when locating something" still holds. The box name is now usually a reference itself, as in "in the Antenna pattern box".

## Verification

- **Existing tests:** the existing `lib/rownames.test.js` and `lib/learn.test.js` checks keep passing. Every step names at least one shown row, and every `ROW_NAMES` key exists on its page.
- **New unit tests:**
  - the text writer splits references and glossary terms correctly, including a word that is both, and a hidden row;
  - every reference in every page's static text resolves to an element.
- **Browser checks, per lab, at 1440 × 900 and at phone width:**
  - the card's height fits its text;
  - no line exceeds the cap;
  - every shaded word has a target;
  - hover shows the preview and the edge glow for out-of-view targets;
  - click scrolls to the target and outlines it;
  - the outline clears as specified;
  - the pinned column holds its place while the page scrolls.
- **Clarity review:** after QA, each lab gets a clarity review (`docs/superpowers/clarity-review.md`) covering every tab with guided text, then the owner's fixes, then a fresh identical review.
- **Preview:** each batch goes to a Cloudflare preview alias. There is no production deploy without the owner's go-ahead.

## Settled after the builder check

Calls marked *(my call)* were not discussed with the owner and are open to correction.

1. **Pages with a hand-picked `show` list keep that list as an allow-list *(my call)*.** These are experiments, scenes, tickets, the C-Band Site and Diagnose.
   - A word becomes a reference only if it names a shown `ROW_NAMES` row and that row is in the page's `show` list.
   - Those lists are curated so that Diagnose and the tickets never point at the answer, and this keeps that guarantee.
   - Learn tabs have no such list, so any shown named row qualifies, as `namedRows` works today.
2. **The Spectrum Analyzer gets its own name map *(my call)*.**
   - It maps the words already in its text, such as "Span label", "Res BW label", "SPAN key" and "knob", to its `SPOT_IDS` overlays and front-panel elements.
   - The wording doesn't change, so the owner has nothing new to approve.
   - The "every reference resolves" test gains an analyzer path.
3. **Peaker's Pointing guide uses the same name matching (`namedRows` with Peaker's map).** It also moves into the picker card.
4. **When references are recomputed *(my call)*:**
   - References are recomputed whenever the text or the set of visible rows changes. The writer's skip key includes the visible-row set, so a row that appears or hides re-renders the shading. Unchanged frames still skip.
   - If a reference disappears while its target is outlined or glowing, the outline and glow clear.
5. **Peaker's explanation pop-ups are separate from the glossary *(my call)*.**
   - They use the glossary's look and dialog, but they aren't added to `TERMS`.
   - So they don't appear in the glossary list, and they don't match in other labs.
6. **Every page with guided text gets the split into parts now.** This covers the Analyzer's Station and Watch tabs, tickets, Diagnose, scenes and experiments. The owner asked for the same treatment everywhere and approved mockups showing these splits.
   - On pages with no "done" state, "What you'll see" shows from the start, as the C-Band Site does today. It appears only when the text has an outcome to describe.
   - This adds text-editing and clarity-review work to every lab. Plan for it per lab.
7. **One breakpoint, 1180 px, for the pinned layout in every lab *(my call)*.**
   - Below 1180 px nothing is pinned, and the card goes first at full width.
   - The Mixer Lab, Link Budget, Interference, DVB-S2 and the Troubleshooter already use 1180 px.
   - Peaker and the Analyzer gain this one rule. Their existing phone rules (Peaker's dock, the Analyzer's 720 px layout) stay.

Also my calls, from writing this document:
- **One label:** "What you'll see" replaces "What happened".
- **One navigation order:** Restart, Back, "n of N", Next.
- **Interactive pieces move out of the text card.**
- **Where the tabs go.**

## Left to the builder

- **Shared code:** the component, CSS tokens and file split. A shared card module in `lib/` and shared CSS are expected, since all labs share `lib/suite.js` and `lib/learn.js`.
- **Build order:** shared pieces first, then the labs.
- **Overlay geometry for canvas targets.**
- **Exact pulse timing,** within a soft pulse of about 1 s.
- **Card label spacing:** the exact labels' letter-spacing and margins, matching the mockups.

## Follow-ups (not in this work)

- Explanation paragraphs inside instrument cards in the other labs could become pop-ups the same way. Examples:
  - Interference's "An unmodulated tone has no bandwidth…";
  - the Mixer Lab's notes under its plots;
  - the C-Band Site's "Tap or hover any underlined number…".
