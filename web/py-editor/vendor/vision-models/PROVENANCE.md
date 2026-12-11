# Python vision models

Downloaded 22 November 2026. Inference is local; no camera frames are uploaded.

- efficientdet_lite0.tflite
  Source: https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite
  SHA-256: 0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb

- pose_landmarker_lite.task
  Source: https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
  SHA-256: 59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a

Runtime: existing pinned MediaPipe Tasks Vision in web/junior/vendor/hands (Apache-2.0; license there). Model documentation: https://developers.google.com/edge/mediapipe/solutions/vision/object_detector and https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker . These models differ from PictoBlox; pose indices are mapped to its 17-point API. Model files retain Google/upstream ownership. This provenance records their exact sources; it does not assign Blocks Orbit copyright to them.

### License evidence update — 11 December 2026

Exact files, sources, publisher model-license evidence and runtime notices are indexed in `web/ml-licenses/inventory.json` and the shared Credits page. Runtime licenses and model-weight licenses are recorded separately. No model weights or prediction code were modified.
