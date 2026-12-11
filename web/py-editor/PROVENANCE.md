# Python workspace source

Adapted on 19 November 2026 from https://github.com/aivicotech-1/Block-Studio/tree/b38e96a61c42004f5e7897a0507bf768a92e3f1f/block-studio .

The Python editor, worker, helpers, tools, catalog, scene and shared UI support files come from that commit. The original global module names and project formats are retained for interoperability. Changes: Blocks Orbit branding; separate origin-local recovery keys; Python-only host entry and Home navigation; bundled runtime; optional packages from the pinned Pyodide CDN instead of the source project's Python caching server. Firmware-upload simulation and source Blocks/ML entry controls are not exposed in the Python host.

Pyodide 314.0.8 and CPython 3.14.2 core are bundled from that commit, with vendor/pyodide/LICENSE retained. Other package downloads retain upstream licenses. See the root THIRD_PARTY_NOTICES.md.

## Editor control additions

19 November 2026: independently implemented editing and terminal controls using
PictoBlox's documented behavior and identifiers in the saved public GUI bundle as
reference. See docs/PYTHON-PARITY.md at the repository root. The obfuscated
PictoBlox application bundle is not embedded. The starter uses six original Orbit robot costumes; see web/junior/art/tobi/PROVENANCE.md. Bundled formatting tools
and their licenses are in vendor/formatter.


## Python Editor additions — 22 November 2026

- vendor/project-zip/jszip.min.js: copied from the repository's installed JSZip;
  dual MIT/GPLv3 licensing is retained in JSZIP-LICENSE.md. Used to read/write
  project archives.
- vendor/project-zip/md5.min.js: js-md5 by Chen, Yi-Cyuan; MIT license retained.
  Generates Scratch-style content identifiers for exported assets.
- vendor/markdown/marked.min.js: Marked; upstream LICENSE.md retained. Rendered
  nodes pass through an element and URL allowlist.
- vendor/vision-models: pinned Google MediaPipe object and pose model files.
  Exact source URLs and SHA-256 hashes are recorded in its PROVENANCE.md.
  Runtime reuses the already-pinned Junior MediaPipe Tasks Vision distribution.
- Face inference reuses Junior's existing face-api model bundle. Hand landmarks
  use MediaPipe directly; the Python library does not load a separate hand-sign classifier.
- Serial and debugger implementations are new browser code. Robot wrappers call
  Junior's existing connection/protocol/runtime, retaining its provenance and
  physical-hardware verification limitations.
- Python .sb3 archive layout verified against the public official Costumes
  example. The reference archive and test photos are test fixtures in .cache,
  not product assets. Export-open in current PictoBlox remains unverified.

## Media replacement — 11 December 2026
Bundled library sprites, backdrops and sounds now come from the reviewed CC0/original collection in `../media-library/manifest.json`. The copied Scratch library and music recordings are excluded from new builds. See `/credits.html` and the root THIRD_PARTY_NOTICES.md. This does not establish permission for Block-Studio original code. Existing user-imported project media is preserved.

### Bundled audio removal

The replacement sound library, starter Pop and synthesized instrument/drum files were removed at the user's request. Artwork and license fixes are retained. No former unverified audio was restored; user project audio is preserved. See web/media-library/removed-audio.json.

### New sound collection — 11 December 2026
The shared sound library now provides 28 real CC0 recordings from Joseph SARDIN / BigSoundBank. Sources and processing: `web/media-library/natural-sources.json`. This is a new collection; the earlier removed audio and personal/ML recordings remain excluded. Paint and ML offer preview/download access, and XR can embed a chosen clip into the open scene.
