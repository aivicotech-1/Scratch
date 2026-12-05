# Blocks Orbit 3D/XR Studio — verification and parity

Latest UI/UX pass verified on 4 December 2026 in desktop Chrome against the local build at
`http://localhost:8601/creative/index.html?editor=xr`.

## UI/UX refresh

- Separated tool navigation, project/edit actions, playback and viewport controls.
- Reworked the project chooser, empty state, template form and editor chrome using
  Blocks Orbit branding, consistent SVG icons, neutral panels and teal accents.
- Open on a concise scene tree with collapsed models and useful empty properties.
- Keep content layout fields before media and Apply actions visible while scrolling.
- Use accessible compact panels and full-width phone code/preview modes.
- Fixed menu Escape handling, panel focus restoration, mobile Run keyboard focus,
  Apply hover contrast and stale hidden Blockly data leaking between projects.

This refresh changes editor chrome, not authored project themes or scene data.

## Reference comparison

The live [PictoBlox XR interface](https://pictoblox.ai/) was opened, its default
project created, and its editor, hierarchy and object inspector inspected.
The official [Solar System tutorial](https://ai.thestempedia.com/example/solar-system-using-3d-and-xr-studio/)
documents configurable ellipse paths, copy/paste, perspective cameras, saved
states and transitions, and Content Creation blocks. The first five workflows
now have local implementations. This is functional coverage, not a claim of
identical internal code or complete interface parity.

## Added or corrected

- Scalar project variables: create/rename/delete, saved values, show/hide displays,
  set/change/read blocks, stable IDs and cross-scene runtime values. Deletion
  removes references across scenes and is undoable. Stop restores saved defaults.
  Eighteen operator blocks, including 14 math dropdown options, nested expressions
  and general If/Else branches. Shadow defaults survive serialization; branch waits
  and async values honor cancellation, with expression depth/step/text limits.

- Object-click and keyboard hats in Events, matching the documented
  [object click](https://ai.thestempedia.com/pictoblox-block/when-is-clicked/) and
  [key press](https://ai.thestempedia.com/pictoblox-block/when-key-pressed-3/) triggers.
  Visible-geometry picking uses the rendered camera; click/tap is separated from
  camera dragging. Keyboard choices include arrows, space, letters, numbers and
  any, with editor typing/shortcuts excluded. Distinct hats execute concurrently
  without reentering busy handlers. Stop/scene changes cancel pending actions.
  Event-only projects, stable IDs and project round trips are supported.

- Paragraph images: upload/replace/remove, descriptions, width/alignment/position,
  safe embedded formats, stale-upload cancellation and per-scene size limits.
  Paragraph buttons: add/remove/reorder, layout/alignment, scene destinations,
  stable Blockly events, keyboard focus and Stop cancellation. Both use existing
  styling, history and persistence. Appearance and Images & buttons shortcuts
  make the respective inspectors reachable on desktop and small screens.

- Appearance controls across all seven content types: seven font choices, Bold/
  Italic/Underline, seven theme presets and custom colors, background opacity,
  live draft preview and reset. Quiz/menu action colors follow the theme; text
  stays opaque. Six bundled fonts work without external font requests. Existing
  projects retain their appearance; style data survives all persistence paths.

- Content sliders, fractional status bars and navigation menus with range/style/
  layout settings, ordered items, toggles, scene links and 3D focus targets.
  Numeric/menu reporters, change/selection events and object-property commands.
  Slider dragging stays connected while blocks execute; queued updates coalesce.
  Stop cancels handlers and restores values, menu state, camera and starting scene.
- Content refresh preserves unanswered quiz selections; restarting clears them.

- Quiz authoring/playback: single/multiple answers, question images, explanations,
  3D focus targets, score/accuracy/review, restart and transient attempt state.
  Blockly events, score reporters, answer conditions, reset/start and cancellation.
- Content authoring for headings, paragraphs and buttons: drag, validated styling,
  background toggle, visibility, duplicate/delete, undo/redo and scene persistence.
- Button-click events, text/show/hide blocks, direct scene links and scene-change
  blocks; navigation cancels old actions and Stop restores the starting scene.

- A draggable, connecting 3D Blockly workspace with a Run event, motion/looks,
  camera/animation, wait/repeat, execution highlighting and per-scene persistence.
  Stop aborts pending waits, restores the edit scene and prevents late mutations.

- Blocks Orbit logo and teal header; wrapping toolbar and usable small-screen panels.
- Named animation states: capture, apply, update, reorder, remove, easing,
  transition duration, loop, undo/redo and project persistence.
- Perspective and orthographic cameras with field-of-view/view-height, zoom,
  near/far clipping, reset controls, preview/return and state animation.
- Per-object opacity, roughness, metalness, wireframe and cast/receive shadows,
  applied across compound models without replacing their part colors. Material
  presets and reset controls, validated project persistence and undo/redo.
- Main/AR scene-camera zoom and clipping settings with an undoable view reset.
- Ellipse sketches with width, height and point-count controls; closed paths.
- Explicit path selection, duration and detach. Followers honor path translation,
  rotation and nonuniform scale, travel by distance, and lose dangling references
  when a path is deleted. Undo restores the path and its references.
- Center-preserving object copy/paste, unique names and keyboard shortcuts.
- Hidden model parts cannot be picked through an invisible ancestor.
- Floor collisions now honor Bounce. Rotated rigid objects use correctly sized
  collision bounds; off-center models rotate about their physical center;
  hinge pivots and axes are converted into each body's local coordinates.
- Restoring an older backup initializes its scene collection. Switching/adding/
  removing scenes, restoring history/backups and starting Play cancel pending
  Python work to prevent late commands modifying a different scene.
- Pose-only animation preserves individual model part colors.

## Automated checks

All listed suites passed with no browser `pageerror` events:

| Suite | Result | Coverage |
| --- | --- | --- |
| `npm run test:xr-unit` | 110 tests passed | Model validation and round trips, history, navigation, Boolean geometry, soft-body simulation, path sampling, animation interpolation, camera values, rigid collision dimensions, rebound and hinges, content/quiz/widget validation, compilation and abort handling, legacy styling, input validation, theme text contrast, input-event validation, key normalization, independent event dispatch and cancellation, scalar variable validation/lifecycle, every operator/math option, nested branches, coercion, shadow/deletion handling and expression limits |
| `npm run test:xr-tools` | 11 browser groups passed | Primitive/text library, unique names, transforms, materials, visibility, hierarchy parts/reset, sketches/extrusion, paths, all Boolean operations, align/joints, scene settings, multiple scenes, behaviors/play/stop, OBJ, export/snapshot, navigation/isolate and four viewport sizes |
| `npm run test:xr-workflows` | 15 browser groups passed | Real animation/path/physics playback, state controls and reload, audio/video decoding and playback, listener volume/mute, background images, invalid imports, keyboard tools, XR capability messaging, backups, project import/export, search/filter/paging/rename/delete, driving controls, ellipse parameters, clipboard and camera preview/animation |
| `npm run test:xr-controls` | 5 browser groups passed | Material/shadow edits and rendered-shadow changes, compound colors, presets/reset/undo, save/reload/export/import, orthographic projection, preview zoom/clipping/resizing/reset, scene cameras and narrow layouts |
| `npm run test:xr-blocks` | 8 browser groups passed | Actual palette dragging and connection snapping, all initial scene commands, example/repeat/wait, cancellation, state animation/cameras, save/reload/export/import, scene separation, missing targets, undo/redo, text color and mobile navigation |
| `npm run test:xr-content` | 8 browser groups passed | Content creation/editing/dragging, background toggle, duplicate/delete/undo, literal text and validation, hidden state, click-driven mesh/text changes, wait cancellation, scene links/startup commands/loop limits, Blockly dropdowns, keyboard clicks, save/reload/export/import and narrow layouts |
| `npm run test:xr-quiz` | 8 browser groups passed | Question/image editing, reorder/duplicate/undo/validation, exact-set scoring, results/restart, real 3D focus and Stop restoration, event-driven mesh updates, score reporters and answer conditions, reset/cancellation, actual Blockly connections, image export/import, hidden scores, literal text, missing targets, keyboard and narrow layouts |
| `npm run test:xr-widgets` | 8 browser groups passed | Range/menu authoring and undo, actual continuous slider drag during block execution, real mesh/text/status updates, clamping and silent script setters, keyboard input and spin, item events/reporters, scene/focus navigation, Stop restoration, quiz selection/restart, cancellation, Blockly connections, save/reload/export/import, mobile spacing and missing targets |
| `npm run test:xr-content-style` | 7 browser groups passed | Every local font loads, bold/italic/underline, every preset on all content types, nested action colors, 0/40/100% background opacity without text fading, preview/custom/reset, invalid input, duplicate/undo/redo, legacy/save/reload/scene/export/import, runtime text/quiz/menu behavior, narrow layouts, keyboard controls and branding |
| `npm run test:xr-logic` | 9 browser groups passed | Real variable creation/rename/delete and validation dialogs, saved values and show/hide displays, actual nested Blockly connections, both branches, every operator/math option, click-to-score navigation, shared scene values, numeric/text coercion into mesh/Content actions, save/reload/export/import, cross-scene delete/Undo, concurrent changes, cancellation, runtime errors, narrow layouts and branding |
| `npm run test:xr-input` | 9 browser groups passed | Real Events palette and connections, 42 key choices, input-only programs, compound-object clicks/taps, camera drag/right-click/cancel filtering, nearest visible geometry and camera clipping, orthographic preview, specific/any/repeat behavior, editor typing/dialog/shortcut isolation, startup concurrency, Stop/scene cancellation, independent handlers, rename/save/reload/export/import, missing targets and narrow layouts |
| `npm run test:xr-paragraph` | 8 browser groups passed | PNG/JPEG/WebP upload/replace/remove, image sizing/placement, invalid and stale uploads, button authoring and literal labels, layout/duplicate/undo, stable event IDs, keyboard focus, Stop cancellation, direct/block navigation, real Blockly palette/dropdowns, persistence/import/export, styling, missing references and narrow layouts |
| `npm run test:xr-ui` | 7 browser groups passed | Project creation, every tool, object editing/undo/save, content layout and pinned Apply, four screen sizes, canvas/control separation, compact panels and keyboard focus, Escape/backdrop closing, playback/code transitions, independent project code, sticky close controls and hover text contrast |
| `npm run test:creative-xr` | 2 browser groups passed | Actual Python worker updates/persistence, simulation controls and exported project content |

The UI/UX refresh passed 112 unit tests and 103 browser groups across all
`test:xr-*` suites listed above, including the seven new interface groups.
Final runs passed without browser page errors. The separate Python-worker
`test:creative-xr` row retains its earlier result and was not rerun for this UI pass.
Touch and compact layouts use browser emulation, not physical device testing.

Browser groups contain multiple assertions; they are not counts of individual
buttons. Media tests use generated WAV and WebM samples. They verify playback
time and decoding, not human listening or every installed codec. Visual checks
cover 1440, 1024, 487 and 390 pixel widths. Small screens use closable Tools/Properties panels and a full-width
code or 3D preview workspace.

Run browser suites with the local server available on port 8601. Test accounts
use isolated browser contexts and their own local storage. Screenshots and JSON
results are written to `.cache/`.

## Remaining differences and unverified areas

- Scalar project variables, operators, general If/Else, object-click/keyboard
  events and quiz conditions are implemented. Lists, per-object variable scope,
  custom blocks, additional loops, sensing and collision/broadcast events remain
  incomplete. Python `XRObject` and behavior controls remain available.
- Content now includes headings, paragraphs, buttons, quizzes, sliders, status
  bars and menus, with fonts, background opacity, themes and paragraph images/
  buttons. The exact PictoBlox font/preset catalogue and authoring dialogs remain
  incomplete. Styling was compared with the official
  [Content Creation guide](https://ai.thestempedia.com/extension/content-creation-extension/);
  the local font choices and Blocks Orbit presets are not presented as an exact
  copy of its entire catalogue.
- Content uses browser screen overlays, excluded from WebGL snapshots/thumbnails
  and immersive headset rendering. Object-attached annotations and their dedicated
  navigation workflow are not implemented. Complete Content Creation parity is
  not claimed.
- Quiz configuration supports up to 100 questions with 2–8 options and embedded
  images, with local results only. PictoBlox's exact authoring dialog, all themes/
  fonts and unrestricted question count are not replicated.
- Face, hand and marker tracking are not implemented; unavailable templates remain
  labeled as such.
- The full PictoBlox model/environment/texture catalogue, its animated Tobi model,
  and general glTF/GLB skeletal-animation imports are not included. The library
  uses procedural models and geometry-only OBJ imports.
- Advanced mesh/curve editing, arbitrary object-origin editing, advanced material/texture settings and shadow-map tuning, additional specialized camera types and all physics joint
  types do not have one-to-one equivalents.
- Animation states cover object transforms, color and visibility. They do not
  implement PictoBlox's entire animation timeline or skeletal animation system.
- Physics uses approximate collision shapes and spring-based soft spheres;
  identical results to another physics engine are not guaranteed.
- Native AR/VR capability detection is checked, but real headset/controller,
  mobile immersive AR and tracking workflows require device testing.
- Actual pointer dragging of every gizmo handle, every third-party OBJ/media
  variant, low-memory browser behavior and cross-browser parity are not certified.
- Cloud publishing/accounts and translations remain outside this implementation.

The editor is usable locally, but complete PictoBlox parity is not established.
