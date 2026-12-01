# Junior behavior and editing improvements

Updated 18 November 2026. This follows the [Junior audit](JUNIOR-AUDIT-2026-11-18.md).

## What changed

| Area | Implemented behavior |
| --- | --- |
| Movement | Reference speed factors: slow 2, normal 1, fast 0.5. A positive step takes 800/200/50 ms respectively. Heading no longer changes movement duration. |
| Rotation | One 30-degree unit takes 600/300/150 ms at slow/normal/fast speed. |
| Hop | Linear ascent and descent, 400 ms per positive unit, independent of movement speed. |
| Other blocks | Removed the universal speed-dependent pause. Show/Hide wait 500 ms; costume changes 150 ms; random positioning 100 ms. A short scheduler yield keeps Stop and simultaneous stacks responsive. |
| Home and random positioning | Home is the stage center. Random locations use logical pixels; edge locations sit one logical pixel inside the stage. Wrapping follows the reference's inclusive 481/361-pixel intervals. |
| Size | Growth/shrink increments retained; minimum and maximum scale now depend on costume and stage dimensions. |
| Events | Repeated broadcasts and sprite taps restart their receiving stacks; key and collision hats do not create duplicate active stacks. |
| Stop | Clears speech bubbles, running-block highlights, audio, camera and active scripts. |
| Collision and picking | Costume alpha masks replace fixed circles. Transparent areas, scale, mirroring, rotation and stage edges participate in hit testing. |
| Execution display | The currently executing block is highlighted. Long messages wrap into multiple lines. |
| Pen | Round segment ends eliminate gaps between animation frames. Continuous rainbow coloring remains the requested intentional difference. |
| Paint | **Paint → Vector editor** opens the bundled Scratch paint editor: selection, reshape, brush, eraser, fill, text, line, circle, rectangle, gradients, grouping, layer order, copy/paste, flips, undo/redo, zoom and bitmap/vector conversion. SVG drawings stay editable in saved Junior projects. The simple paint tools remain available. |

## How to try it

Run `npm run dev`, then open `http://localhost:8601/#junior` and refresh an already-open editor.

- Join **Flag → Movement speed → Move right** and compare the three speeds.
- Add a **Say** block, run it, then press Stop: its bubble clears.
- Put a waiting script under a message receiver and send that message twice: the receiver restarts.
- Choose **Add character → Paint → Vector editor**. Draw a shape, select **Apply drawing**, save the project, and reopen **Paint costume → Vector editor** to edit the vector paths again.

## Implementation and verification

`motion.js` contains motion unit conversion and timing. `actor-geometry.js` caches costume masks. `studio.js` controls execution and cancellation. `vector-editor.js` communicates only with the same-origin `junior-paint.html`; `web/junior-paint.jsx` embeds the pinned open-source Scratch paint package. The website build emits both editor entry points. SVG input is sanitized before editable import; external image references are removed. Applying a drawing is explicit; closing the dialog leaves the project unchanged.

Run `npm run test:junior-all` after starting localhost. The runner discovers 21 suites, including `test-junior-behavior.cjs` and `test-junior-vector.cjs`. Results and screenshots remain under `.cache/`.

Final local results: **21 suites passed**. The full run exposed an empty-Forever highlight bug; after fixing it, the affected behavior suite passed again. Vector round-trip checks also verify the actual painted pixels after reopening and converting, not just file headers. The server check, Vercel source-exclusion check and original Blocks editor browser checks passed. The latter test now defaults to `/#blocks`, since `/` opens the welcome screen. The website rebuilt successfully, and the served Junior files match the source files.

To rerun only a corrected suite and refresh its entry in the audit report, use `npm run test:junior-all -- test-junior-behavior.cjs`. Existing results for other suites are retained; a full run replaces the report.

Reference evidence: the live [PictoBlox Junior editor](https://pictoblox.ai/), its public `gui.59981a73c962f6bc06f5.js` motion/looks/events modules, menu values, and a locally saved blank Junior project. No reference application JavaScript is shipped or executed by Blocks Orbit.

## Remaining differences

This is not a certification of complete PictoBlox equivalence.

- A live reference save confirmed Junior uses an extended `.sb3` archive with `alterTargets`, `isHorizontalMode`, scene metadata and custom opcodes. Blocks Orbit still saves `.orbitjr`; importing/exporting those extended `.sb3` programs is not implemented.
- The complete PictoBlox media catalog, account/cloud sharing and firmware uploading remain separate work.
- The paint editor now offers vector tools, but Junior enters it through an additional button. Layout and every popup are not pixel-identical.
- Speech uses local browser/OS voices. Hand detection uses the local MediaPipe model, so inference is not guaranteed identical to the reference.
- Collision tests use the rendered Orbit costume masks; costume sizing, antialiasing and frame scheduling can still differ from PictoBlox's renderer.
- Robot command and connection tests use simulated devices. Actual motion, sensors, firmware revisions and line-following require physical Quarky/Wizbot testing.

Blocks Orbit branding and continuous rainbow drawing are retained intentionally. No GitHub push or deployment is part of this update.
