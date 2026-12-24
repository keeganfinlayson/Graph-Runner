# Graph Runner: precomputed drawn-animation compiler

**Status:** first experimental gate reached; v2.5 game and catalog unchanged.

## Architecture
1. Preserve mathematical trajectory and movement event generation; create a separate compiler adapter.
2. Author frame families and register root, support points, movement direction, phase, and allowed transitions.
3. When Play is pressed, freeze the graph/route and sample the entire motion timeline before playback. Build a candidate sequence constrained by terrain contact and silhouette clearance; minimize global sequence cost including temporal registration changes.
4. Validate contacts, graph overlap, route fidelity, timing, and silhouette continuity. Use adaptive additions for difficult transitions rather than increasing every clip's density.
5. Compare complete drawings against complete drawings with collision-checked rigid registration interpolation. Do not dissolve or independently articulate limbs. Actual mesh/morph interpolation requires a separate trial.
6. Exercise smooth curves, steep ascents/descents, corners, walls, ledge recovery, jumps, falls, asymptotes, discontinuities, and graph changes. Invalidate the timeline on graph edits.
7. Benchmark preparation and playback on the target Chromebook; cache compiled runs by graph, scale, settings, character and art version.
8. Integrate behind an opt-in new renderer; retain classic runner; regression-test and release only after approval.

## Gate 1: 64-drawing lab
- Staging only, synthetic routes; no production engine edits.
- 16 original drawings plus 48 generated pose variations (climbing, slopes and ledge recovery).
- At 24 drawing frames/sec, dynamic programming selects from bounded phase neighbors, rotation and registration offsets (maximum 25 logical pixels).
- Score primary registered contact distance, sampled silhouette intrusion, depth, pose-phase deviation and transform discontinuity. The solid-terrain assumption is experimental, not a claim all graph types are solid.
- Pixel masks sample every 5 pixels with alpha threshold 150; intrusion is counted beyond a 3-pixel tolerance; reported intrusion-frame percentage counts frames above 1% sampled silhouette intrusion.
- Primary contacts are estimated, not ground-truth anatomical registration. No multi-contact support lock, authored pose sequence continuity, arbitrary expression support, or physical mesh interpolation yet.
- Subframe test at 60 Hz uses collision-checked rigid transformation only. Different drawings are never dissolved together.
- Timings are single workstation runs, not Chromebook measurements.

|Route|Original unoptimized intrusion frames|Original compiled intrusion frames|Expanded compiled intrusion frames|Original/expanded distinct drawings|Expanded compile time|
|---|---:|---:|---:|---:|---:|
|wall|8.6%|0%|0%|13 / 40|120 ms|
|curve|23.5%|0%|0%|5 / 17|270 ms|
|corner|16%|0%|0%|6 / 15|106 ms|

Subframe test (peak registration position step, held vs smooth, logical pixels):
- wall: 36.9 -> 29.52; neither exceeded the >1% sampled intrusion criterion.
- curve: 16.87 -> 6.75; neither exceeded the >1% sampled intrusion criterion.
- corner: 18.88 -> 15.1; neither exceeded the >1% sampled intrusion criterion.

**Decision:** continue with complete-drawing sequences and bounded rigid registration interpolation; reject untested limb mesh interpolation for now. Next art work requires explicitly sequenced climb, grip alternation and ledge recovery with hand/foot anchors and verified phase transitions. Do not seek more pose variants without deliberate timing.

## Running-cycle correction (following visual review)
- The independent pose variations were not a coherent stride. The fifth atlas contains 16 flattened cels, pre-rendered from the princess torso artwork with explicitly authored opposing leg and arm motions.
- Each half is six support drawings and two flight drawings. At 24 drawing frames/sec the entire cyclic sequence plays at 1.5 strides/sec in chronological order, with no phase-neighbor substitution for running.
- A planted shoe has a fixed graph-space support target for its stance interval. Offset correction is bounded; registration is not allowed to slide a planted cel between authored drawings.
- Flat synthetic test: 85 timeline frames, all 16 cels, zero sampled overlap, zero registered primary-anchor error, peak visual correction 6.9 logical px. The two distinct stance intervals and flight intervals and exact phase progression passed automated assertions.
- Limitations: the offline cels use reused, composited torso artwork; not hand-painted full-body cels. The registered contact point is a shoe pixel, not a physical ankle model. The new run cycle does not fix the unsequenced slope/climb/ledge families, or phase transitions into those movements. Production remains unchanged.
