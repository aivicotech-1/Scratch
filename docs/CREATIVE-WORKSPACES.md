# Paint, 3D/XR and Machine Learning

Open these cards on the Blocks Orbit welcome screen, or use `/#paint`, `/#xr` and
`/#ml`. The modules are adapted from the user-provided Block-Studio repository,
commit `d22376f9c6a0d28ec47cf2f024936c89383eff71`. Original project formats remain
readable. Blocks Orbit uses separate browser storage and retains its own branding.
The existing Junior, Python Editor and Notebook implementations are preserved.

## Paint

Brush, eraser, bucket fill, text, geometric shapes, object selection/movement,
eight-handle resize, rotation, curve editing, multi-selection, grouping, stamping,
flips, layer ordering, undo/redo, zoom/fit, custom
colors, outline widths and camera/image import are available. The + menu opens searchable
 sprite (including Tobi), backdrop and emoji pickers, or image upload. File exports PNG
or editable `.paint.json`; File also exports SVG. Reopening and local recovery retain objects,
curves, transforms and groups.

There are 16 shape tools and six bundled fonts. Select Text and type directly on the
canvas. Enter commits, Shift+Enter adds a line, and Escape cancels. Double-click
existing text to activate Text and edit it; choose Select to move it. Font styles
appear only while Text is active. Tool changes refit the canvas before editing or
dragging, and Enter returns to Select.

Stamp creates a copy directly over the selected artwork and switches to Select.
Drag the selected copy away to reveal the original. Each stamp can be undone;
keyboard copy/paste retains its separate offset-paste behavior. The trash button
deletes the current selection; File → Clear painting clears the whole canvas
with confirmation. Both operations support Undo.

**File → Use as costume / Use as backdrop** asks for Blocks, Python Editor or
Python Notebook, then transfers the artwork into that workspace. Transfer is
explicit and stays on this browser origin. A Blocks project remains open when
visiting another workspace in the same tab. Export projects before closing the
tab; preserved in-memory Blocks state is not a substitute for a saved file.

Select exposes eight resize handles and a round rotation handle above the artwork.
Hold Shift while rotating for 15-degree steps or while corner-resizing to preserve
proportions. Shift-click adds/removes objects; dragging on empty canvas makes a
selection rectangle. Ctrl+A selects all selectable artwork. Group/Ungroup keeps
objects together; movement, resize, rotation, flips, stamp, clipboard and deletion
work on the selection. Undo clears selection; reselect the artwork to continue.

Reshape provides Move, Add, Delete, Smooth and Corner point controls. Click a path
to add a point (or double-click it), click a node to select it, and drag the small
round tangent handles to change a curve. Delete preserves the minimum point count.
Ellipse, heart and rounded-rectangle shapes convert into editable cubic paths.

SVG uploads retain common shapes, paths, compound paths, gradients and transforms.
SVG library sprites such as Tobi import as grouped editable parts; use Ungroup
before editing an individual part. Raster assets and emojis remain bitmaps.
Unsupported library SVG features fall back to the existing bitmap import. Uploaded
SVGs with unsupported clipping, filters, external resources or active content are
rejected with a message. SVG export includes ordinary visible vector markup and
embedded project metadata so Blocks Orbit can restore erasers, images and groups.

Limits: 960×720 canvas, 500 objects, 40 undo states; this is not a full SVG-spec editor.
This standalone Paint editor is separate from the existing Scratch costume/backdrop painter.

## 3D and XR Studio

### Studio layout and navigation

The Blocks Orbit tool rail separates Scene, Library, Sketch, Modeling, Behaviors,
Animation, Content, Python and Backups from playback and project actions. New
projects open on the scene list; model parts start collapsed, with project objects
listed before system cameras and lights. Select an object to open its properties.

Transform controls and camera navigation sit outside the authored scene canvas.
Content properties put text and layout before advanced media, with Appearance
and Images & buttons shortcuts and a pinned Apply footer. Project creation,
filters, icons, spacing and editor colors use the Blocks Orbit visual style.

At tablet/phone widths, **Tools** and **Properties** open panels with close buttons,
Escape support and keyboard focus handling. On phones, code uses the full workspace;
**Run/Play** opens the 3D preview, and **Go to Code** returns to editing.
**Learn**, project statistics and secondary options are in the header **•••** menu.

### Editing features

Create projects from seven usable templates or import `.xr.json`. The studio
includes primitive and procedural objects, layers, material/transform controls,
gizmos, scene settings, multiple scenes, camera views/navigation, sketch extrusion,
closed ellipse paths with configurable point counts, explicit path assignment and timing,
Boolean solid modeling, alignment, physics/joints, behavior cards, and
audio/video or geometry-only OBJ imports. Save, backups, undo/redo, snapshots and
project export operate locally. Play previews simulation; Stop restores the edit
state. Source controls and validation are retained.

The **Animation** panel captures named object or camera states, with transition
durations, linear/ease-in-out/step easing, looping, reordering, update/removal and
undo. Two or more states override physics and path motion for that object.
**Library → Camera** adds a camera with perspective or orthographic projection,
zoom, near/far clipping, view-height and reset controls. **Preview camera** shows its view
and **Return to editor view** restores orbit navigation. **Copy/Paste** (Ctrl+C/V)
preserves the object origin, while Duplicate offsets the copy.

The object inspector includes **Material & shadows** controls for opacity,
roughness, metalness, wireframe, and casting/receiving shadows. Changes apply
to all model parts while preserving their individual colors. Selecting a material
preset resets its numeric material overrides; shadow choices remain independent.
Unsupported controls are disabled for text, paths and video. Camera settings
can also adjust the main/AR scene cameras. All new settings support save/export
and undo/redo; existing projects use their original preset defaults.

See [XR test results and parity limits](XR-TEST-RESULTS.md) for the verified scope.

**Go to Code** opens a real Blockly workspace beside the 3D viewport. Connect
blocks below **when Run clicked**, then choose **Run blocks** (or Play).
The first palette supports move/go-to XYZ, rotate, uniform size, show/hide,
color, camera switching, saved animation playback, wait and repeat.
**Add example** inserts a connected repeat/move/wait/rotate program for the
selected object. Stop cancels waits and restores the scene's original editing
pose. Programs save per scene, with undo/redo and project import/export.

Commands within a stack execute from top to bottom. Startup stacks execute sequentially;
separate object/key event handlers can run concurrently. Blocks use stable object IDs;
a missing target produces an error before the scene runs. Objects controlled
by blocks temporarily bypass automatic behaviors and physics to avoid conflicting
movement. Saved animation playback runs once and waits for completion. Editing
blocks while running stops the run. Project variables, operators and general
If/Else are supported; lists and general sensing remain future work. Object-click/key events, quiz answer conditions,
button-click and slider-change/menu-selection events and the content tools below
are available.
Limits: 300 serialized blocks, 100 connected serialization levels, 16 nested
control blocks, 32 expression levels, 100 iterations per repeat, 60 seconds per
wait and 10,000 execution/evaluation steps per handler.

**Variables, operators and conditions:** in **Go to Code**, choose the orange
**Variables** category and **Make a Variable**. Names must be unique ignoring case.
Use **Manage Variables** to rename/delete variables, edit their saved values, or
show/hide the value displays. A variable block's context menu also provides Rename
and Delete. Variables are shared by all scenes in the project; up to 100 variables
are supported. Saved values can be numbers, text (up to 2000 characters) or Booleans.

The palette provides the variable reporter and **set [variable] to ()**, **change
[variable] by ()**, **show variable** and **hide variable**. Orange value displays
update during Play. Scene navigation retains runtime values; Stop and starting
a fresh run restore saved values and visibility. Save/export stop playback first,
so temporary scores do not overwrite saved defaults. Definitions and programs
survive undo/redo, backups, reload and export/import. Renaming uses stable IDs.
Deleting removes that variable's blocks from every scene; any emptied value slots
may need a replacement reporter. Project Undo restores the deleted variable and
its blocks. These variables belong to the XR block runtime, not Python globals.

The green **Operators** category includes:

- Add, subtract, multiply, divide, modulo, round and pick random.
- Less than, equals, greater than, and, or and not.
- Join, letter of, length of and contains.
- The math dropdown: abs, floor, ceiling, sqrt, sin, cos, tan, asin, acos, atan,
  ln, log, e ^ and 10 ^. Trigonometric angles use degrees.

Expressions nest inside each other and connect to value inputs in Variables,
Content, Widgets and the object-property command. Comparisons use numbers when
possible and otherwise compare text without case sensitivity. Contains is also
case-insensitive. Random supports reversed bounds and inclusive whole-number
ranges; decimal inputs select a continuous range. Letter positions start at 1.
As in Scratch-style arithmetic, division by zero can produce Infinity or NaN;
these can be displayed, but nonfinite object transforms are rejected. Expressions
and runtime strings remain bounded, and no JavaScript source is evaluated.

In **Control**, **if () then** and **if () then else** accept comparison/Boolean
expressions as well as the existing quiz-answer condition. A condition is checked
once per activation, the chosen branch runs, and the next connected command
continues. An empty condition is false. Branches can nest and contain waits or
repeats; Stop cancels them, including a pending value evaluation.

For a quick test, make **Score**, connect **When Cube is clicked** → **change Score
by 1** → **if Score > 2 then ... else ...**, and press **Play**. Use a Content text
command in each branch, or navigate to another scene when the score reaches 3.
The value display increments on each click and returns to its saved value on Stop.

References: PictoBlox [XR Variables](https://ai.thestempedia.com/extension/3d-and-xr-studio-variables/),
[XR Operators](https://ai.thestempedia.com/extension/3d-and-xr-studio-operators/),
[XR If/Else](https://ai.thestempedia.com/pictoblox-block/if-then-else-2/),
[random](https://ai.thestempedia.com/pictoblox-block/pick-random-to/) and
[round](https://ai.thestempedia.com/pictoblox-block/round/).
This adds scalar project variables; lists, per-object variable scope, custom
blocks, additional loop types and complete PictoBlox parity remain outside it.

**Object-click and keyboard events:** open **Go to Code → Events**. Drag
**When [object] is clicked** or **When [key] key pressed** into the workspace and
connect motion, looks, Content or scene commands underneath. Select an object or
key in its dropdown, then choose **Run blocks** or **Play**. No Run hat is needed
for an event-only program. For example, connect **When Cube is clicked** to a
color change, or **When right arrow key pressed** to move Cube by X = 1.

- Click or tap the chosen visible object in the viewport. The nearest eligible
  geometry receives the event, including children of compound models and OBJ
  models. Picking uses the displayed perspective or orthographic camera and
  respects hidden parts, invisible materials and camera clipping. Camera, light
  and audio helpers are excluded from the object dropdown. Camera dragging,
  canceled pointers, right clicks and Content buttons do not trigger this hat.
- Keys include space, four arrows, a–z, 0–9 and **any**. Uppercase letters match
  lowercase choices; number-pad digits match their numbered choices. **Any** also
  accepts ordinary printable characters and Enter/Backspace/Delete. Browser
  shortcuts, modifier-only keys, function keys, Escape and Tab are preserved.
  Click the viewport to return keyboard focus after using the editor. Typing in
  fields, Blockly, dialogs or focused buttons does not trigger scene keys.
- Distinct hats can run concurrently, including during a startup wait. A busy
  hat ignores additional activations until it finishes; it does not queue an
  unlimited backlog. Holding a key uses the operating system's key repeat.
  Bound keys take precedence over the studio's built-in WASD driving controls.
- Stop cancels pending handlers and restores the authored scene. Scene changes
  cancel the old scene's handlers and activate the destination's event program.
  Events and stable object references survive rename, save/reload, scene changes
  and project export/import. Deleting a required target produces an error before
  Play. Merely selecting an object in a click hat does not disable its physics.

These hats follow the documented triggers in PictoBlox's
[When () is clicked](https://ai.thestempedia.com/pictoblox-block/when-is-clicked/)
and [When () key pressed](https://ai.thestempedia.com/pictoblox-block/when-key-pressed-3/).
The behavior above describes Blocks Orbit's browser implementation; immersive
XR controller picking and exact parity with undocumented scheduling are not
claimed.

**Content** adds draggable headings, paragraphs, buttons, quizzes, sliders, status
bars and navigation menus over the scene.
Select an item to edit its name, text, percentage position/width, font size,
text/background colors, alignment and visibility, then choose **Apply content**.
Text scales down with narrow viewports. Hidden items appear faded while editing.
Duplicate/delete, Undo/Redo and per-scene save/import/export are supported.

**Content appearance:** choose **Content**, add or select an item, then click the
teal **Appearance** button in the Content panel. The **Appearance ↓** shortcut
at the top of Content properties also jumps directly to the controls. These controls work on headings, paragraphs, buttons, quizzes,
sliders, status bars and menus:

- **Theme:** Blocks Orbit, Light, Dark, Blue, Green, Orange or Purple. Presets set
  matching background, text, accent and nested-button colors. Editing an
  individual color changes the selection to Custom. Themes preserve typography,
  opacity, position, content and quiz/control settings.
- **Font style:** Default (Arial), Sans Serif, Serif, Handwriting, Marker, Curly
  or Pixel, with independent Bold, Italic and Underline switches. Six font files
  are bundled locally with their upstream licenses; no font CDN is required.
- **Background opacity:** a slider or numeric percentage from 0 to 100. Zero is
  transparent; text retains its color and full opacity. Nested quiz/menu button
  backgrounds use the same percentage. Show background can hide the main panel
  without losing its opacity setting. Text contrast over a transparent scene
  depends on what is behind it.
- **Preview:** a checkerboard shows transparency and a sample of the text and
  nested button/accent styling. **Reset appearance** restores Blocks Orbit colors,
  default font, text styles and full opacity; position, text and font size stay.

Choose **Apply content** to commit the preview, then **Save**. Switching items
discards unapplied appearance drafts. Undo/Redo, duplicate, scene switching,
export/import and older project files preserve the correct styling. Playing or
changing text through blocks retains the chosen style. Older files without new
style fields keep their original colors and opaque backgrounds.

These controls implement the theme/font/background-opacity behavior described in
the [PictoBlox Content Creation guide](https://ai.thestempedia.com/extension/content-creation-extension/).
The local font selection and Blocks Orbit theme presets are explicit; an identical
PictoBlox font/preset catalogue or pixel-identical authoring dialog is not claimed.

**Paragraph images and buttons:** add or select **Content → Paragraph**, then
click **Images & buttons ↓** at the top of Content properties. Upload/replace an
image or remove it. Set a description, width (10–100%), left/center/right alignment
and position above/below the paragraph text. The image preview updates in the
inspector; **Apply content** commits it to the scene. Late uploads are canceled
when you select another item, and invalid uploads leave the previous image intact.

Under **Paragraph buttons**, add up to eight labeled buttons, remove/reorder
them and choose a horizontal/vertical layout and alignment. Each button can link
to another scene. For custom actions, open **Go to Code → Events** and connect
commands below **when in [paragraph] [button] clicked**. Events keep stable IDs
when you rename/reorder buttons. Their commands run before a configured scene
link; an explicit scene-change block cancels the old handler and its remaining
destination action. Play enables the buttons; repeated clicks wait until the
current handler finishes. Keyboard activation works, and Stop cancels pending
actions and restores the authored scene and text.

Paragraphs inherit Appearance fonts, themes, opacity and button colors. Text and
button labels are literal text, not HTML. Images and buttons survive duplication,
undo/redo, save/reload, scene changes and project export/import. Missing button or
scene references produce an error before running.

Use embedded PNG/JPEG/WebP images under 1 MB each; uploads must be at most 16
megapixels. The combined paragraph-image limit is 4 MB per scene. The existing
5 MB project import limit and browser storage limits also apply; project JSON
includes both active-scene and saved-scene data. Oversized duplicates are rejected
without changing the current paragraph. Image/button layouts match the functional
scope in the [Content Creation documentation](https://ai.thestempedia.com/extension/content-creation-extension/),
with Blocks Orbit authoring controls.

To create a scene link, add a Button, choose **After click, go to scene**, apply,
then press **Play** and click the button. To program a button, choose **Go to Code**,
add **Events → when [button] clicked**, and connect commands. **Content** blocks
change text or show/hide items; **Scene → go to scene** changes scenes. A button
may run commands and then follow its configured scene link. A scene-change block
ends the previous scene's execution immediately, including pending waits.

Buttons wait for initial Run stacks and the current click handler to finish;
repeated clicks cannot start overlapping handlers. Keyboard Enter/Space activation
is supported. Entering a scene starts its Run stacks and reloads its authoring
content. Stop returns to the scene and content present before Play, including
unsaved edits. Save/export stop playback first so temporary text changes are not
saved. Automatic scene-transition chains stop after 64 changes; a new user click
starts a fresh allowance. There are up to 30 content items per scene, 2,000 text
characters per heading/paragraph and 120 per button. Missing references produce
an error rather than silently choosing another item.

This phase provides screen overlays in the browser viewport. These are not
world-space objects and are not included in WebGL snapshots/project thumbnails
or immersive headset views. Broader Content Creation parity remains future work.

**Quizzes:** choose **Content → Quiz**, select it in the scene or Content list,
and edit its title, position, colors and font size. In **Quiz questions**, enter
the question and answer choices, mark the correct answer(s), optionally enable
**Multiple correct answers**, add an explanation, upload an image, or choose a
3D object to focus on. Add/reorder/remove questions, then choose **Apply content**
and **Save**. Changes in the question form are drafts until Apply content.

Press **Play → Start quiz**, select answers and choose **Check answer**. Each
question awards one point for a correct answer; multiple-answer questions require
an exact match. **Next question** advances; **Show results** shows the final
score, accuracy and question review. **Restart quiz** clears answers and scores.
Uncheck **Show score** to hide score/accuracy from the quiz UI. Accuracy is the
percentage of submitted questions answered correctly (zero before submission).
Repeated submissions cannot add points. Stop clears the attempt, cancels pending
actions, restores content and returns the camera from a quiz's 3D focus target.
Attempts are not saved, exported, or retained when leaving a scene.

In **Go to Code → Quiz**, use Start/Reset, question-answered/correct/incorrect/
finished events (question 0 means any), score/accuracy/answered/total reporters,
and a selected-answer Boolean reporter. Connect a result to **Content → set text
of … to [value]** to display it. Connect a selected-answer reporter to
**Control → if … then** to perform conditional scene actions. Answer events fire
on submission; Finished fires when Show results opens the results screen.
Start restarts from question one and shows the quiz; Reset returns it to its
start screen. Question/option numbers are one-based. The selected-answer reporter
reads submitted answers, not an unsubmitted selection.

Limits: 100 questions per quiz, 2–8 options per question, one embedded PNG/JPEG/
WebP image under 1 MB per question, and 4 MB total images per quiz. Images need
no external server. Missing question, quiz, option or focus-object references
produce an error. Local storage capacity still applies to projects and backups.
The feature is informed by the official
[Content Creation documentation](https://ai.thestempedia.com/extension/content-creation-extension/).
This is a Blocks Orbit implementation; the complete PictoBlox quiz dialog,
complete theme/font catalogue and unlimited-question behavior are not duplicated.

**Sliders, status bars and navigation menus:** open **Content** and select
**Slider**, **Status bar** or **Menu**. Select the new item, edit its settings in
the inspector, choose **Apply content**, then **Save**. Settings are drafts until
Apply content. Press **Play** to interact; editing allows selection and dragging.

Sliders and status bars have minimum, maximum, initial value, accent color and
an optional value label. Sliders also have a step size. A status bar can display
fractional values without snapping to steps. Values and bounds must be finite
numbers between −10000 and 10000, with minimum below maximum. A slider's step is
at least 0.001 and its initial value must align with that step from the minimum.
Block-driven values clamp to the range; slider values also snap to valid steps.

Menus support 1–20 labeled items, add/remove/reorder, horizontal or vertical
layout, and an optional show/hide toggle with an initially collapsed setting.
Each item can have a scene destination or a 3D object to focus on. Selection runs
its connected blocks first, then its destination/focus action. An explicit scene
change in those blocks ends that handler and cancels its old destination action.
Missing scene/object references produce an error before Play. Menu item IDs remain
stable when labels or order change, so connected events keep their targets.

In **Go to Code → Widgets**, use **when slider changes**, its numeric value
reporter, **set value**, a numeric literal, **when menu item selected** (a specific
item or any item), and the selected-menu-label reporter. Connect numbers or range
values to **Motion → set object property** for size, X/Y/Z, rotation X/Y/Z or spin.
Size clamps to 0.01–100, position/rotation to ±10000 and spin to ±360 degrees per
second. Connect any value reporter to **Content → set text of … to [value]**.

For example, add a slider named Size with range 0.1–5 and step 0.1, a status bar
with the same bounds, and a cube. Under **when Size changes**, connect a command
to set the cube's size using **value of Size**, then another to set the status
bar from the same reporter. Choose **Play** and drag the slider.

Programmatically setting a value does not fire another slider-change event.
Rapid slider input keeps the latest pending value per slider while its previous
handler finishes; handlers do not overlap. Keyboard controls remain available
during slider execution. Stop cancels pending actions and restores authored
values, menu state, starting scene and any camera focus. Save/export stop first;
runtime values are not persisted. These controls share the 30-content-item scene
limit, undo/redo, duplicate/delete, styling and project round-trip support.

Controls are browser overlays, with the same snapshot/headset limitations as
other content. Font styling, preset themes, background opacity and paragraph
images/buttons are available as described above. An exact PictoBlox font/preset
catalogue and object-attached annotation navigation remain future work. See the
official [Content Creation documentation](https://ai.thestempedia.com/extension/content-creation-extension/)
for the reference behavior; full PictoBlox parity is not claimed.

The **Python** panel runs `XRObject` scripts in its own Pyodide worker:

```python
bear = XRObject("Scout Bear")
bear.set_color("#ff8800")
bear.move(2, 0, 0)
print("Scene updated")
```

AR/VR uses native WebXR when supported. Physical headsets/controllers and real
AR sessions have not been verified in this integration. Face/hand tracking
templates remain unavailable, as in the supplied source. Proprietary model
catalogues, advanced 3D Scratch programming and general glTF character animation
are not supplied by this repository and are not claimed here.

## Machine Learning

Available model families:

- Image classification using MobileNet features.
- Object detection using COCO proposals and optional custom region classification.
- Pose classification using 33 body landmarks.
- Hand pose classification using 21 hand landmarks.
- Audio classification using Speech Commands embeddings.
- Text classification using Universal Sentence Encoder embeddings.
- Number classification and regression using dense neural networks.

Create a project, choose its type, collect examples, train, then test on unseen
inputs. The source project manager, class/sample controls, CSV tools, capture,
live testing, training options/cancellation, metrics/loss charts, project/dataset
imports and exports, duplication and archive/restore are retained. Camera and
microphone require browser permission and a secure origin.

**JavaScript training** uses the bundled TensorFlow.js CPU runtime. **Python
training** runs the source NumPy/Adam trainer in a dedicated browser worker.
It supports numbers, text, images, pose, hand pose and audio. Object detection
uses JavaScript. NumPy and the existing Pyodide runtime are served locally; no
Python server, API key or training upload is required on Vercel. Cancel terminates
the worker while keeping the previous trained model. The source's optional
native TensorFlow server engine is not the browser Python engine.

**Export Model / Use in blocks** saves the model and opens the real Blocks
workspace. The **My ML models** category provides prediction, answer, confidence,
JSON result, error and camera controls. Choose a model in the prediction block;
use text or comma-separated numbers as input. **ML input** in the workspace
toolbar selects an image/audio file; the camera/microphone block resets that
choice for live input. Stop closes the model camera. Errors are exposed by the
model-error reporter rather than being reported as successful predictions.

Models reside in IndexedDB (`blocks-orbit.ml.v1`). Export each ML project as a
backup; an `.sb3` contains the model-reference blocks, not their training data or
weights. Import the ML project separately on another device. The source does
not expose this browser model store as a Python Editor/Notebook ML API.

Model quality depends on representative data. Custom object training is a
classifier over region proposals, not retraining an object-detection backbone.
The imported models' camera/audio accuracy and real-device performance need
representative testing. Automated fixtures establish pipeline correctness only.

## Validation

With localhost on port 8601:

```sh
npm run test:creative
npm run test:creative-browser
npm run test:creative-ml-ui
npm run test:creative-ml-media
npm run test:creative-xr
```

The unit suite covers Paint geometry/history, XR scenes/physics/CSG/navigation,
ML data validation, all classifier heads, numeric regression, weight import and
browser Python job lifecycle. Browser checks exercise actual drawings and
transfers, rendered XR scenes and Python mutations, JS/Python training and
real model predictions through the Blocks VM. The media harness uses shipped
image/audio fixtures and real pretrained engines. Live hardware remains a
separate check. Test fixtures are excluded from production output.

Dependencies and provenance are recorded in `web/creative/PROVENANCE.md` and the
bundled vendor notices. Creative assets are copied by the normal website build.
