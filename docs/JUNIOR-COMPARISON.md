# Junior reference comparison

Reviewed on 14 November 2026 against the public Junior editor at https://pictoblox.ai/ and the JavaScript files referenced by its entry manifest.

Latest regression audit: [18 November 2026](JUNIOR-AUDIT-2026-11-18.md), including robot controls, 997 image assets, 397 audio files, model photo fixtures, fixes and remaining parity differences.

Follow-up implementation: [Junior behavior and vector editing](JUNIOR-PARITY-UPGRADE.md), including reference motion timing, costume-pixel collisions, message restarts, Stop bubbles and the bundled vector paint editor.

## Evidence inspected

- `gate.e8424f152a0e020d2cdb.js` handles startup and bundle loading.
- `onboarding.6b4248e99ca719334beb.js` selects the horizontal Junior environment.
- `gui.59981a73c962f6bc06f5.js` contains separate Junior event, looks, motion, sound, and pen implementations. The comparison inspected their string tables and runtime methods, plus the live horizontal editor.
- Live inspection confirmed horizontal enclosing repeat blocks, inline numeric inputs, and piano note selection. Earlier comparison work supplied the category and argument artwork already in this repository.

The downloaded reference bundles and analysis scripts are not application dependencies and are not included in this repository. Blocks Orbit's runtime is independently implemented. No PictoBlox application JavaScript is loaded by the Junior page.

## Changes from this comparison

| Area | Previous behavior | Current behavior |
| --- | --- | --- |
| Control groups | Flat chains with separate end blocks | Visible nested repeat, forever, and key-condition bodies with insertion and movement of child chains |
| Numeric inputs | Separate keypad popup | Editable numeric fields directly on blocks |
| Motion | Immediate movement along fixed stage axes | Animated directional movement, rotation, hopping, and stage wrapping |
| Size | Changes of 15 percent | Growth of 50 percentage points per unit, with smaller shrink steps below half size |
| Instruments | Four oscillator waveforms | 21 named instruments with local Scratch music samples and piano-note preview |
| Sounds | Six fixed library sounds, one recording | Searchable bundled sound library, previews, multiple named recordings, and explicit recording save |
| Costumes | Global emoji changes | Per-character costume lists, library costumes, upload, paint, camera, rename, and delete |
| Characters and scenes | Emoji and solid colors | Searchable existing Scratch libraries, images, duplication, and visible selected-card delete buttons |
| Pen color | Generic swatches | Solid color choices plus continuous rainbow drawing, as requested |
| Painting | One brush | Brush, eraser, line, rectangle, ellipse, flood fill, text, color, width, flip, undo, and redo |
| Branding | Blocks Orbit header | Blocks Orbit header retained, including the logo and navy colors |

## Architecture and compatibility

- `web/junior/studio.js` owns project state, rendering, and execution.
- `boards.js` provides Board/Connect dialogs; `robot-connection.js` verifies firmware and manages USB/Bluetooth commands and replies. The selected board is stored under `orbit.junior.board.v1`; reload never reconnects automatically. Five robot palettes now expose 42 distinct Quarky/Wizbot block opcodes. See [Junior robot controls](junior-robots.md) for setup, coverage, protocol details and physical-testing limits.
- `structure.js` pairs the flat version-1 group markers for nesting. Existing projects are normalized on load. The `.orbitjr` format remains distinct from `.sb3` and PictoBlox project formats.
- `pen.js` draws solid and continuous rainbow strokes. As requested, the multicolor option now cycles hue with distance traveled rather than choosing one random color per block execution. The saved value `random` is retained for compatibility; existing projects using it now draw rainbow strokes. Pen up pauses drawing and color progression; choosing a solid color exits rainbow mode.
- `audio.js`, `music-catalog.js`, and `instruments/` provide sampled music. Instrument metadata and 43 MP3 samples come from the pinned Scratch music extension already included in this project.
- Sound playback uses Web Audio and the bundled `vendor/scratch-audio` decoder for legacy IMA ADPCM WAV files. This includes Grunt and other clips unsupported by native browser decoding. Stop cancels active sources and pending playback; recordings use the same playback path. Speech uses the browser/system speech engine and reports unavailable voices or playback errors.
- `library-catalog.js` references existing locally cached Scratch library assets. It does not fetch PictoBlox media. The normal deployment build must still package `web/library-assets`.
- `controls.js`, `library-view.js`, `paint.js`, and `ui-icons.js` provide the pickers, searchable libraries, raster image editing, and stage toolbar.
- Project imports validate asset identifiers and restrict embedded media to the expected data types. Recordings and painted images are included in saved projects.
- Local storage capacity varies by browser. Projects containing many photos or recordings should also be saved to a file.

## Validation

Run the local server, then run the browser suites with the project's Node installation.

```powershell
npm run dev
# In a second terminal
node scripts/test-junior-studio.cjs
node scripts/test-junior-parity.cjs
node scripts/test-junior-audio-assets.cjs
node scripts/test-junior-sound.cjs
node scripts/test-junior-pen.cjs
node scripts/test-junior-boards.cjs
```

The tests cover existing routing and editing, nested drag-and-drop and loop execution, instrument/sample loading, library selection, multiple recordings using a simulated microphone, painting undo/redo, simulated camera capture and track cleanup, project validation, and popup bounds at a narrow viewport. Chrome is required. They do not verify subjective audio fidelity or real camera/microphone hardware.

The Sound suites decode all 354 library sounds and 43 instrument samples, exercise both sound pickers, all 21 instrument choices, note preview, recording/save/import, microphone cleanup, and stopping during a download. Speech lifecycle checks mock only the OS speech boundary; a separate system speech probe reports whether the installed engine completes an utterance.

## Remaining differences

Board connection UI follows the [official Junior workflow](https://ai.thestempedia.com/wp-content/uploads/2025/05/SM_G1_AS14.pdf). Browser permissions and connection lifecycle follow the [Chrome Web Serial](https://developer.chrome.com/docs/capabilities/serial) and [Web Bluetooth](https://developer.chrome.com/docs/capabilities/bluetooth) APIs. USB baud rate is configurable; Bluetooth discovers the firmware service (0xF005), with an explicit all-devices option for renamed devices. Tests simulate the hardware APIs and cover successful connections, cancellation during opening, permission denial, disconnects, unplug events, and unsupported browsers. Physical Quarky/Wizbot compatibility remains unverified.

This comparison does not establish complete PictoBlox parity. The following are still distinct or unimplemented.

- PictoBlox accounts, cloud projects, firmware uploading, and private device services; direct Junior USB/Bluetooth control is implemented separately.
- Its complete proprietary character/background collections. Blocks Orbit includes six original Orbit robot poses (with provenance in `web/junior/art/tobi/PROVENANCE.md`) and the bundled Scratch libraries. The historical path remains for project compatibility.
- The full vector paint toolset is now available through **Paint → Vector editor**; its entry flow and layout still differ from the reference.
- Motion timing and costume-pixel collision handling have been aligned with the inspected reference, but frame scheduling, rendering, speech voices, and every submenu's pixel layout are not certified identical.
- PictoBlox project-format interoperability and a full catalog of its Junior extensions.

## Junior Face Detection

Connection handling in `block-drop.js` uses visible block joints and nested
openings, with a teal preview marker before release. Palette clicks insert after
the selected child inside its group. Face and hand blocks explicitly retain their
own artwork when nested in Control blocks. Run
`node scripts/test-junior-connections.cjs` to check snapping, reconnecting stacks,
nested insertion, zoom, Undo/Redo, cancelled drags and nested face-block styling.

The red category has six blocks: CameraSwitch, Analyse image, Count faces,
Guess emotion, Move with face, and When expression detected.

- CameraSwitch offers on, off, and flipped. Stop scripts also releases the camera.
- Analysis offers show/hide bounding boxes. Count, expression, tracking, and the
  condition analyze a fresh frame too; place them inside Forever for repeated use.
- The tracking picker offers left eye, right eye, mouth, nose, and face. Face
  follows the center of the first detected face's bounding box; other choices
  follow their landmark, with coordinates matching the camera preview. Older
  saved projects using chin or eyebrow values still run, but those choices are
  no longer in the menu.
- Movement and expression pickers use compact, three-column icon tiles. Names
  remain available as hover tooltips and accessible button labels.
- The conditional supports angry, disgusted, fearful, happy, neutral, sad, and
  surprised. It executes its nested blocks once when the first face's estimated
  label matches. Without a detected face it skips the body.
- Old `off` blocks and `follow` blocks without a value remain supported.

`face-model.js` loads pinned, self-hosted face-api 1.6.7 SSD MobileNet, 68-point
landmark, and expression models from `web/junior/vendor/face-api/` on first use.
Runtime and weights total about 7.6 MB. Camera permission is requested only when
a camera/analysis block runs. Processing stays in the browser; no frames are
uploaded. HTTPS or localhost is required for camera access. Expression labels
estimate visible expressions, not internal feelings, and are not always accurate.

Run `node scripts/test-junior-face.cjs` for UI, runtime, camera lifecycle, legacy
project, and local model checks. Browser tests use a simulated camera and do not
establish real-world detection accuracy or hardware compatibility.

## Junior Human Body Detection

The extension chooser now enables Human Body Detection. Its **Human Body**
category implements the five blocks in PictoBlox's Junior `posenet` palette:

| Block | Submenu / behavior |
| --- | --- |
| Camera switch | On, off, flipped; shares the camera with Face Detection. |
| Analyse hand | Show or hide the 21-point hand overlay. |
| Move with hand | Thumb, index, middle, ring, little fingertip, or palm. |
| Guess finger sign | Say the first hand's estimated sign, or “No hand detected”. |
| When sign detected | Run nested blocks for 1–5, Up, Down, Left, Right, Ok, U, or L. |

Menus preserve the functional order and use original Blocks Orbit icon tiles. Camera permission is requested
only when a relevant block runs. Sign, movement, and conditional blocks analyze
a fresh frame; use Forever for continuous updates. Stop clears overlays,
releases the camera, and discards any pending inference result. Tracking matches
the mirrored preview. Imports restore the category when a project uses its blocks.

Junior's reference category is hand-focused; the full editor's 17-body-point
PoseNet blocks are not part of this Junior palette. `body-model.js` loads a local
MediaPipe Hand Landmarker and original geometric gesture rules in `hand-signs.js`. No PictoBlox sign model or weights are bundled. The current Hand Landmarker
differs from the reference's older TFJS detector, so exact prediction parity is
not claimed. Camera quality, pose and lighting affect recognition.

The landmark model, runtime and fallback WASM assets are copied
by the existing web build. See their provenance and licenses in `vendor/hands`
and `art/hands`. No images are sent to a server.

Run `node scripts/test-junior-body.cjs` with localhost running. It checks every
menu, extension coexistence, landmark transforms, all sign branches, nested
groups, import/export, real model loading and camera cleanup. An optional
`ORBIT_HAND_FIXTURE` JPEG exercises real positive hand detection. Mocked results
in execution tests verify control flow, not real-world recognition accuracy.
