# Junior hand detection dependencies

- MediaPipe Tasks Vision `0.10.22-rc.20250304`: `vision_bundle.mjs` and the
  SIMD/non-SIMD WASM files from
  https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/ .
  Apache-2.0 license retained in `LICENSE` from upstream MediaPipe v0.10.22.
  The ESM bundle is saved as `vision_bundle.js` for the local server's JavaScript
  MIME type; its contents are unchanged.
- Hand Landmarker (float16, revision 1):
  https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
  Official model documentation: https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker
- `sign-model.json` and `model.weights.bin`: PictoBlox's public Junior hand-sign
  classifier, obtained 2026-11-16 from
  https://pictobloxonline-e872.kxcdn.com/static/models/handSignDetection/model.json
  and the weight path in that manifest. The filename `model.json` was changed
  locally to `sign-model.json`; contents were preserved. Labels, in output order:
  `1, 2, 3, 4, 5, Up, Down, Left, Right, Ok, U, L`.

The sign weights are a third-party PictoBlox asset, not covered by MediaPipe's
Apache license or Blocks Orbit's code license. No separate redistribution
license was supplied with the model; its public availability is not a license.

TensorFlow inference uses the already-pinned face-api 1.6.7 runtime in the sibling
`face-api` directory; face weights are not loaded for hand-only projects.
Everything is served locally by Blocks Orbit. Webcam frames are never uploaded.
Landmarks use MediaPipe's current Hand Landmarker, while the reference uses its
TensorFlow.js MediaPipeHands implementation; prediction accuracy may differ.
