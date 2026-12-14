"""Local Python/TensorFlow training jobs. No user code is executed."""
import base64
import copy
import importlib.util
import math
import os
import random
import threading
import time
import uuid

MAX_CELLS = 1_000_000


def validate_request(data):
    if not isinstance(data, dict) or data.get('kind') not in ('num', 'text', 'image', 'pose', 'hand', 'audio'):
        raise ValueError('Python training currently supports numbers, text, image, pose, hand-pose and audio projects.')
    rows = data.get('entries')
    if not isinstance(rows, list) or not 4 <= len(rows) <= 5000:
        raise ValueError('Provide 4–5000 training examples.')
    regression = data.get('regression', False)
    if not isinstance(regression, bool) or (regression and data['kind'] != 'num'):
        raise ValueError('Only numeric projects support regression.')
    dimension = None
    labels = []
    counts = {}
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError('Invalid training row.')
        values = row.get('features')
        if not isinstance(values, list) or not 1 <= len(values) <= 5000:
            raise ValueError('Invalid feature dimensions.')
        if dimension is None:
            dimension = len(values)
        if len(values) != dimension or any(type(v) not in (int, float) or not math.isfinite(v) or abs(v) > 1e12 for v in values):
            raise ValueError('Features must have matching dimensions and finite values within ±1e12.')
        target = row.get('target')
        if regression:
            if type(target) not in (int, float) or not math.isfinite(target) or abs(target) > 1e12:
                raise ValueError('Regression targets must be finite numbers within ±1e12.')
        else:
            if not isinstance(target, str) or not target.strip() or len(target) > 80:
                raise ValueError('Class labels must be nonempty strings of at most 80 characters.')
            if target not in counts:
                labels.append(target)
            counts[target] = counts.get(target, 0) + 1
    if dimension * len(rows) > MAX_CELLS:
        raise ValueError('Dataset exceeds the 1,000,000 feature-value limit.')
    if data['kind'] == 'text' and dimension != 512:
        raise ValueError('Text training expects 512-dimensional sentence embeddings.')
    if data['kind'] == 'image' and dimension != 1024:
        raise ValueError('Image training expects 1024-dimensional MobileNet features.')
    if data['kind'] in ('pose', 'hand') and dimension != (99 if data['kind'] == 'pose' else 63):
        raise ValueError('Pose training expects 99 features; hand-pose training expects 63 normalized landmark features.')
    if data['kind'] == 'audio' and dimension not in (2000, 2032):
        raise ValueError('Audio training expects 2000 embedding features or 2032 embedding and acoustic features. Use one consistent format across all examples.')
    if not regression and (not 2 <= len(labels) <= 20 or min(counts.values()) < 2):
        raise ValueError('Each of 2–20 classes needs at least two examples.')
    for key, low, high in [('epochs', 1, 500), ('batchSize', 1, 128)]:
        if type(data.get(key)) is not int or not low <= data[key] <= high:
            raise ValueError('Invalid ' + key + '.')
    rate = data.get('rate')
    if type(rate) not in (int, float) or not math.isfinite(rate) or not .00001 <= rate <= .1:
        raise ValueError('Invalid learning rate.')
    return copy.deepcopy(data)


class Cancelled(Exception):
    pass


def image_training_split(data, rows, training):
    """Only training examples may contribute to image matching after export."""
    if data['kind'] != 'image':
        return {}
    included = {id(row) for row in training}
    return {'imageTrainingIndices': [i for i, row in enumerate(rows) if id(row) in included]}


def train_dense(data, progress, cancel):
    """Train a small dense network and export little-endian float32 weights."""
    if cancel():
        raise Cancelled()
    import numpy as np
    try:
        import tensorflow as tf
    except ImportError as error:
        raise ValueError('TensorFlow native runtime could not load. Use ML_PYTHON_ENGINE=numpy or run TensorFlow in a permitted environment.') from error
    rng = np.random.default_rng(42)
    rows = data['entries']
    regression = data['regression']
    labels = [] if regression else list(dict.fromkeys(row['target'] for row in rows))
    groups = [rows] if regression else [[row for row in rows if row['target'] == label] for label in labels]
    training, validation = [], []
    for group in groups:
        shuffled = [group[i] for i in rng.permutation(len(group))]
        count = max(1, len(group) // 5) if len(group) >= 5 else 0
        validation.extend(shuffled[:count])
        training.extend(shuffled[count:])
    x = np.array([r['features'] for r in training], dtype=np.float64)
    mean, sd = x.mean(axis=0), x.std(axis=0)
    sd[sd == 0] = 1
    # Match the 10x limit for normalized pose coordinates in ml-engine.js.
    if data['kind'] == 'pose':
        sd = np.maximum(sd, 0.1)
    x = ((x - mean) / sd).astype(np.float32)
    target_stats = None
    if regression:
        y = np.array([[r['target']] for r in training], dtype=np.float64)
        ym, ys = y.mean(axis=0), y.std(axis=0)
        ys[ys == 0] = 1
        target_stats = {'mean': ym.tolist(), 'sd': ys.tolist()}
        y = ((y - ym) / ys).astype(np.float32)
    else:
        y = np.eye(len(labels), dtype=np.float32)[[labels.index(r['target']) for r in training]]
    dimension = x.shape[1]
    hidden = min(64, max(8, dimension))
    model = tf.keras.Sequential([
        tf.keras.Input(shape=(dimension,)),
        tf.keras.layers.Dense(hidden, activation='relu', kernel_initializer=tf.keras.initializers.GlorotUniform(seed=42)),
        tf.keras.layers.Dense(1 if regression else len(labels), activation='linear' if regression else 'softmax', kernel_initializer=tf.keras.initializers.GlorotUniform(seed=43))])
    optimizer = tf.keras.optimizers.Adam(learning_rate=data['rate'])
    start = time.monotonic()
    try:
        for epoch in range(data['epochs']):
            total = 0.
            order = rng.permutation(len(x))
            for offset in range(0, len(x), data['batchSize']):
                if cancel():
                    raise Cancelled()
                if time.monotonic() - start > 300:
                    raise ValueError('Training exceeded the five-minute compute limit. Use fewer examples or epochs.')
                indices = order[offset:offset + data['batchSize']]
                xb, yb = tf.convert_to_tensor(x[indices]), tf.convert_to_tensor(y[indices])
                with tf.GradientTape() as tape:
                    predicted = model(xb, training=True)
                    loss = tf.reduce_mean(tf.square(predicted - yb)) if regression else tf.reduce_mean(tf.keras.losses.categorical_crossentropy(yb, predicted))
                gradients = tape.gradient(loss, model.trainable_variables)
                optimizer.apply_gradients(zip(gradients, model.trainable_variables))
                value = float(loss.numpy())
                if not math.isfinite(value):
                    raise ValueError('Training diverged. Reduce the learning rate and check the dataset.')
                total += value * len(indices)
            progress(epoch + 1, {'loss': total / len(x)})
        if cancel():
            raise Cancelled()
        evaluation = validation or training
        ex = ((np.array([r['features'] for r in evaluation], dtype=np.float64) - mean) / sd).astype(np.float32)
        outputs = model(ex, training=False).numpy()
        if regression:
            predicted = outputs[:, 0] * ys[0] + ym[0]
            metric = float(np.sqrt(np.mean((predicted - [r['target'] for r in evaluation]) ** 2)))
        else:
            metric = float(np.mean(outputs.argmax(axis=1) == [labels.index(r['target']) for r in evaluation]))
        weights = model.get_weights()
        return {'format': 'block-studio-python-dense', 'version': 1, 'dimension': dimension, 'hidden': hidden,
                'shapes': [list(w.shape) for w in weights],
                'weights': base64.b64encode(b''.join(w.astype('<f4').tobytes() for w in weights)).decode('ascii'),
                'stats': {'mean': mean.tolist(), 'sd': sd.tolist()}, 'targetStats': target_stats,
                'labels': labels, 'regression': regression, 'metric': metric,
                'metricName': 'RMSE' if regression else 'accuracy',
                'evaluation': 'held-out' if validation else 'training only',
                **image_training_split(data, rows, training), 'trainCount': len(training), 'testCount': len(validation),
                'runtime': 'python', 'engine': 'TensorFlow ' + tf.__version__}
    finally:
        del model, optimizer
        tf.keras.backend.clear_session()


def train_numpy(data, progress, cancel):
    """Python dense ReLU network trained with minibatch Adam; exports TFJS-compatible weights."""
    import numpy as np
    if cancel(): raise Cancelled()
    rng = np.random.default_rng(42)
    rows, regression = data['entries'], data['regression']
    labels = [] if regression else list(dict.fromkeys(r['target'] for r in rows))
    groups = [rows] if regression else [[r for r in rows if r['target'] == label] for label in labels]
    training, validation = [], []
    for group in groups:
        shuffled = [group[i] for i in rng.permutation(len(group))]
        count = max(1, len(group) // 5) if len(group) >= 5 else 0
        validation.extend(shuffled[:count]); training.extend(shuffled[count:])
    raw = np.array([r['features'] for r in training], dtype=np.float64)
    mean, sd = raw.mean(axis=0), raw.std(axis=0)
    sd[sd == 0] = 1
    # Match the 10x limit for normalized pose coordinates in ml-engine.js.
    if data['kind'] == 'pose':
        sd = np.maximum(sd, 0.1)
    x = (raw - mean) / sd
    target_stats = None
    if regression:
        targets = np.array([[r['target']] for r in training], dtype=np.float64)
        ym, ys = targets.mean(axis=0), targets.std(axis=0)
        ys[ys == 0] = 1
        y = (targets - ym) / ys
        target_stats = {'mean': ym.tolist(), 'sd': ys.tolist()}
    else:
        y = np.eye(len(labels))[[labels.index(r['target']) for r in training]]
    dimension, units = x.shape[1], 1 if regression else len(labels)
    hidden = min(64, max(8, dimension))
    def glorot(inputs, outputs):
        limit = math.sqrt(6 / (inputs + outputs))
        return rng.uniform(-limit, limit, (inputs, outputs))
    weights = [glorot(dimension, hidden), np.zeros(hidden), glorot(hidden, units), np.zeros(units)]
    first = [np.zeros_like(w) for w in weights]
    second = [np.zeros_like(w) for w in weights]
    def forward(values):
        pre = values @ weights[0] + weights[1]
        activation = np.maximum(0, pre)
        output = activation @ weights[2] + weights[3]
        if not regression:
            output = np.exp(output - output.max(axis=1, keepdims=True))
            output /= output.sum(axis=1, keepdims=True)
        return pre, activation, output
    start, step = time.monotonic(), 0
    for epoch in range(data['epochs']):
        total = 0.
        order = rng.permutation(len(x))
        for offset in range(0, len(x), data['batchSize']):
            if cancel(): raise Cancelled()
            if time.monotonic() - start > 300: raise ValueError('Training exceeded the five-minute compute limit.')
            indices = order[offset:offset + data['batchSize']]
            xb, yb = x[indices], y[indices]
            pre, activation, output = forward(xb)
            loss = np.mean((output - yb) ** 2) if regression else -np.mean(np.sum(yb * np.log(np.maximum(output, 1e-12)), axis=1))
            if not np.isfinite(loss): raise ValueError('Training diverged. Reduce the learning rate.')
            total += float(loss) * len(indices)
            delta = (output - yb) * (2 if regression else 1) / len(indices)
            hidden_delta = (delta @ weights[2].T) * (pre > 0)
            gradients = [xb.T @ hidden_delta, hidden_delta.sum(axis=0), activation.T @ delta, delta.sum(axis=0)]
            step += 1
            for i, gradient in enumerate(gradients):
                first[i] = .9 * first[i] + .1 * gradient
                second[i] = .999 * second[i] + .001 * gradient ** 2
                weights[i] -= data['rate'] * (first[i] / (1 - .9 ** step)) / (np.sqrt(second[i] / (1 - .999 ** step)) + 1e-8)
        progress(epoch + 1, {'loss': total / len(x)})
    if cancel(): raise Cancelled()
    evaluation = validation or training
    ex = (np.array([r['features'] for r in evaluation]) - mean) / sd
    output = forward(ex)[2]
    if regression:
        metric = float(np.sqrt(np.mean((output[:, 0] * ys[0] + ym[0] - [r['target'] for r in evaluation]) ** 2)))
    else:
        metric = float(np.mean(output.argmax(axis=1) == [labels.index(r['target']) for r in evaluation]))
    return {'format': 'block-studio-python-dense', 'version': 1, 'dimension': dimension, 'hidden': hidden,
            'shapes': [list(w.shape) for w in weights],
            'weights': base64.b64encode(b''.join(w.astype('<f4').tobytes() for w in weights)).decode('ascii'),
            'stats': {'mean': mean.tolist(), 'sd': sd.tolist()}, 'targetStats': target_stats,
            'labels': labels, 'regression': regression, 'metric': metric,
            'metricName': 'RMSE' if regression else 'accuracy', 'evaluation': 'held-out' if validation else 'training only',
            **image_training_split(data, rows, training), 'trainCount': len(training), 'testCount': len(validation), 'runtime': 'python', 'engine': 'NumPy ' + np.__version__ + ' / Adam dense network'}


class TrainingJobs:
    def __init__(self, trainer=None):
        self.jobs = {}
        self.lock = threading.Lock()
        self.engine = os.getenv("ML_PYTHON_ENGINE", "numpy")
        if self.engine not in ("numpy", "tensorflow"):
            raise ValueError("ML_PYTHON_ENGINE must be numpy or tensorflow.")
        self.trainer = trainer or (train_dense if self.engine == "tensorflow" else train_numpy)

    def capabilities(self):
        available = all(importlib.util.find_spec(name) is not None for name in (('numpy', 'tensorflow') if self.engine == 'tensorflow' else ('numpy',)))
        return {'available': available, 'runtime': 'python', 'engine': self.engine, 'kinds': ['num', 'text', 'image', 'pose', 'hand', 'audio'],
                'message': 'Python / ' + self.engine + ' training ready.' if available else 'Install requirements-ml.txt and restart server.py using that Python environment.'}

    def submit(self, owner, payload):
        data = validate_request(payload)
        with self.lock:
            now = time.monotonic()
            self.jobs = {k: v for k, v in self.jobs.items() if now - v['created'] < 900 or v['status'] in ('queued', 'running')}
            if any(v['status'] in ('queued', 'running') for v in self.jobs.values()):
                raise RuntimeError('Another Python training job is running. Wait for it to finish.')
            if len(self.jobs) >= 10:
                oldest = min(self.jobs, key=lambda k: self.jobs[k]['created'])
                del self.jobs[oldest]
            job_id = uuid.uuid4().hex
            job = {'id': job_id, 'owner': owner, 'status': 'queued', 'epochs': data['epochs'], 'epoch': 0,
                   'events': [], 'cancel': threading.Event(), 'created': now, 'result': None, 'error': None}
            self.jobs[job_id] = job
        threading.Thread(target=self._run, args=(job, data), daemon=True).start()
        return self.get(owner, job_id)

    def _run(self, job, data):
        def progress(epoch, logs):
            with self.lock:
                job['epoch'] = epoch
                job['events'].append({'epoch': epoch, 'loss': logs['loss']})
        with self.lock:
            job['status'] = 'running'
        try:
            result = self.trainer(data, progress, job['cancel'].is_set)
            with self.lock:
                if job['cancel'].is_set():
                    job['status'] = 'cancelled'
                else:
                    job['result'], job['status'] = result, 'complete'
        except Cancelled:
            with self.lock:
                job['status'] = 'cancelled'
        except Exception as error:
            with self.lock:
                job['status'], job['error'] = 'failed', str(error)[:500]

    def get(self, owner, job_id):
        with self.lock:
            job = self.jobs.get(job_id)
            if job is None or job['owner'] != owner:
                raise KeyError('Training job not found.')
            return {k: copy.deepcopy(job[k]) for k in ('id', 'status', 'epochs', 'epoch', 'events', 'result', 'error')}

    def cancel(self, owner, job_id):
        with self.lock:
            job = self.jobs.get(job_id)
            if job is None or job['owner'] != owner:
                raise KeyError('Training job not found.')
            job['cancel'].set()
        return self.get(owner, job_id)
