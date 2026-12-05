# Third-party components

Junior robot category, block and submenu images and the Wizbot/Wizbot Maxx
thumbnails use the reference PictoBlox artwork requested by the user. Source
URLs and media-license distinctions are recorded in
`web/junior/art/robots/PROVENANCE.md`. These media are not covered by an inferred
Scratch code license.

Junior bundles the ADPCM decoder and ArrayBufferStream from `scratch-audio`
2.0.272 under AGPL-3.0-only. The license, source provenance, and ES-module
adaptations are documented in `web/junior/vendor/scratch-audio/`.

Junior Human Body Detection bundles the Apache-2.0 MediaPipe Tasks Vision hand
runtime and Hand Landmarker model. It also uses PictoBlox's public hand-sign
classifier and Junior hand-menu artwork for the requested compatibility. Source
URLs, versions and license distinctions are recorded in
`web/junior/vendor/hands/PROVENANCE.md` and `web/junior/art/hands/PROVENANCE.md`.
The PictoBlox assets have no separately supplied redistribution license and are
not covered by the open-source runtime licenses.

Junior Face Detection bundles `@vladmandic/face-api` 1.6.7 and its SSD MobileNet,
68-point landmark, and facial-expression weights. The upstream MIT license,
version and source URLs are preserved in `web/junior/vendor/face-api/`. The
JavaScript bundle retains its embedded third-party license comments. No identity,
age or gender models are included.

Junior's six Tobi costume SVGs are PictoBlox artwork extracted from its public GUI bundle at the user's request. Their names, source URL, and original asset identifiers are recorded in `web/junior/art/tobi/PROVENANCE.md`. Their media rights are separate from Scratch's code license and Blocks Orbit branding.

The editor is built from scratchfoundation/scratch-editor, version 15.3.0 at the commit recorded in research/scratch-provenance.json. The checkout declares AGPL-3.0-only. Original LICENSE, TRADEMARK and component notices remain in scratch-editor. This local build is not endorsed by the Scratch Foundation.

The 1,347 standard library assets in web/library-assets were downloaded from the official Scratch asset service and verified against their content identifiers. Code licensing and media redistribution terms are separate; the asset attribution and redistribution review remains outstanding.

Browser integration tests use Playwright 1.64.1 from the existing Scratch checkout dependencies and installed Google Chrome. The standalone Electron host and its distribution have been removed. Dependency versions are recorded by scratch-editor/package-lock.json.

Public-source delivery, independent branding and the complete dependency/asset notice review must be completed for a public release.

The Junior music catalog and its 43 instrument MP3 files in `web/junior/instruments` are derived from the pinned Scratch checkout's `packages/scratch-vm/src/extensions/scratch3_music` directory. Their upstream code and media terms continue to apply. Junior's character, backdrop, and sound catalogs reference the existing Scratch assets described above. See `docs/JUNIOR-COMPARISON.md` for implementation provenance and the scope of the public PictoBlox reference comparison.

## Block-Studio Python workspace

The Py Editor and supporting scene/tools modules were adapted from the user-provided https://github.com/aivicotech-1/Block-Studio, commit b38e96a61c42004f5e7897a0507bf768a92e3f1f (19 November 2026). Source provenance and adaptation notes are in web/py-editor/PROVENANCE.md. No repository-level license file was present in the inspected source listing. Existing third-party notices are retained; this integration does not assign the Scratch license to unrelated code. The bundled Pyodide runtime carries its MPL-2.0 license at web/py-editor/vendor/pyodide/LICENSE; Python and packages retain their upstream licenses.

## Python formatting tools

The Python editor bundles autopep8 2.3.2 and pycodestyle 2.14.0 from their pinned
PyPI wheels. Downloads were verified against PyPI's SHA-256 metadata. License
texts and source/checksum records are retained in web/py-editor/vendor/formatter.
Both are distributed under their upstream MIT/Expat license terms.

The Python starter also reuses the six existing Junior Tobi costume artworks,
rasterized for scene export. Their original provenance and media limitations
remain documented in web/junior/art/tobi/PROVENANCE.md; Blocks Orbit does not claim
authorship of that artwork.

## Python logo

Python icon: Devicon python-plain.svg, https://github.com/devicons/devicon/tree/master/icons/python, retrieved 20 November 2026. Adapted to currentColor for the editor. The Devicon MIT license is retained at web/py-editor/DEVICON-LICENSE. Python remains an upstream trademark.

### Python Editor additions (22 November 2026)

ZIP import/export uses JSZip and js-md5 with licenses retained under
web/py-editor/vendor/project-zip. Notebook Markdown uses Marked with its license
under web/py-editor/vendor/markdown. Google MediaPipe object/pose models and
their exact hashes/source URLs are recorded under
web/py-editor/vendor/vision-models/PROVENANCE.md. Existing Junior face/hand
runtime notices continue to apply to reused dependencies. New Python wrappers
do not establish ownership of third-party models or assets.

## Notebook rich output

The notebook bundles KaTeX (MIT) and DOMPurify (Apache-2.0 OR MPL-2.0).
Their license texts are in `web/py-editor/vendor/notebook/KATEX-LICENSE` and
`DOMPURIFY-LICENSE`; KaTeX fonts are distributed with its bundled release.
IPython (BSD-3-Clause) is loaded through Pyodide for Python rich display.

## Creative workspace integration

Paint, 3D/XR and Machine Learning modules were adapted from the user-provided
Block-Studio repository, commit d22376f9c6a0d28ec47cf2f024936c89383eff71. See
web/creative/PROVENANCE.md. No repository-level license was supplied; this does
not assign the Scratch license to unrelated source or media.

Bundled TensorFlow.js, COCO-SSD, Universal Sentence Encoder, Speech Commands,
MediaPipe runtimes/models and their download/integrity records are retained in
web/creative/vendor/ml with their upstream Apache notices. Three.js, cannon-es
and CSG libraries retain their MIT licenses in web/creative/vendor/xr. The
NumPy 2.4.6 Pyodide wheel includes its upstream license and was verified against
the existing Pyodide package lock SHA-256. Python training reuses the existing
MPL-2.0 Pyodide runtime and the source's NumPy trainer in a browser worker.

## Notebook charts and completion

Plotly.js 4.3.0 (`plotly.js-dist-min`, MIT) is bundled in `web/py-editor/vendor/plotly/`; its LICENSE is included. Jedi 0.19.2 (MIT) and Parso are loaded through Pyodide for notebook completion. IPython supplies the supported magic commands; Blocks Orbit widgets use an independent `orbit_notebook` API rather than the ipywidgets comm protocol.

## Standalone Paint fonts and artwork libraries

The six Paint font families are reused from the pinned `scratch-render-fonts`
dependency: Noto Sans Medium, Source Serif Pro, Handlee, Knewave, Griffy and
Grand9K Pixel. Their supplied LICENSE.txt and OFL.txt are retained in
`web/creative/vendor/fonts`. Sprite and backdrop pickers reuse the existing local
Scratch asset catalog and the previously documented Tobi artwork; their media
terms remain unchanged. Emoji art is rendered from the user's platform emoji font.

## Standalone Paint vector editing

@scratch/paper 0.11.20221201200345 (Paper.js, MIT) is reused from the pinned
Scratch dependency tree for SVG parsing and curve conversion. The unmodified
browser bundle and original license are in web/creative/vendor/paper/.
Copyright 2011–2020 Jürg Lehni and Jonathan Puckey.

## 3D/XR block editor

Blockly 12.5.1 (Apache-2.0), copyright Google LLC and Blockly contributors, is
vendored from the installed dependency tree in `web/creative/vendor/blockly`.
The bundle notices, provenance and official Apache-2.0 license text are included.
Blocks Orbit defines its own 3D blocks and bounded interpreter; no JavaScript
code generator or arbitrary project code execution is used for these blocks.
