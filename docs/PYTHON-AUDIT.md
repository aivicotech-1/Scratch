# Python Editor verification — 22 November 2026

## Final result

The website rebuilt successfully (webpack, 210817 ms). Packaging then restored
1,347 checksum-verified library assets and license/source notices.

Ten existing regression suites passed, including the two corrected reruns.
Three new-feature suites passed. Notebook welcome navigation and narrow-screen
tools/serial dialog checks also passed. No GitHub push or deployment was performed.

| Suite | Verified behavior |
| --- | --- |
| test-py-editor-audit | Navy/teal branding, Settings, Save across tabs, shared storage, REPL recovery |
| test-py-editor-transitions | New/Import from Sounds, responsive navbar, state preservation |
| test-py-editor-controls | Formatting, basic completion, clipboard, indentation, replacement, terminal, NumPy |
| test-py-editor-tools | Packages, installed NumPy, extension chooser, notebook shared variables |
| test-py-editor-layout | Stage/editor geometry, run, menus, terminal expansion and narrow layouts |
| test-py-editor-files | Media/folder import, syntax checking, file I/O, automatic output collection, export/recovery |
| test-py-editor-menus | Sprite/backdrop action menus, new painter, libraries/uploads, keyboard/click-away |
| test-py-editor-sounds | Recorded library samples decode/play/stop; upload/delete/undo, volume/pitch, recovery |
| test-py-editor-starter-art | Legacy project migration, custom cat preservation, names/scripts/positions, Python logos |
| test-py-editor | Real Python, stdlib, sprite bridge, REPL/input/errors, infinite-loop Stop, Pen, export/recovery |
| test-py-editor-debug-serial | Actual line breakpoints, into/over/out, locals, Stop while paused; simulated USB RX/TX/baud/endings/disconnect |
| test-py-editor-new-features | Expanded Sprite/Stage API, timed speech, generated files, per-sprite sounds, waveform operations, backdrop paint, archive roundtrip |
| test-py-editor-vision-robots | Static signatures, folder moves/collisions, real object/body inference, model loading, robot packet generation, safe Markdown, direct Notebook entry |

The recording-ownership test uses a simulated microphone: switching sprites
during recording retains the recording with its original sprite and releases
the stream. Actual microphone quality is not verified.

## Initial failures and resolutions

The clean editor build removed web/dist/library-assets. The sound suite therefore
could not add Meow. Running the existing package-web-assets.cjs restored all 1,347
verified resources; the sound suite passed afterward.

The legacy-starter fixture renamed a sprite but retained the new per-sprite sound
map under its old name. That is invalid modern metadata rather than a legacy
project. Removing that map from the fixture accurately simulates the old format;
migration/preservation then passed.

Those initial failures remain in .cache/py-editor-audit-results.json and the
original audit logs. Rerun evidence is in test-py-editor-sounds-final.log and
test-py-editor-starter-art-final.log. The final-results ledger preserves both
initial and final status; it does not rewrite the original audit as all passing.

## Vision and hardware evidence

- EfficientDet detected cat and dog from the public MediaPipe sample.
- Pose Landmarker detected the person in a public sample and returned 17 mapped
  landmarks.
- Face and hand models loaded and returned no detections for a blank canvas.
  Positive face/hand camera accuracy was not tested in this update.
- Python Quarky movement/stop commands produced the expected binary packets
  through a simulated transport.
- USB receive/send, baud selection, CRLF, Python serial access, panel close and
  stream/port cleanup used a simulated Web Serial port.

No physical board was available. Live camera/microphone accuracy, perceptual audio,
robot firmware and motor/sensor behavior remain manual checks.

## Archive evidence and remaining differences

An official PictoBlox Costumes Python .sb3 was downloaded and inspected as a ZIP.
Import preserved its ppy scripts, six Tobi costumes and sound data. Export used
the same project.json/ppy layout; re-import into Blocks Orbit succeeded.
Opening that export in the current PictoBlox app remains unverified.

The implementation is not full PictoBlox parity. Unsupported areas include the
complete extension/API catalogue, clones and full event semantics, four graphic
effects, pixel-perfect collision, some archive metadata/rotation centers and full
Jupyter output/kernel interoperability. Models can produce different predictions.

Accounts, cloud sharing, translations, firmware upload and Upload mode remain
excluded as requested. Desktop native packages/drivers are outside the browser
runtime. See PYTHON-EDITOR.md and PYTHON-PARITY.md for usage and exact limits.

## Sound library verification — 2026-11-22

The Python sound chooser uses 354 real recordings from the bundled library.
Added Preview/Stop, tag search and categories, a single normalized 8-bit category,
and validation before adding a recording. Back, Close and Escape stop previews.
The chooser retains Blocks Orbit styling at desktop and 390px widths.

- All 354 files decoded successfully with the production decoder.
- Full-length offline audio rendering passed for every recording: finite,
  non-silent samples and no truncated output (896.34 seconds of source audio).
- Each recording also started and stopped through production browser playback;
  these live checks used short excerpts, not full-length listening.
- UI checks passed for preview, categories/search, duplicate names, adding,
  reload, Python playsounduntildone completion, network-failure retry and dismissal.
- Existing upload, delete/undo, volume, pitch, recovery and custom-tone checks passed.
- An initial UI test used an incorrect Python method name; it was corrected to
  playsounduntildone and the UI suite passed on rerun.
- No physical speaker listening or exact PictoBlox catalogue comparison was performed.

Tests: scripts/test-py-editor-sound-library.cjs and scripts/test-py-editor-sounds.cjs.
Per-recording results: .cache/python-all-sounds-report.json.
The --ui-only option skips the full-library audit when only UI tests need rerunning.

## Python costume editor verification — 2026-11-22

Replaced the simplified canvas with the locally bundled Scratch paint editor,
using Blocks Orbit branding. The shared Junior paint entry supports Python
autosave sessions while retaining Junior's explicit Apply drawing workflow.
The Python scene format preserves optional SVG source and rotation-center fields
alongside PNG previews. New sprite-library SVGs retain their source.

Verified through real browser drawing gestures and saved-image assertions:

- Vector brush, line, rectangle, ellipse, text, selection, group/ungroup,
  copy/paste/delete, undo/redo and flips.
- Reshape points, Curved/Pointed, layer forward/backward/front/back,
  moving, resizing, rotation, and keyboard cut/paste.
- Solid/horizontal/vertical/radial fills, color/saturation/brightness,
  gradient stops/swap, transparency, outline width and eyedropper interaction.
- All nine font options, brush/eraser sizes, vector-to-bitmap conversion,
  bitmap drawing/erasing/filling/text, filled/outlined shapes and thickness,
  bitmap clipboard/flips, bitmap-to-vector conversion and zoom controls.
- Costume naming, library selection, multi-image upload, duplicate/delete/restore,
  PNG/SVG export, vector-source recovery after reload and archive roundtrip.
- Up/down and drag ordering, programmatic costume selection, expanded layout
  and scrolling on narrow screens.
- Camera capture with Chrome's simulated camera; physical camera not tested.
- Existing sprite-library, Python/layout, asset-menu and Junior paint bridge
  regression suites passed without browser exceptions.

Testing found and fixed color-picker Escape deselection, missing font inlining,
unconnected up/down handlers, and stale paint canvases after programmatic costume
changes. Several test selectors/coordinates were corrected to use actual popover
elements, localized font entries and empty bitmap areas rather than existing
selected shapes. Color edits are checked after closing the picker, when upstream
commits them. The final ordering fixes were verified with the focused
--management-only run after the other extras checks had passed.

Relevant scripts:
- scripts/test-py-editor-costumes.cjs
- scripts/test-py-editor-costume-tools.cjs
- scripts/test-py-editor-costume-extras.cjs
- scripts/test-py-editor-sprites.cjs
- scripts/test-py-editor-layout.cjs
- scripts/test-py-editor-menus.cjs
- scripts/test-paint-bridge.cjs

Use scripts/build-paint-editor.cjs to rebuild just the paint bundle without
cleaning the rest of web/dist. The regular build-scratch-web.cjs also includes it.
The full project's exact current PictoBlox parity is not claimed. Existing PNG
artwork is not automatically traced into paths, and generic external .sb3 targets
continue to use PNG previews; Blocks Orbit backups retain editable SVG sources.

### Backpack access fix (2026-11-22)
- Added Save to Backpack to the Costumes toolbar and Save current costume to Backpack to the chooser, including its empty state.
- Saved items autosave with the project and retain editable SVG source and rotation centers when reused as sprites.
- Verified both visible save paths, chooser selection, reload, vector metadata, and narrow layout with scripts/test-py-editor-backpack.cjs; all passed with no browser errors.


## Sprite behavior and full backdrop editor — 2026-11-22

Implemented all seven graphic effects, temporary clones and clone-start callbacks,
broadcast/wait, flag, key, sprite/stage click and backdrop callbacks, cooperative Run
All file execution, alpha-mask sensing, layer reordering, and canvas-aware snapshots.
The backdrop dialog now hosts the full shared paint editor with editable SVG source,
PNG stage previews, export, draft Save/Cancel, unique names and direct Stage-column Edit.

Passed browser checks:
- test-py-editor-sprite-behavior: seven effect pixel changes and clear/change, clone
  state/deletion/clone-start, inherited broadcasts, key/click/flag/backdrop events,
  cross-file listeners, opaque/transparent/hidden/ghost/rotated/flipped collisions,
  effect/rotation/layer persistence, no browser exceptions.
- test-py-editor-sprite-lifecycle: concurrent files and isolated sprite scopes,
  Run All/green flag restart, Stop cleanup, clones excluded from saves, edge sensing,
  relative/absolute layers and complete stage snapshots.
- test-py-editor-backdrop-tools: vector shapes/brush/text, select/group/ungroup,
  copy/paste/delete, undo/redo, flips, gradients, SVG export, editable SVG reload,
  bitmap shapes/brush/eraser/fill/zoom, Save/Cancel/Close/Escape, duplicate-name
  validation, CSS gradient loading and narrow layout.
- test-py-editor-backdrop-geometry: exact colored-region coordinates through bitmap
  to vector to bitmap, unchanged save, archive roundtrip and direct Edit access.
- Existing costume suite, advanced shared paint sub-controls, sprite library,
  asset menus and Python scene/audio/archive regression suites passed.

Testing found and fixed lost click events during a canvas refresh, reopening a
recently closed dialog, and 2x bitmap coordinates stretching/misplacing backdrops.
One backdrop test observer was missing after reload; the test was corrected and
passed. Regression tests were updated for the intentional canvas sprite renderer
and full paint iframe instead of the removed simple backdrop canvas.

Scope limits: these checks cover the listed behavior, not a byte-for-byte PictoBlox
implementation or every possible script. Effects follow the local scratch-render
coordinate formulas; browser rasterization may differ. Collision samples stage
pixels. CPU-bound code must yield for concurrent callbacks. No physical hardware,
camera or microphone testing was part of this sprite/backdrop update. No deployment.

Final runtime regressions also passed: test-py-editor (real Python, REPL, input,
tracebacks, infinite-loop Stop/restart, imports, Pen, export/recovery and narrow
layout) and test-py-editor-debug-serial (stepping, breakpoints, paused Stop and
simulated serial). The first runtime run caught stale x/y/size/direction fields
after direct sprite events; routing selected-sprite updates through the existing
UI updater fixed this, and the runtime suite passed on rerun.
