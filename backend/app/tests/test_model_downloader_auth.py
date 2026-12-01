"""Offline checks for the build-time private model download."""
import hashlib
from io import BytesIO
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request

import pytest

from scripts.fetch_model import HTTPSOnlyRedirect, ModelArtifactError, ensure_model

HF_URL = 'https://huggingface.co/NishithLawrence/ocean-sentinel-resnet50/resolve/main/model.onnx'
TOKEN = 'fixture-token-never-use-live'


class Reply(BytesIO):
    status = 200

    def __init__(self, content, url=HF_URL, content_length=None, interrupt=False):
        super().__init__(content)
        self.url = url
        self.headers = {} if content_length is None else {'Content-Length': str(content_length)}
        self.interrupt = interrupt

    def geturl(self):
        return self.url

    def read1(self, size):
        if self.interrupt:
            raise TimeoutError('signed-url?secret=fixture-token-never-use-live')
        return super().read1(size)


def test_private_download_uses_bearer_only_for_approved_repo(tmp_path, monkeypatch):
    monkeypatch.setenv('HF_TOKEN', TOKEN)
    content = b'fixture model'
    target = tmp_path / 'model.onnx'
    with patch('scripts.fetch_model.build_opener') as factory:
        factory.return_value.open.return_value = Reply(content, content_length=len(content))
        assert 'verified' in ensure_model(target, HF_URL, hashlib.sha256(content).hexdigest())
        request = factory.return_value.open.call_args.args[0]
        assert request.get_header('Authorization') == f'Bearer {TOKEN}'
        assert target.read_bytes() == content


def test_missing_token_for_private_repo_fails_before_network(tmp_path, monkeypatch):
    monkeypatch.delenv('HF_TOKEN', raising=False)
    with patch('scripts.fetch_model.build_opener') as factory:
        with pytest.raises(ModelArtifactError, match='requires HF_TOKEN'):
            ensure_model(tmp_path / 'model.onnx', HF_URL, 'a' * 64)
        factory.assert_not_called()


@pytest.mark.parametrize('status', [401, 403])
def test_authorization_failure_is_secret_free(tmp_path, monkeypatch, status):
    monkeypatch.setenv('HF_TOKEN', TOKEN)
    signed = 'https://cdn.example.net/file?signature=private-signed-url'
    with patch('scripts.fetch_model.build_opener') as factory:
        factory.return_value.open.side_effect = HTTPError(signed, status, TOKEN, {}, None)
        with pytest.raises(ModelArtifactError, match='authorization failed') as failure:
            ensure_model(tmp_path / 'model.onnx', HF_URL, 'a' * 64)
    assert TOKEN not in str(failure.value)
    assert signed not in str(failure.value)
    assert not (tmp_path / 'model.onnx').exists()
    assert list(tmp_path.iterdir()) == []


def test_cross_host_redirect_removes_credentials_and_rejects_downgrade():
    original = Request(HF_URL, headers={'Authorization': f'Bearer {TOKEN}', 'User-Agent': 'fixture'})
    redirect = HTTPSOnlyRedirect()
    signed = 'https://cdn.example.net/file?signature=private-signed-url'
    redirected = redirect.redirect_request(original, None, 302, 'Found', {}, signed)
    assert redirected.full_url == signed
    assert redirected.get_header('Authorization') is None
    assert redirected.get_header('User-agent') == 'fixture'
    same_repo = redirect.redirect_request(original, None, 302, 'Found', {}, HF_URL + '?revision=1')
    assert same_repo.get_header('Authorization') == f'Bearer {TOKEN}'
    other_repo = redirect.redirect_request(original, None, 302, 'Found', {}, 'https://huggingface.co/other/repo/resolve/main/model.onnx')
    assert other_repo.get_header('Authorization') is None
    with pytest.raises(ModelArtifactError, match='HTTPS'):
        redirect.redirect_request(original, None, 302, 'Found', {}, 'http://cdn.example.net/model.onnx')


@pytest.mark.parametrize('mode', ['wrong_hash', 'short_body', 'interrupted'])
def test_bad_download_preserves_existing_artifact(tmp_path, monkeypatch, mode):
    monkeypatch.setenv('HF_TOKEN', TOKEN)
    target = tmp_path / 'model.onnx'
    target.write_bytes(b'previous artifact')
    content = b'fixture model'
    expected = hashlib.sha256(b'other' if mode == 'wrong_hash' else content).hexdigest()
    reply = Reply(content, content_length=len(content) + (1 if mode == 'short_body' else 0),
                  interrupt=mode == 'interrupted')
    with patch('scripts.fetch_model.build_opener') as factory:
        factory.return_value.open.return_value = reply
        with pytest.raises(ModelArtifactError) as failure:
            ensure_model(target, HF_URL, expected)
    assert target.read_bytes() == b'previous artifact'
    assert list(tmp_path.iterdir()) == [target]
    assert TOKEN not in str(failure.value)
    assert 'signed-url' not in str(failure.value)


def test_generic_https_download_never_receives_hf_token(tmp_path, monkeypatch):
    monkeypatch.setenv('HF_TOKEN', TOKEN)
    content = b'other approved artifact'
    with patch('scripts.fetch_model.build_opener') as factory:
        factory.return_value.open.return_value = Reply(content, url='https://example.com/model.onnx')
        ensure_model(tmp_path / 'model.onnx', 'https://example.com/model.onnx', hashlib.sha256(content).hexdigest())
        assert factory.return_value.open.call_args.args[0].get_header('Authorization') is None
