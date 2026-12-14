# ML offline validation — 9 December 2026

## Text and numeric models

Passed 91 browser checks across JavaScript and actual browser Python/NumPy training, prediction, serialization, restoration, cancellation, and invalid inputs.

- Text: three topics (Food, Travel, Weather), 24 training sentences, six separate test sentences. All six test sentences were classified correctly by each runtime.
- Numeric classification: three classes, 54 rows, features on different scales, and three separate test inputs. All three test inputs were classified correctly by each runtime.
- Regression: a linear relationship and a two-variable relationship, 60 rows each. Both runtimes predicted the four separate test inputs within the predefined tolerances (1 for linear, 2 for multivariable).
- Python feature-format tests: image, pose, hand, legacy audio and current audio. Synthetic features test training and serialization; they do not measure camera accuracy.

Details: `ml-offline-training.json`.

## Python training controls and saved-model compatibility

Passed 21 UI checks: import, predict, save, export, close/restart the browser, reopen, select Python training, train, cancel retraining without losing the previous model, train again, and reject invalid audio dimensions. All eight text/numeric runtime variants retained their predictions after browser restart.

The six existing Python model-import and browser-job unit tests also passed, including legacy models and worker failure/cancellation handling.

Details: `ml-offline-ui.json`.

## Fix and saved audio verification

The Python trainer rejected the current 2032-value audio format because validation accepted only the older 2000-value format. It now accepts both formats while retaining the requirement that every example in a dataset has matching dimensions. Unsupported dimensions are rejected in actual Python-worker tests.

An isolated copy of `Live audio - improved acoustic features` trained successfully through Python. All 16 existing labeled samples were classified correctly, with identical predictions after serialization/restoration. The original model was not overwritten. These are saved-sample replays, not fresh independent microphone tests.

Details: `ml-python-saved-audio.json`.

## Limits and initial failures

No camera or microphone was requested in any of these tests. All work used separate test browser profiles, generated datasets, or copies of saved samples. No changes were committed or pushed.

The initial training run also encountered one generic asset-fetch failure. It did not recur in the complete rerun, which recorded zero failed requests. An initial UI test failed because the test did not expand Advanced settings before editing epochs; the corrected test passed.

These results do not establish universal model accuracy. Fresh full-body pose tests and broader hand/image/audio tests across people, lighting, backgrounds, devices and viewpoints remain separate live-validation work.
