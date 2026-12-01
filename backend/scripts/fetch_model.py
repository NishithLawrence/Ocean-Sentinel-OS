"""Fetch and verify the pinned ONNX artifact during the service build."""
import hashlib
import os
import re
import tempfile
from pathlib import Path
from time import monotonic
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import HTTPSHandler, HTTPRedirectHandler, Request, build_opener

MODEL_PATH = Path(__file__).resolve().parents[1] / 'models' / 'model.onnx'
CHUNK_SIZE = 1024 * 1024
MAX_BYTES = 100 * CHUNK_SIZE
CONNECT_TIMEOUT = 20
TOTAL_TIMEOUT = 300
PINNED_SHA256 = '4e0ffaf01b94d93f769b5020ab3e9ded2c81c979b990e124eaff171675b600fb'
PINNED_BYTES = 93_967_653
HF_HOST = 'huggingface.co'
HF_REPO_PATH = '/NishithLawrence/ocean-sentinel-resnet50/resolve/'


class ModelArtifactError(Exception):
    """An artifact operation failed without exposing its URL or credentials."""


def validate_url(url: str) -> None:
    try:
        parts = urlsplit(url)
        valid = (parts.scheme == 'https' and bool(parts.hostname) and not parts.username
                 and not parts.password and not parts.fragment and parts.port != 0)
    except ValueError:
        valid = False
    if not valid:
        raise ModelArtifactError('Use an explicit HTTPS artifact URL without embedded user credentials.')


def is_private_hf_artifact(url: str) -> bool:
    parts = urlsplit(url)
    return (parts.hostname == HF_HOST and parts.port in (None, 443)
            and parts.path.startswith(HF_REPO_PATH))


class HTTPSOnlyRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        validate_url(newurl)
        redirected = super().redirect_request(req, fp, code, msg, headers, newurl)
        if redirected is not None and not is_private_hf_artifact(newurl):
            redirected.remove_header('Authorization')
            redirected.remove_header('Proxy-Authorization')
        return redirected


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
    headers = {'User-Agent': 'Ocean-Sentinel-model-build'}
    if is_private_hf_artifact(url):
        token = os.getenv('HF_TOKEN', '').strip()
        if not token:
            raise ModelArtifactError('Private Hugging Face model download requires HF_TOKEN.')
        if any(char in token for char in '\r\n'):
            raise ModelArtifactError('HF_TOKEN contains invalid characters.')
        headers['Authorization'] = f'Bearer {token}'
    opener = build_opener(HTTPSHandler(), HTTPSOnlyRedirect())
    target.parent.mkdir(parents=True, exist_ok=True)
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(dir=target.parent, prefix='.model-', suffix='.part', delete=False) as temp:
            temp_path = Path(temp.name)
            digest = hashlib.sha256()
            started = monotonic()
            total = 0
            with opener.open(Request(url, headers=headers), timeout=CONNECT_TIMEOUT) as response:
                validate_url(response.geturl())
                if response.status != 200:
                    raise ModelArtifactError('Model download did not return HTTP 200.')
                content_length = getattr(response, 'headers', {}).get('Content-Length')
                if content_length is not None:
                    try:
                        content_length = int(content_length)
                    except ValueError:
                        raise ModelArtifactError('Model download has an invalid content length.') from None
                    if content_length < 0 or content_length > MAX_BYTES:
                        raise ModelArtifactError('Model download has an invalid content length.')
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
            if content_length is not None and total != content_length:
                raise ModelArtifactError('Model download was incomplete.')
            if expected == PINNED_SHA256 and total != PINNED_BYTES:
                raise ModelArtifactError('Model download has the wrong size.')
            if digest.hexdigest() != expected:
                raise ModelArtifactError('Model hash verification failed. Check the approved asset and SHA-256.')
        os.replace(temp_path, target)
    except ModelArtifactError:
        raise
    except HTTPError as error:
        if error.code in (401, 403) and is_private_hf_artifact(url):
            raise ModelArtifactError('Hugging Face authorization failed. Check HF_TOKEN access.') from None
        raise ModelArtifactError(f'Model download failed with HTTP {error.code}.') from None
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
