# Python Editor parity — 24 November 2026

Blocks Orbit implements these workflows with its own branding. This is not a
claim of identical rendering, model predictions or hardware behavior.

| Area | Current implementation | Remaining difference |
| --- | --- | --- |
| Runtime | Browser CPython, Run/Run All, REPL, input, Stop | Desktop native packages/drivers |
| Editing | Formatter, search, clipboard, basic suggestions and static signatures | Full dynamic IDE inference |
| Debugger | Breakpoints, into/over/out, stack and bounded locals | JSPI required; no watches/conditional breakpoints |
| Files | Imports, folders, move/rename/delete, previews | Empty folders not persisted; imports not auto-refactored |
| Python output | Auto-collect on success, conflict protection | Manual collection after failures; force Stop loses worker-only data |
| Archives | Verified project.json + ppy/ import/export, JSON backups | Current PictoBlox export-open unverified; metadata/library/rotation-center differences |
| Sprites | 344 image choices including Tobi, all bundled costumes, search/categories, image Surprise; expanded motion/looks/sound/sensing, Stage declaration; runtime clones, seven effects, cooperative events, alpha-mask collision | Exact catalogue/rendering parity; collision sampling is at stage-pixel resolution |
| Costumes | Full bundled Scratch vector/bitmap paint tools, editable SVG source, costume library, uploads/camera, management and ordering | Existing PNGs are not auto-traced; external .sb3 still uses previews; exact current PictoBlox UI parity not claimed |
| Sounds | 354 real recordings; previews, search/categories, per-sprite lists, waveform, trim, effects, recording/upload; all recordings passed automated audio checks | Exact PictoBlox catalogue parity and physical speaker/microphone listening not verified |
| Backdrops | 85 bundled image scenes, search/categories, image Surprise, uploads, full shared vector/bitmap editor, gradients, shapes/text/fill, reshape/layers, undo/redo, export and editable-source recovery | Exact catalogue parity; unsupported complex/repeating CSS gradients; bitmap artwork is not auto-traced |
| Vision | Faces/expressions, objects, pose, hands; local models | Different models; full AI catalogue/identity/training absent |
| Robotics | Quarky/Wizbot/Maxx connection and Junior wrappers | Physical verification; full robot catalogue |
| Serial | Receive/send, baud/endings, copy/export/clear/disconnect | Text only, no plotter |
| Notebook | Multiple named files, Jedi/live-type completion, Orbit Python widgets, supported IPython magics, Plotly heatmaps/3D and chart controls, rich output recovery, metadata-preserving .ipynb and project exports | OS shell/native kernels, Jupyter server/comm protocol, arbitrary ipywidgets plugins, unsupported magics/map resources; direct Python access to models trained in the standalone ML workspace remains pending |
| Accounts/cloud/translations | Excluded by request | Not implemented |
| Firmware/Upload mode | Excluded by request | Not implemented |

See [PYTHON-EDITOR.md](PYTHON-EDITOR.md) for usage and limits,
and [PYTHON-AUDIT.md](PYTHON-AUDIT.md) for verification.

## Reference sources

- [Python introduction](https://ai.thestempedia.com/docs/pictoblox/pictoblox-tutorials/getting-started-with-python-in-pictoblox/1000/)
- [Debugger](https://ai.thestempedia.com/docs/pictoblox/pictoblox-tutorials/pictoblox-python-troubleshooting/)
- [Motion](https://ai.thestempedia.com/extension/motion/)
- [Looks](https://ai.thestempedia.com/extension/looks/)
- [Sensing](https://ai.thestempedia.com/extension/sensing/)
- [Object Detection](https://ai.thestempedia.com/extension/object-detection/)
- [Human Body Detection](https://ai.thestempedia.com/extension/human-body-detection/)
- [Official Python .sb3 example](https://ai.thestempedia.com/example/costumes-in-pictoblox-python/)
- [Pyodide run_sync](https://pyodide.org/en/latest/usage/api/python-api/ffi.html#pyodide.ffi.run_sync)
- [MediaPipe objects](https://developers.google.com/edge/mediapipe/solutions/vision/object_detector)
- [MediaPipe pose](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker)

The public reference bundle was inspected as text in earlier work; its
obfuscated application code is not executed or embedded in this implementation.
