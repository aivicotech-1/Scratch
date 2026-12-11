# Paint verification — 2 December 2026

Scope: standalone Blocks Orbit Paint. ML, XR, Junior and the Python editors were
not audited in this pass. The transfer checks verify Paint's outgoing artwork
and workspace navigation contract, rather than retesting the receiving editors.

## Changes

- Use the existing Blocks Orbit SVG logo, linked to the welcome screen.
- Align the project name, File menu, save button and header actions.
- Replace the trophy/settings characters with drawing-information and grid icons.
- Keep Paint help and New drawing available through File on narrow screens.
- Reflow side panels and color/width controls for phones and tablets.
- Reduce excess canvas margins on small workspaces, preserving the 960×720 artwork.

- Automatically select newly added text so it can be dragged immediately.
- Select text through its bounding box, including the spaces around letters.
- Allow selected imported images to be dragged from transparent areas.
- Resize visible lettering proportionally and keep its selection bounds accurate.

- Add searchable sprite, backdrop and emoji pickers to the + menu.
- Add Octagon, 4 Pointer Star and 6 Pointer Star.
- Bundle six font styles and support direct on-canvas text entry and double-click editing.
- Show font styles only with Text; refit the canvas when changing tools.
- Use the reference selection, reshape, brush, eraser, fill and text icon geometry.
- Make backdrop insertion one undoable action.

- Restrict selection outlines and resize handles to Select and Reshape. Brush,
  fill, eraser, shape and text tools no longer retain a misleading selection box.

- Match live PictoBlox Stamp: copy in place, select the new copy, and leave the
  original intact when the copy is dragged. Rename the button to Stamp.

- Prevent canvas focus from scrolling zoomed artwork during pointer selection or dragging.

## Results

**22/22 existing browser groups, 11/11 vector editing browser groups, 6/6 sub-control groups, and 16/16 model tests passed.** No uncaught
browser errors occurred in the completed audit.

The focused contextual-font check also passed: switching tools hides/shows styles,
changing a font during inline editing preserves focus, Enter commits, and Escape
discards the draft font change. The seven primary tool icons were visually reviewed.

| Browser audit | Result |
| --- | --- |
| Logo loads; navbar has no overlapping/clipped items; palette and fitted canvas remain contained | Pass at 1366×900, 1024×768, 768×800, 487×579, 390×740 and 320×640 |
| Drawing-tool selection outlines and switching from active text to Brush | Pass at 1366×900 and 487×579; editing commits once and drawing creates the chosen object type |
| Text dragging after creation, zoom, deselection, reload and undo/redo | Pass on desktop and narrow layouts |
| Plus-button upload of transparent text images, movement and undo/redo | Pass |
| Text resize changes actual lettering size and maintains measured bounds | Pass |
| Artwork libraries: search/filter, real thumbnails, insertion, cancellation and undo | Pass |
| Six bundled fonts, multiline inline entry, re-editing, cancellation, history and reload | Pass |
| All 16 shape tools create visible editable geometry | Pass |
| Select, move, resize, reshape and keyboard nudge | Pass |
| Stamp at the original position; selected copy moves independently; repeated stamps, undo/redo and reload | Pass for flipped rectangles, brush strokes, text and images at zoom |
| Duplicate, both flips, four layer actions, copy/paste and Delete | Pass |
| Fill/outline swatches, custom colors, invalid color rejection, transparency and width limits | Pass |
| Brush drawing; eraser removes actual pixels; separate eraser size; undo/redo restores pixels | Pass |
| Bucket fills shapes and blank raster regions | Pass |
| Text creation, font size and cancelled inline editing | Pass |
| Clear/New confirmations and keyboard undo/redo | Pass |
| Zoom, fit, grid toggle, help and drawing details | Pass |
| Correctly sized PNG export, editable JSON export, naming and reload persistence | Pass |
| Image/project import, cancellation, undo, malformed JSON and invalid image rejection | Pass |
| Camera capture, Cancel/Escape stream cleanup and permission denial | Pass with Chrome's synthetic camera |
| Costume/backdrop transfer payload and navigation for Blocks, Python Editor and Notebook | Pass |
| Logo navigation back to the welcome screen | Pass |

The model tests cover project validation, geometry, translation/scaling, imported
image restrictions, undo/redo and history limits.

Live PictoBlox Paint was checked at https://pictoblox.ai/ for drawing with Brush
and switching from active Text to Brush. Both leave artwork without selection
rectangles, matching the corrected Blocks Orbit behavior. This focused comparison
does not establish complete feature parity. The vector editing capabilities below
were added and independently tested after this comparison.

Physical webcam capture and real touch input were not verified. The layout was
tested at mobile viewport sizes in desktop Chrome; this is not an iOS/Safari test.
Passing these cases does not imply every possible drawing or imported file was tested.

The Stamp comparison was repeated against live PictoBlox on 2 December 2026.
Clicking Stamp does not offset the copy or attach it to the pointer; dragging
the selected copy leaves the original at its initial position.

## Vector editing checks

The advanced browser suite checks all eight resize handles, opposite-edge anchoring,
rotation and transformed hit testing, Shift/marquee selection, grouping, group resize,
rotation and flips, stamp/delete/clipboard, adding/smoothing/removing curve nodes,
draggable Bezier handles, SVG gradients, file upload/download, actual SVG raster
rendering, vector Tobi library imports, reload, undo/redo, and phone-width controls.
Additional model tests cover affine inversion, relative transforms, curve/gradient
persistence, and malformed imported geometry rejection.

SVG filters, out-of-bounds clipping and external resources are outside the supported
import subset. Raster images are preserved as bitmaps; this does not trace photos.

## Tool and sub-control recheck — 2 December 2026

Retested the standard and vector workflows, plus a dedicated sub-control suite:

- Every solid palette swatch, transparency, all six width presets, and independent eraser size.
- Fill replacing SVG gradients, with pixel verification and undo restoration.
- Fill affecting only the clicked member of grouped artwork.
- Selection restoring fill, outline width and text size, and drawing-tool settings
  leaving previously selected text unchanged.
- Minimum Reshape point limits preserving the original object and tool switching
  hiding the appropriate contextual controls.
- Trash deleting only selected artwork without a dialog; group deletion and undo.

The live PictoBlox Paint comparison initially timed out, then succeeded on retry.
Brush, Eraser, Fill, Text and Reshape controls were inspected. A two-shape test
confirmed that PictoBlox Delete removes only the selected shape. Blocks Orbit now
matches that behavior. Full-canvas clearing remains available through File → Clear
painting, with confirmation and undo. This supplements the earlier live Stamp test;
it is not a claim that every PictoBlox gesture or SVG feature has exact parity.

## Repeat the tests

Start localhost on port 8601, then run:

```sh
npm run test:paint
npm run test:paint-vector
npm run test:paint-subcontrols
node --test web/creative/tests/paint-model.test.cjs web/creative/tests/paint-geometry.test.cjs
```

The browser audit uses the existing Playwright dependency and installed Google
Chrome. It writes screenshots and the structured results to `.cache/`, separate
from user drawings. The tests use their own browser context.
