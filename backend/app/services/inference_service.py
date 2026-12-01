import hashlib
import json
import logging
from pathlib import Path

import numpy as np
from PIL import Image

from app.config import get_settings
from app.services.image_preprocessing import preprocess

MODEL_DIRECTORY = Path(__file__).resolve().parents[2] / 'models'
MODEL_VERSION = 'resnet50-v1'
EXPECTED_METADATA = {
    'input_name': 'input', 'output_name': 'probabilities', 'output': 'probabilities',
    'size': [224, 224], 'resize': 'direct resize to 224x224, no crop',
    'color': 'RGB', 'layout': 'NCHW', 'dtype': 'float32', 'scale': 'divide by 255',
    'mean': [0.485, 0.456, 0.406], 'std': [0.229, 0.224, 0.225],
}


class ModelUnavailableError(Exception):
    pass


class InferenceService:
    def __init__(self, mode: str, directory: Path = MODEL_DIRECTORY):
        self.mode = mode
        self.session = None
        self.hint = None
        if mode == 'stub':
            return

        model_path = directory / 'model.onnx'
        logger = logging.getLogger('uvicorn.error.model')
        if not model_path.is_file():
            self.hint = 'ONNX model file unavailable. Run the verified model retrieval step.'
            logger.warning('ONNX model file unavailable.')
            return
        expected = get_settings().model_sha256.lower()
        if expected:
            try:
                with model_path.open('rb') as artifact:
                    actual = hashlib.file_digest(artifact, 'sha256').hexdigest()
            except OSError:
                self.hint = 'ONNX model file is unreadable. Verify the installed artifact.'
                logger.warning('ONNX model file unreadable.')
                return
            if actual != expected:
                self.hint = 'ONNX model hash verification failed. Install the approved model artifact.'
                logger.warning('ONNX model hash verification failed.')
                return

        try:
            self.labels = json.loads((directory / 'labels.json').read_text(encoding='utf-8'))
            self.metadata = json.loads((directory / 'preprocess.json').read_text(encoding='utf-8'))
            if not isinstance(self.labels, list) or sorted(self.labels) != ['bleached', 'healthy']:
                raise ValueError('Invalid labels.')
            if any(self.metadata.get(key) != value for key, value in EXPECTED_METADATA.items()):
                raise ValueError('Unsupported preprocessing metadata.')

            import onnxruntime

            session = onnxruntime.InferenceSession(str(model_path), providers=['CPUExecutionProvider'])
            (input_meta,) = session.get_inputs()
            (output_meta,) = session.get_outputs()
            if (input_meta.name, input_meta.type) != ('input', 'tensor(float)') or not self._shape_matches(input_meta.shape, [3, 224, 224]):
                raise ValueError('Invalid ONNX input.')
            if (output_meta.name, output_meta.type) != ('probabilities', 'tensor(float)') or not self._shape_matches(output_meta.shape, [len(self.labels)]):
                raise ValueError('Invalid ONNX output.')
            self.session = session
            logger.info('ONNX model ready (%s, CPUExecutionProvider).', MODEL_VERSION)
        except Exception as error:
            self.hint = 'Check that backend/models contains the compatible M1 ONNX export, labels.json and preprocess.json, and that ONNX Runtime CPU is installed.'
            logger.warning('ONNX session or metadata initialization failed (%s).', type(error).__name__)

    @staticmethod
    def _shape_matches(shape: list, dimensions: list[int]) -> bool:
        return bool(shape) and (shape[0] in (1, None) or isinstance(shape[0], str)) and shape[1:] == dimensions

    @property
    def model_version(self) -> str | None:
        return 'stub' if self.mode == 'stub' else MODEL_VERSION if self.session is not None else None

    def predict(self, image: Image.Image) -> dict[str, float]:
        if self.mode == 'stub':
            digest = hashlib.sha256(image.tobytes()).digest()
            probability = int.from_bytes(digest[:2], 'big') / 65535
            return {'bleached': probability, 'healthy': 1 - probability}
        if self.session is None:
            raise ModelUnavailableError(self.hint)

        try:
            (batch,) = self.session.run([self.metadata['output_name']], {
                self.metadata['input_name']: preprocess(image, self.metadata),
            })
            if batch.shape != (1, len(self.labels)):
                raise ValueError('Unexpected probability shape.')
            values = batch[0]
            if not np.all(np.isfinite(values) & (values >= 0) & (values <= 1)) or not np.isclose(values.sum(), 1, atol=1e-4):
                raise ValueError('Invalid probability distribution.')
            return dict(zip(self.labels, map(float, values), strict=True))
        except Exception as error:
            logging.getLogger(__name__).warning('ONNX inference failed (%s).', type(error).__name__)
            raise ModelUnavailableError('Check the ONNX export and runtime compatibility, then retry.') from error
