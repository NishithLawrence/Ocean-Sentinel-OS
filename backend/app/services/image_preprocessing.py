from io import BytesIO

import numpy as np
from PIL import Image, UnidentifiedImageError

MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_IMAGE_PIXELS = 25_000_000
IMAGE_FORMATS = {'image/jpeg': 'JPEG', 'image/png': 'PNG'}


def decode_image(content: bytes, content_type: str) -> Image.Image:
    try:
        with Image.open(BytesIO(content), formats=list(IMAGE_FORMATS.values())) as image:
            if image.format != IMAGE_FORMATS[content_type] or image.width * image.height > MAX_IMAGE_PIXELS:
                raise ValueError('Unexpected image format or dimensions.')
            image.verify()
        with Image.open(BytesIO(content)) as image:
            return image.convert('RGB')
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, SyntaxError) as error:
        raise ValueError('Unable to decode image.') from error


def preprocess(image: Image.Image, metadata: dict) -> np.ndarray:
    # The handoff specifies direct resize but omits interpolation.
    resized = image.resize(tuple(metadata['size']), Image.Resampling.BILINEAR)
    pixels = np.asarray(resized, dtype=np.float32) / np.float32(255)
    mean = np.asarray(metadata['mean'], dtype=np.float32)
    std = np.asarray(metadata['std'], dtype=np.float32)
    return np.ascontiguousarray(((pixels - mean) / std).transpose(2, 0, 1)[None])
