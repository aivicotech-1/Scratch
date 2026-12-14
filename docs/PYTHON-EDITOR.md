# Blocks Orbit Python Editor

Open **Python Editor** from the welcome screen, or visit
[localhost:8601/#python](http://localhost:8601/#python) after `npm run dev`.
**Python Notebook** is available from the welcome screen or `#notebook`.
These workspaces share a Python project and stage; Blocks and Junior are separate.

Python runs in a worker with bundled Pyodide 314.0.8 / CPython 3.14.2.
No local Python installation or account is required. Use current Chrome or Edge
for USB/Bluetooth and synchronous browser-backed APIs. The debugger and those
APIs require WebAssembly JavaScript Promise Integration (JSPI).

## Run and edit

- **Run** executes the selected .py file in a fresh namespace.
- **Run All** starts sprite files before Stage.py, then runs cooperating scripts concurrently. Use Run on the
  main script when helper modules should execute only through imports.
- **Stop** terminates the worker, including infinite loops and paused debugging.
- **REPL** reuses the last scope; `input()` opens an input field.
- Formatting, undo/redo, indentation, clipboard, comments, Find/Replace and font
  controls are available.
- Basic suggestions appear while typing. **Ctrl+Space** requests static names,
  signatures and documentation for supported standard modules, declared functions,
  collections and initialized Sprite APIs. It does not execute project source.
  Dynamic third-party APIs are not fully inferred.
- **Settings** controls suggestions, automatic package loading and terminal
  behavior. Optional packages need internet and browser-compatible wheels.

Use the three-dot **More Python tools** menu beside Project Files for packages,
extensions, project tools, serial monitor, archive import/export and help.

## Debugger

Click a line number to toggle a breakpoint, then **Debug**. Execution pauses
before the first statement. Continue, Step into, Step over, Step out and Stop are
available. The inspector shows call stacks and bounded local-variable summaries.
Disable the Breakpoints checkbox to continue without stopping at them.

Only project files are stepped through. Breakpoints are session-only; edits can
shift their lines. Watches and conditional breakpoints are not implemented.
The inspector does not evaluate expressions or invoke user-defined repr methods.

## Files and persistence

**Project files and media** imports Python/text/CSV/JSON/Markdown, images, audio
and binary files or folders. Folder paths are retained. The Python working
directory is `/studio`; for example, `open('data/scores.csv')`.

**Manage files and folders** creates nested files and renames, moves or deletes
files/folders. Moves reject collisions. Update Python import statements after
moving modules. Empty folders are not persisted separately.

New or changed files under /studio are collected automatically after a successful
run or notebook cell. Files edited during execution are preserved; use **Collect
Python output files** to review conflicting versions. Interrupted/failed runs may
need manual collection before Stop. Runtime deletions do not delete saved files.

Limits: 100 text files (1 MB each), 100 binary assets (8 MB each, 16 MB combined),
200 files / 32 MB per runtime collection. Symlinks and extension implementation
files are excluded. Export backups when browser recovery storage fills.

**Check Python syntax** checks without execution and links errors to their source.

## Save and Python .sb3 compatibility

**Save** / Ctrl+S exports .python.json with files, media, scene, packages,
extensions and notebook. Browser recovery is automatic.

**Import Python .sb3** reads PictoBlox's project.json and ppy/ scripts. The layout
was verified with its official Costumes Python example. Scripts are unchanged;
their libraries must be available/enabled.

**Export Python .sb3** writes that layout plus orbit-python.json for lossless
Blocks Orbit re-import. The exported archive has not been opened in the current
PictoBlox application. SVGs are rasterized; original rotation centers, block
programs, release-specific metadata and unsupported libraries are not translated.
Synthesized sounds / CSS gradients need recorded audio / painted images before
.sb3 export. JSON remains the most complete Blocks Orbit backup.

## Sprite API and media

**Choose a Sprite** opens an image library with 343 bundled Scratch sprites plus the existing Tobi artwork. Search by name or tag, filter by category, and select a sprite to add all its available costumes. **Surprise** uses this same library. Transparent artwork has embedded PNG previews; new library SVG costumes also retain their editable vector source for local recovery and Blocks Orbit project exports. Upload, Paint and Backpack actions remain available. This does not claim the entire PictoBlox catalogue is identical.

Use the exact sprite name: `Sprite('Tobi')`. `Sprite('Stage')` is accepted for
imported stage scripts and backdrop commands.

Motion: move, right, left, gotoxy, goto, setdirection, pointto, changex, changey,
setx, sety, setrotationstyle, bounceonedge. x, y and direction work as numeric
properties and callable reporters.

Looks: say, think, switchcostume, nextcostume, costume, setsize, changesize, size,
backdrop switching, visibility, layers, all seven graphic effects (color, fisheye, whirl, pixelate, mosaic, brightness, ghost).
Timed speech waits while other cooperative callbacks can continue.

Sound: playsound, playsounduntildone, stopallsounds, setvolume, changevolume,
volume. Each sprite owns its sound list. Older shared-sound projects retain a
copy of their sounds for each sprite.

**Sounds → Choose a Sound** contains 354 bundled recordings with Preview/Stop, search by name or tag, and category filters. The 8-bit category combines both tag spellings. Add validates the recording before embedding it in the selected sprite; repeated names receive a numeric suffix. Back, Close and Escape stop pending or active previews. Original PCM and legacy IMA ADPCM WAV recordings are supported; the decoded audio cache retains up to 32 entries.

**Sounds → Edit** provides waveform selection, trim/delete, reverse,
louder/softer, fade in/out, speed, rename and undo/redo. Changes apply on **Save
sound**; speed effects also change pitch. Library/upload/recording remain available.

Backdrop **Choose a Backdrop** opens the bundled 85-image library with previews, search and category filters. **Surprise** selects an image from that library. Selected images are embedded in the project for local recovery and export; existing colors and uploaded images remain supported. Use Back, the close button or Escape to leave the library.

Backdrop **Paint** opens the full vector/bitmap paint editor with a 480 × 360 stage preview. The Stage column’s **Edit** button edits the selected backdrop. See Full backdrop paint editor below for tools, saving and format conversion.

Sensing: iskeypressed, mousex, mousey, ismousedown, input, answer, timer,
resettimer, distance, istouching. Contact samples opaque artwork pixels, including rotation and mirroring. See Sprite clones, events and sensing below for callback and clone usage.


### Costume editor

Open **Costumes** to use the bundled Scratch paint editor with Blocks Orbit
branding. **Expand editor** gives the tools more room; the canvas can scroll on
small screens. Drawing changes save automatically.

- Vector tools: Select, Reshape (Curved/Pointed), Brush, Eraser, Fill, Text, Line,
  Circle and Rectangle. Selection supports move, resize, rotate, grouping,
  ungrouping, layer order, copy/paste/delete and horizontal/vertical flips.
- Color controls: solid, horizontal/vertical/radial gradients, gradient stops and
  swap, color/saturation/brightness, transparency, eyedropper and outline width.
- Bitmap tools: brush, eraser, fill, text, line, filled/outlined shapes, selection,
  clipboard, flips, undo/redo and zoom. Convert between vector and bitmap modes.
- Text includes the paint editor's font menu. Font data is supplied when rendering
  previews and converting text to bitmap.
- Costume actions: choose from the library, paint, upload multiple images, camera
  capture, rename, duplicate, delete/restore, reorder by buttons or drag, and export
  PNG or SVG. At least one costume is retained per sprite.

PNG costumes remain bitmap artwork: converting them to vector wraps the bitmap;
it does not reconstruct editable character paths. Newly added library SVGs and
vector drawings preserve their source. Older projects that already flattened a
costume to PNG cannot recover the original paths automatically. Blocks Orbit
project backups preserve vector source; generic external .sb3 targets still use
the PNG preview, so external-editor vector/rotation-center parity is not claimed.

Reference workflow:
[STEMpedia: Animations with Python — Backdrops and Costumes](https://ai.thestempedia.com/wp-content/uploads/2023/04/CL9_CH2_Animations-with-Python.pdf).

## Vision

Enable the library through **Add Extension** and insert its example.

| Library | Python entry | Local implementation |
| --- | --- | --- |
| Face Detection | FaceDetection() / face_detection | face-api faces, landmarks and expression estimates |
| Object Detection | ObjectDetection() / object_detection | EfficientDet-Lite0 |
| Human Body & Hands | Posenet() / human_body | MediaPipe body mapped to 17 points; 21-point hands |

Use video('on'), then analysecamera(), then query results. analysestage() uses a
stage snapshot. video('off') and Stop release the camera. Frames stay local.

```python
objects = ObjectDetection()
objects.video("on")
objects.analysecamera()
for i in range(1, objects.count() + 1):
    print(objects.classname(i), objects.confidence(i))
```

Models/wrappers do not guarantee identical PictoBlox predictions. Face identity
recognition, every face reporter, OCR, speech recognition, the entire AI catalogue
and model training are not included. Check count() before accessing a detection.

## Robots and serial monitor

**Board / Connect** selects Quarky, Wizbot or Wizbot Maxx, then USB or Bluetooth.
Compatible live-mode firmware must already be installed. Junior's command and
connection implementations are reused. See [Upload mode and firmware](UPLOAD.md) for the standalone program subset.

Enable **Quarky & Wizbot** for Quarky() / Wizbot(). Helpers cover movement/stop,
colors and selected display, sensor, servo and grid/draw commands.
robot.command(operation, value, **options) exposes Junior's validated commands.
This is a subset of the PictoBlox robotics catalogue.

```python
robot = Quarky()
robot.runrobot("FORWARD", 30)
import time
time.sleep(1)
robot.stoprobot()
```

**Serial monitor** supports USB text receive/send, baud, LF/CR/CRLF/no ending,
timestamps, auto-scroll, clear/copy/export and disconnect. Closing the panel
keeps the connection open. Disconnect text serial before connecting a robot.

```python
import serial_monitor
print(await serial_monitor.is_connected())
await serial_monitor.write("HELLO", ending="\n")
print(await serial_monitor.read())  # drains received text
```

Tests use simulated serial/robot transports. **No physical board was available**;
hardware/firmware behavior remains unverified. No binary inspector/serial plotter.

## Notebook

Open **Py Notebook** from the welcome screen or visit `/#notebook`. Its left
sidebar lists notebook files and libraries, the center contains cells, and the
stage remains on the right. Controls use Blocks Orbit branding.

### Files and saving

- Use the round Python button or **Project Files → ⋮ → New notebook** to create
  another `.ipynb` file. Rename, duplicate, delete and restore a deleted notebook
  from the same menu. Restore is available until reload/project replacement.
- Click a filename to switch. Each file keeps its own cells, outputs and metadata.
  **Switching files starts a fresh Python kernel**; run cells again to recreate
  variables. Project files, packages and sprite assets are shared.
- **Import .ipynb** adds a notebook without overwriting existing files. A duplicate
  filename receives a numeric suffix. Import never runs saved Python or widgets.
- **Export .ipynb** downloads the active notebook, preserving IDs, execution
  counts, typed errors, attachments, rich outputs and metadata. The main **Save**
  action exports the project with **all** notebook files; Blocks Orbit Python
  `.sb3` archives also preserve the collection in `orbit-python.json`.
- Older projects with one notebook migrate automatically. Browser recovery
  preserves the collection and selected file. Export regularly for a durable copy.

Limits: 20 notebooks per project; 100 cells per notebook; 100 KB source and 100
output records per cell; 8 MB per rich output; 16 MB for the notebook collection.
Browser local storage may fill earlier, especially with images; the save warning
then asks you to export. Do not close the page before exporting unsaved work.

### Editing and execution

The top toolbar changes cell type (Code/Markdown/Raw), inserts above/below, deletes,
undoes/redoes, and finds text (**Ctrl+F**). **More notebook tools** (⋮) contains
Format, Suggestions, Duplicate, move and output actions. Code cells highlight
syntax, indent automatically, and support **Ctrl+/** for comments.

**Ctrl+Space** uses Jedi analysis, code from preceding cells, and live object types
to suggest names and methods with arguments and short documentation. Property
getters and user cells are not evaluated for suggestions. Dynamic typing and
uninstalled/native packages still limit inference. Jedi downloads on first use.

- **Run / Ctrl+Enter** executes the selected code cell. **Run All /
  Ctrl+Shift+Enter** runs code cells in order, stopping on an error.
- **Run All Above** excludes the selected cell. **Run All Below** includes it.
- **Restart & Run All** resets the kernel before running. **Restart & Clear
  Output** resets variables and removes saved results from the active notebook.
- **Stop** terminates the worker, including infinite loops. A reload also clears
  runtime variables; saved source/output remain. `input()` has an input form.
- Execution counts, running status, elapsed time and typed tracebacks identify
  results. Clear/hide output does not erase Python variables.

### Interactive Python controls

The `orbit_notebook` module provides `slider`, `dropdown`, `checkbox`, `button`
and `interact`. Changing a control calls its Python function; async callbacks are
supported. Sliders update on release, and **Run controls** runs the initial values.

```python
from orbit_notebook import interact, slider, dropdown, checkbox, button

def update(speed, direction, visible, run):
    tobi = Sprite('Tobi')
    tobi.goto(speed if direction == 'right' else -speed, 0)
    tobi.show() if visible else tobi.hide()
    print('Speed:', speed)
    return speed * 2

interact(update,
         speed=slider(0, 100, step=1, value=20),
         direction=dropdown(['right', 'left']),
         visible=checkbox(True),
         run=button('Move Tobi'))
```

Control values and callback outputs are saved/exported. After a reload, import or
kernel restart, controls are disabled until you rerun their defining cell. These
are Blocks Orbit widgets; arbitrary Jupyter `ipywidgets` extensions and their
comm protocol are not implemented. Other notebook viewers may show the text
fallback for Blocks Orbit widget outputs.

### Jupyter-style commands

Supported line magics: `%time`, `%timeit`, `%pip install`, `%run`, `%who`, `%whos`,
`%pwd`, `%ls`, `%cd`, `%precision`, `%matplotlib inline`, `%pinfo` and `%pinfo2`.
Supported cell magics: `%%time`, `%%timeit`, `%%capture`, `%%writefile`, `%%html`
and `%%latex`. A cell magic must start the cell. IPython transforms the syntax;
the browser runtime handles installation with Pyodide/micropip.

```python
%time sum(range(100000))
%timeit -n 10 -r 3 sum(range(1000))
%pip install six
```

Without explicit `-n`/`-r`, timing repeats default to 100 loops and 3 repeats to
avoid lengthy automatic calibration. `%run helper.py` executes a project Python
file in the current scope. `%pip` supports package specifications, not arbitrary
pip flags; packages must be browser compatible. Initial installs need internet.
Timing magics execute synchronous Python; use normal cells for browser-await APIs.

This remains a browser notebook: OS shell commands (`!`), desktop kernels,
Jupyter server messaging and unrestricted extension magics are unsupported and
produce an explanatory error. It is not complete Jupyter server compatibility.

### Rich outputs and charts

Tables are sortable; images, Markdown, KaTeX math, JSON and typed errors are
preserved. IPython `display`, `HTML`, `Math`, `Markdown`, `Image`, `clear_output`
and display updates work. Matplotlib figures and `plt.show()` save PNG output.

Plotly.js is bundled locally. Supported trace families include line/scatter,
scattergl, bar, pie, histogram, box, violin, heatmap, contour, surface, scatter3d
and histogram2d. Use Plotly's toolbar for zoom/pan/selection, its legend to toggle
series, and **Download PNG** to export a chart. WebGL-capable browsers are needed
for 3D. Remote images, map tiles and external resources in imported chart layouts
are removed. Unsupported MIME data is preserved but may use a text fallback.

```python
from orbit_notebook import table, chart, plot
from IPython.display import display, Math

table([{'name': 'Ada', 'score': 95}, {'name': 'Grace', 'score': 98}])
display(Math(r'x^2 + y^2'))
chart([1, 2, 3], [2, 4, 9], title='My progress')
plot([{'type': 'heatmap', 'z': [[1, 2], [3, 4]]}],
     {'title': {'text': 'Heatmap'}})
plot([{'type': 'scatter3d', 'x': [1, 2, 3], 'y': [2, 1, 3],
       'z': [3, 2, 1], 'mode': 'markers'}])
```

`plot()` accepts ordinary trace dictionaries, so the Python Plotly package is
optional. Installed Python Plotly figure results also render as charts. Output
HTML is sanitized: arbitrary scripts, iframes and remote images do not run.

Tests: `npm run test:py-notebook`, `npm run test:py-notebook-ui`,
`npm run test:py-notebook-layout`, `npm run test:py-notebook-upgrades`.
The standalone [ML workspace](CREATIVE-WORKSPACES.md) now trains models and exports them to Blocks. Using its saved models directly from Python Editor/Notebook remains pending.

References: [nbformat 4](https://nbformat.readthedocs.io/en/latest/format_description.html),
[IPython magics](https://ipython.readthedocs.io/en/stable/interactive/magics.html),
[Jedi API](https://jedi.readthedocs.io/en/latest/docs/api.html),
[Plotly.js](https://plotly.com/javascript/getting-started/).


## Exclusions and tests

Accounts, cloud sharing and translations remain excluded. Native desktop drivers and compilers run outside the browser.
See [PYTHON-PARITY.md](PYTHON-PARITY.md) for remaining differences.

Source: web/py-editor. Host routing: web/render-editor.js, web/python-shell.js,
web/welcome-screen.js. `npm run build` bundles static hosting output.

With localhost running:

```sh
npm run test:py-editor-audit
npm run test:py-editor-debug-serial
npm run test:py-editor-new-features
npm run test:py-editor-vision-robots
```

Vision tests use public sample images cached in .cache. Real camera, microphone,
perceptual sound quality and boards require manual checks.
No GitHub push or deployment is included.

Adapted from [Block-Studio](https://github.com/aivicotech-1/Block-Studio), commit
b38e96a61c42004f5e7897a0507bf768a92e3f1f. See
web/py-editor/PROVENANCE.md and THIRD_PARTY_NOTICES.md.


## Sprite clones, events and sensing

The Python renderer supports temporary clones, independent movement/costumes/effects,
clone deletion, and alpha-mask collision checks for sprites, clones, mouse and edges.
Transparent costume padding is ignored. Hidden sprites do not collide; ghost effects
do not remove a sprite from sensing. Rotation and left/right mirroring are included.
There is a 300-clone limit. Clones are omitted from project saves and removed on Stop
or a green-flag/Run All restart. Layer ordering and stage snapshots include clones.
Original sprite effects, rotation style and layers survive scene save/reload.

Supported decorators on the built-in event object:
- whenflagclicked() / whengreenflagclicked()
- whenkeypressed('space') (including arrow keys and 'any')
- whenthisspriteclicked(), whenspriteclicked('Tobi'), whenstageclicked()
- whenbroadcastreceived('message')
- whenbackdropswitchesto('Backdrop1')
- whenstartasclone()

Use event.broadcast(message) to start listeners, or event.broadcastandwait(message)
to wait for them. Sprite objects expose the same two broadcast methods.
Run a listener file before a broadcaster file. Run All starts cooperating files
concurrently, with sprite files scheduled before Stage.py. Use time.sleep() or await
to yield inside long loops. A busy loop without a yield blocks that worker until Stop.
Each file's functions retain its own sprite variable. Re-running a file replaces its
callbacks; other files' listeners remain until Stop. Stop stays enabled while listeners
are registered. Callback errors appear in the terminal.

Example (Tobi.py):

~~~python
sprite = Sprite('Tobi')

@event.whenstartasclone()
def clone_started():
    sprite.move(40)  # This callback operates on the new clone.
    sprite.say('I am a clone', 1)
    sprite.deleteclone()

@event.whenkeypressed('space')
def make_copy():
    sprite.createclone()
~~~

createclone() also returns a Sprite object for explicit control. Deleting the original
with deleteclone() has no effect. Deleting a clone from its callback ends that callback.
The renderer uses bounded image sampling; exact GPU antialiasing and every PictoBlox
event/API spelling are not claimed. The documented broadcast decorator and seven effect
names were checked against STEMpedia's official references.

## Full backdrop paint editor

Click **Edit** in the Stage/backdrop column, double-click a backdrop thumbnail, or
choose **Paint** from the backdrop menu. The editor retains Blocks Orbit branding.
It uses the same local paint tools as Costumes: vector/bitmap brush, eraser, shapes,
line, text, selection/reshape, fill/outline/gradients, eyedropper, group/ungroup, layer
ordering, clipboard, flips, undo/redo and zoom. The shared tool tests cover fonts,
node controls, color sliders, stroke widths and conversion controls as well.

**Save backdrop** applies the draft. **Cancel**, Close and Escape discard it.
Names must be unique. **Export drawing** downloads SVG or PNG. Vector sources and
centers are retained in Blocks Orbit projects so they reopen as editable objects.
The stage preview remains a 480 × 360 PNG. Bitmap editing uses the paint engine's
double-resolution coordinates; conversion preserves the stage artwork's size/position.
Existing bitmap scenes remain bitmap artwork when converted to vector (no tracing).
Basic linear/radial CSS gradients can open as SVG. Complex/repeating gradients are
outside this importer. On small screens, the paint area scrolls horizontally.

Verification commands:

~~~sh
npm run test:py-editor-sprite-behavior
npm run test:py-editor-sprite-lifecycle
npm run test:py-editor-backdrop-tools
npm run test:py-editor-backdrop-geometry
~~~

References: [seven effects](https://ai.thestempedia.com/python-function/seteffect/),
[broadcast events](https://ai.thestempedia.com/example/broadcasting-events-in-pictoblox-python-learn-the-basics-for-tobi-and-stage/).
