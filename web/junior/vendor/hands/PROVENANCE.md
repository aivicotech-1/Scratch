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

Junior gesture recognition uses original geometric rules in `../../hand-signs.js`. No PictoBlox sign model or weights are bundled or loaded. Rule-match scores are not calibrated probabilities. Twelve configured signs remain available; unknown or ambiguous poses do not match a condition. Real-camera robustness across users and conditions requires separate validation.

The MediaPipe landmark runtime and Google model remain unchanged. Camera images are processed locally.

### License evidence update — 11 December 2026

Exact files, sources, publisher model-license evidence and runtime notices are indexed in `web/ml-licenses/inventory.json` and the shared Credits page. Runtime licenses and model-weight licenses are recorded separately. No model weights or prediction code were modified.
