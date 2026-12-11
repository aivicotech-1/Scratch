# Saved ML models in Python Editor and Notebook

Train a model in Blocks Orbit ML Studio and save the project. In **Python Editor** or **Py Notebook**, open **Modules/Libraries → My ML models**, select the model, and click **Add example**. The editor creates a new Python file; the notebook inserts a code cell after the selected cell. Existing code is preserved.

The picker shows trained, unarchived models saved in the same browser and site. **Refresh models** reads the current saved models. Each example uses the model's stable ID, so duplicate names are safe. A model retrained and saved under that ID is reloaded on the next prediction. Deleted or archived models produce an error.

## Python API

```python
from orbit_ml import MLModel, list_models

print(list_models())
model = MLModel("paste-the-id-from-the-picker")

# Text model:
result = model.predict("I enjoyed this lesson")

# Numeric model: use the same feature order as training, without the target column.
result = model.predict([12, 7])

# Image, object, pose, hand or audio model: import the file into Project files first.
result = model.predict_file("sample.png")  # or sample.wav for audio

# Visual models can also analyse the current stage.
result = model.predict(source="stage")

# Or choose an image/audio file in My ML models, then:
result = model.predict()
```

Use the call matching your model type; the examples above are alternatives. Input files are limited to 8 MB. Choosing an input in the picker does not import it into the Python project, and that selection lasts only until reload or **Clear input**. Use Project files plus `predict_file()` to keep input media with a saved Python project. Stage input includes a camera feed only if you have explicitly started the existing stage camera.

Classification results contain `label`, `confidence` (0–1), and `scores` (a list of `{label, score}` dictionaries, highest first). Object results contain `boxes`, `label` and `confidence`; each box contains a pixel `bbox` of `[x, y, width, height]`, a `label` and a `score`. Regression results contain `value`, a string `label`, and `confidence=None` because regression does not produce classification confidence. All results include `model_id` and `kind`. `model.result` holds the most recent successful prediction and is cleared before a new attempt.

```python
# Respond with a sprite after making a prediction:
Sprite("Tobi").say(str(result.get("value", result["label"])))

# For a classifier:
if result["confidence"] is not None and result["confidence"] >= 0.8:
    Sprite("Tobi").move(20)
```

`list_models()` returns dictionaries containing `id`, `name`, `kind`, `regression`, `labels`, and `input_count`. For numeric models, `input_count` is the number of values to pass. For other kinds, it is the engine's feature-vector length, not the number of user inputs.

Python examples use ordinary synchronous method calls supported by the existing browser Python runtime. Notebook cells share the current model variable until the kernel is restarted or the notebook session is reset. Stop/Restart cancels queued predictions and discards late results; an already running browser inference may finish its computation before the next queued request starts.

## Storage and testing limits

Python project exports include scripts and imported project media, but **not ML models**. Export/import the ML project separately when changing browsers, computers, or sites (localhost and the deployed site have separate storage).

Inference uses the same engines and trained artifacts as ML Studio and Blocks. Successful fixture tests check the integration, not accuracy for every real-world input. Live microphone testing and the earlier Book/Pen accuracy issue remain separate deferred tests. This integration does not automatically request camera or microphone access.

## Validation commands

With the development server running:

```text
node scripts/test-py-editor-ml.cjs
node scripts/test-py-editor-ml-media.cjs
```

Tests run in isolated browser profiles, train real fixture models, and leave user projects untouched. The notebook test needs internet access for its existing IPython packages. The media test uses bundled image/audio fixtures and does not open capture devices.
