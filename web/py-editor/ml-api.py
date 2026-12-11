"""Use models saved in this browser's Blocks Orbit ML Studio."""
import base64 as _ml_base64
import mimetypes as _ml_mimetypes


def _ml_list_models():
    """Return trained, unarchived models with stable IDs and input metadata."""
    return _sprite_sync('ml_list')


class MLModel:
    def __init__(self, model_id):
        if not isinstance(model_id, str) or not model_id.strip():
            raise ValueError('Use a model ID from list_models().')
        self.id = model_id
        self.result = None

    def predict(self, data=None, *, source=None):
        """Predict text/numbers, chosen media, or source='stage'. Confidence is 0–1."""
        if source not in (None, 'stage'):
            raise ValueError("Use source='stage', predict_file(path), or choose input in My ML models.")
        self.result = None
        self.result = _sprite_sync('ml_predict', self.id, data, {'source': source})
        return self.result

    def predict_file(self, path):
        """Read an image/audio file from Project files or Python's working directory."""
        self.result = None
        with open(path, 'rb') as stream:
            content = stream.read(8 * 1024 * 1024 + 1)
        if len(content) > 8 * 1024 * 1024:
            raise ValueError('ML input files must be at most 8 MB.')
        file = {'name': str(path), 'type': _ml_mimetypes.guess_type(str(path))[0] or '',
                'data': _ml_base64.b64encode(content).decode('ascii')}
        self.result = _sprite_sync('ml_predict', self.id, None, {'file': file})
        return self.result


_studio_module('orbit_ml', {'MLModel': MLModel, 'list_models': _ml_list_models})
