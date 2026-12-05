# Creative workspace source

Adapted from https://github.com/aivicotech-1/Block-Studio/tree/d22376f9c6a0d28ec47cf2f024936c89383eff71/block-studio at the user’s request. Git blob hashes verified during import. No repository-level license was supplied; dependency licenses remain in vendor/ml and vendor/xr.

Paint, 3D/XR and ML features are preserved with Blocks Orbit branding, independent storage, real workspace transfers, and browser NumPy training in place of the source’s local HTTP training service. Original source projects remain readable; new vector-editing data uses Blocks Orbit fields. Source limitations still apply; this is not a claim of full PictoBlox parity.

Paint primary tool icons for select, reshape, brush, eraser, fill and text reuse
the existing Scratch Paint SVGs in `scratch-editor/packages/scratch-paint/src/components/`
(`<tool>-mode/<tool>.svg`). Geometry is preserved, colors inherit currentColor,
and metadata/duplicate IDs are removed. See the existing Scratch Paint license
and THIRD_PARTY_NOTICES.md. The camera icon is locally drawn SVG geometry.

Paint SVG parsing and shape conversion reuse @scratch/paper 0.11.20221201200345
from the existing dependency tree. Its MIT license is retained in vendor/paper/LICENSE.txt.
Paint geometry, selection, curve-editing UI and SVG export are implemented locally.

The 3D block workspace uses Blockly 12.5.1 from the installed dependency tree
(Apache-2.0); bundle notices, media, license and provenance are in vendor/blockly.
Its 3D block definitions, serialization validation and scene interpreter are
implemented locally for Blocks Orbit.

The local XR scalar-variable/operator interpreter follows the linked PictoBlox
XR Variables, Operators and If/Else documentation. Numeric/text coercion, random
ranges, modulo and degree-based math were checked against the existing Scratch VM
operator and Cast sources in `scratch-editor/packages/scratch-vm/src/`. No PictoBlox
application bundles or additional runtime dependencies are used by this feature.
