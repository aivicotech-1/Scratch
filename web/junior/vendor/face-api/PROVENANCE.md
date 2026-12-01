# Junior face models

Pinned distribution: `@vladmandic/face-api` version **1.6.7**.
Project: https://github.com/vladmandic/face-api
Source: https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.6.7/

`face-api.js` comes from `dist/`. The three manifests and their `.bin` weights
come from `model/`: SSD MobileNet V1, 68-point landmarks, and facial expressions.
The package's MIT license is preserved in `LICENSE`. The bundle retains its
third-party license comments.

These are served by Blocks Orbit and loaded only when a face-analysis block runs.
Inference runs locally in the browser. No webcam frames are uploaded. The app
does not load identity recognition, age, or gender models. Expression labels
are model estimates of visible facial expressions, not measurements of feelings.
