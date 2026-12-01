"""Fetch and verify the pinned ONNX artifact during the service build."""
import hashlib
import os
import re
import tempfile
from pathlib import Path
from time import monotonic
from urllib.parse import urlsplit
from urllib.request import HTTPSHandler, HTTPRedirectHandler, Request, build_opener

MODEL_PATH = Path(__file__).resolve().parents[1] / 'models' / 'model.onnx'
CHUNK_SIZE = 1024 * 1024
MAX_BYTES = 100 * CHUNK_SIZE
CONNECT_TIMEOUT = 20
TOTAL_TIMEOUT = 300


class ModelArtifactError(Exception):
    """An artifact operation failed without exposing its URL or credentials."""


def validate_url(url: str) -> None:
    parts = urlsplit(url)
    if parts.scheme != 'https' or not parts.hostname or parts.username or parts.password or parts.fragment:
        raise ModelArtifactError('Use an explicit HTTPS artifact URL without embedded user credentials.')


class HTTPSOnlyRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        validate_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def sha256_file(path: Path) -> str:
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def ensure_model(target: Path, url: str, expected: str) -> str:
    expected = expected.strip().lower()
    if not re.fullmatch(r'[0-9a-f]{64}', expected):
        raise ModelArtifactError('Set MODEL_SHA256 to the 64 hexadecimal digits of the approved artifact.')
    if target.is_file() and sha256_file(target) == expected:
        return 'Verified existing model artifact.'
    if not url:
        raise ModelArtifactError('Model is missing or has the wrong hash. Configure MODEL_DOWNLOAD_URL.')
    validate_url(url)
    opener = build_opener(HTTPSHandler(), HTTPSOnlyRedirect())
    target.parent.mkdir(parents=True, exist_ok=True)
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(dir=target.parent, prefix='.model-', suffix='.part', delete=False) as temp:
            temp_path = Path(temp.name)
            digest = hashlib.sha256()
            started = monotonic()
            total = 0
            with opener.open(Request(url, headers={'User-Agent': 'Ocean-Sentinel-model-build'}), timeout=CONNECT_TIMEOUT) as response:
                validate_url(response.geturl())
                if response.status != 200:
                    raise ModelArtifactError('Model download did not return HTTP 200.')
                while True:
                    if monotonic() - started > TOTAL_TIMEOUT:
                        raise ModelArtifactError('Model download exceeded its time limit.')
                    chunk = response.read1(CHUNK_SIZE)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > MAX_BYTES:
                        raise ModelArtifactError('Model download exceeded its size limit.')
                    digest.update(chunk)
                    temp.write(chunk)
            if digest.hexdigest() != expected:
                raise ModelArtifactError('Model hash verification failed. Check the approved asset and SHA-256.')
        os.replace(temp_path, target)
    except ModelArtifactError:
        raise
    except (OSError, ValueError) as error:
        raise ModelArtifactError(f'Model download or installation failed ({type(error).__name__}). Check access and retry.') from None
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)
    return 'Downloaded and verified model artifact.'


if __name__ == '__main__':
    try:
        print(ensure_model(MODEL_PATH, os.getenv('MODEL_DOWNLOAD_URL', ''), os.getenv('MODEL_SHA256', '')))
    except (ModelArtifactError, OSError, ValueError) as error:
        raise SystemExit(str(error) if isinstance(error, ModelArtifactError) else 'Cannot verify the model artifact configuration or file.') from None
