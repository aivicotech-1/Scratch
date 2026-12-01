# Junior audit — 18 November 2026

## Result

The automated audit passes after the fixes below: **18 browser/runtime suites,
plus one independent reference-menu compatibility suite**. This is a tested
Blocks Orbit Junior implementation, **not a certification of complete PictoBlox
equivalence**. Real hardware, real-world detection accuracy, exact rendering and
timing, and the differences listed below remain outside that claim.

The audit covered all six core palettes (43 visible blocks), Face Detection
(6), Human Body (5), and the five robot palettes (42 distinct robot opcodes).
That is **96 distinct visible block operations**, with additional internal and
legacy project opcodes. Coverage varies by operation: browser execution, UI
checks, reference enum comparisons, model fixtures, or simulated hardware.

## Reference checked

The public [PictoBlox editor](https://pictoblox.ai/) still referenced these exact
bundles when checked for this audit:

- `gui.59981a73c962f6bc06f5.js`
- `gate.e8424f152a0e020d2cdb.js`
- `onboarding.6b4248e99ca719334beb.js`

Their previously inspected Junior implementations and decoded menu definitions
were used for comparison. The [official Junior guide](https://ai.thestempedia.com/docs/pictoblox/pictoblox-tutorials/getting-started-with-junior-blocks/)
also describes the six core categories, face/body extensions, and board selection.
Blocks Orbit's runtime was exercised in desktop Chrome. Reference source
inspection and enum checks are not the same as running every program in both apps.

## Fixed during this audit

1. **Paint an existing library backdrop:** the paint editor now starts with the
   selected library image instead of an empty canvas.
2. **Replace a backdrop with a solid color:** selecting a color now removes the
   previous library asset as well as a custom image, so the new color is visible.
3. **Malformed saved projects:** nested null entries and arrays are rejected by
   validation instead of throwing from scene, sprite, script, block, costume, or
   recording checks.
4. **Repeated paint flips:** flipping mirrors pixel data directly, avoiding
   color/alpha changes introduced by canvas image resampling. A double flip
   preserves every tested pixel.

Two outdated tests were also corrected. The mode test now checks the current
Junior iframe rather than the retired Blockly-based Junior UI. The hand-menu
test distinguishes the audio decoder from AI model downloads and separately
asserts that menus do not request camera permission.

## Evidence and coverage

| Area | Result and scope |
| --- | --- |
| Entry and navigation | Direct `#junior`, welcome/Home/re-entry, branding, categories, project persistence and reload passed. |
| Block editing | Horizontal snap, snap preview, reconnection, nested groups, child insertion/detachment, zoom, undo/redo and cancelled/outside drops passed. |
| Motion and looks | Directions, heading, turns, hop, wrapping, home/grid/random positions, visibility, size, mirror, speech bubbles and costumes passed runtime checks. Six Tobi poses and costume cycling passed. |
| Events and control | Flag, broadcast/receive, key press, held key, tap, sprite/edge collision, nested/zero-count loops, wait, forever cancellation and Stop passed. |
| Scenes and projects | Scene switching and destination flag behavior, duplication, rename/delete, library selection, `.orbitjr` save/import and malformed input checks passed. |
| Painting | Brush, eraser, line, rectangle, ellipse, fill and text; undo/redo, clear, flip, apply, backdrop editing and PNG export passed. |
| Pen | Down/up, stamp, width, solid color, erase and continuous rainbow passed, including pixel checks and saved color behavior. |
| Sound | **397 files** (354 sounds and 43 instrument samples) loaded and decoded. The 21 instruments, notes, preview, recording/save/import/cleanup and Stop passed. Microphone input and speech-engine lifecycle were simulated. |
| Image libraries | **997 unique** sprite, costume and backdrop images loaded and decoded successfully. This verifies file availability/decoding, not identical PictoBlox media content. |
| Face Detection | Six blocks and menus, count/conditions/tracking, no-face handling, mirroring, lazy models and cancellation passed. Actual local inference on the existing photo fixture found **3 faces**, landmarks and expression estimates. |
| Human Body | Five blocks, six tracking options, all 12 sign-condition branches, no-hand handling, nesting, mirroring and cleanup passed. Actual local inference on the existing hand photo returned **21 landmarks** and label **5**. |
| Robots | All exposed command/menu values exercised through simulated USB and Bluetooth. Byte fixtures, firmware mismatch, sensor frames, nested conditions, request serialization, Stop, timeouts and cancellation passed. **No physical board was tested.** |
| Reference menus | Independent fixtures checked 16 robot-menu value/order lists, five robot palettes, core palette counts, and face/hand options. |
| Narrow layouts | Existing suites checked popover bounds, library close controls, sound controls and robot palette access at narrow viewport widths. This is not exhaustive device coverage. |
| Served files | All **225 files** under `web/junior` matched their localhost `web/dist/junior` copies by SHA-256 after the fixes. |

The first attempted browser run could not reach the stopped localhost server.
It was restarted and those tests were rerun; connection-refused results were not
treated as application failures. The final full run completed all 18 suites;
the subsequently added reference compatibility suite passed separately.

## Remaining differences from PictoBlox

- **Intentional:** Blocks Orbit branding and the requested continuous rainbow
  pen. PictoBlox's inspected multicolor option selects a random color per run.
- **Media and services:** this app uses Scratch libraries and selected Tobi
  poses, not the complete PictoBlox media catalog. PictoBlox accounts, cloud
  projects, courses, firmware-upload tooling and private services are not reproduced.
- **Project format:** `.orbitjr` is Blocks Orbit's format; PictoBlox project
  interchange is not implemented. The separate Scratch editor retains `.sb3`.
- **Runtime fidelity:** motion scheduling, collision geometry, size bounds,
  speech voices, exact pixels and every popup layout have not been established
  as identical. The Junior paint editor is raster-based, not full vector editing.
- **AI:** the hand landmark detector differs from the inspected reference
  detector. Mocked branch checks and one positive photo per model do not prove
  real-world accuracy or identical predictions for all people and gestures.
- **Robots:** compatible live-mode firmware is required. Real motor direction,
  distance, calibration, sensor behavior, LEDs, sound, and Neo/Maxx revision
  compatibility still need physical-board checks. See [robot setup](junior-robots.md).
- **Hardware interruption:** stopping a pending robot reply disconnects to
  prevent a stale response from completing a later command. This is deliberate
  cancellation behavior, not a claim of identical connection UX.
- **Platform:** tests used desktop Chrome on Windows. Other browsers, mobile
  devices, real microphone recordings and OS voice/device combinations need
  separate verification.

## Run the checks again

After dependencies and the website build are available, use two terminals:

```sh
npm run dev
```

```sh
npm run test:junior-all
```

The runner now discovers **19 suites**, checks server health first, runs two
isolated test processes at a time and reports failures without hiding them.
Machine-readable results and per-suite logs are saved in
`.cache/junior-audit/`; screenshots are in `.cache/`. These are local evidence,
not files to publish with the website.

Optional positive photo inference is enabled by `ORBIT_FACE_FIXTURE` and
`ORBIT_HAND_FIXTURE`, pointing to local JPEG files. Without those variables,
the suites still load the real models and check blank-frame inference but skip
positive-photo assertions. Camera/microphone lifecycle tests use simulated
devices; robot tests never command a physical device.

## Physical checks still required

1. Run the face blocks with your webcam: on/off/flipped, analyze, count, each
   tracking part and expression branches. Compare actual output across lighting
   conditions; expression labels are estimates of visible facial expressions.
2. Run hand analysis/tracking and all 12 gestures with the real webcam. Check
   mirrored and unmirrored movement and Stop releasing the camera.
3. Record and replay your microphone, try system speech voices, then stop and
   reopen recording to confirm device cleanup.
4. Follow the [Quarky/Wizbot test steps](junior-robots.md#testing-each-section)
   with the actual board/model and firmware. Confirm movements, LEDs, inputs,
   line-following, servo and physical disconnection behavior.
