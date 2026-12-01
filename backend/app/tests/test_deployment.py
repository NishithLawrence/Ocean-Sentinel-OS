import hashlib
from io import BytesIO
from unittest.mock import patch

import pytest
from sqlalchemy import func, select

from scripts.fetch_model import ModelArtifactError, ensure_model


def test_existing_model_needs_no_network(tmp_path):
    artifact = tmp_path / 'model.onnx'
    content = b'fixture artifact'
    artifact.write_bytes(content)
    with patch('scripts.fetch_model.build_opener') as opener:
        assert 'existing' in ensure_model(artifact, '', hashlib.sha256(content).hexdigest())
        opener.assert_not_called()


@pytest.mark.parametrize('mode', ['success', 'mismatch', 'disconnect'])
def test_model_download_is_atomic_and_cleans_up(tmp_path, mode):
    target = tmp_path / 'model.onnx'
    target.write_bytes(b'previous artifact')
    content = b'fixture bytes'

    class Reply(BytesIO):
        status = 200

        def geturl(self):
            return 'https://example.com/model.onnx'

        def read1(self, size):
            if mode == 'disconnect':
                raise TimeoutError('fixture disconnect')
            return super().read1(size)

    expected = hashlib.sha256(b'wrong' if mode == 'mismatch' else content).hexdigest()
    with patch('scripts.fetch_model.build_opener') as factory:
        factory.return_value.open.return_value = Reply(content)
        if mode == 'success':
            assert 'verified' in ensure_model(target, 'https://example.com/model.onnx', expected)
        else:
            with pytest.raises(ModelArtifactError):
                ensure_model(target, 'https://example.com/model.onnx', expected)
    assert target.read_bytes() == (content if mode == 'success' else b'previous artifact')
    assert list(tmp_path.iterdir()) == [target]


def test_model_download_rejects_missing_and_insecure_configuration(tmp_path):
    target = tmp_path / 'model.onnx'
    with pytest.raises(ModelArtifactError, match='wrong hash'):
        ensure_model(target, '', 'a' * 64)
    with pytest.raises(ModelArtifactError, match='HTTPS'):
        ensure_model(target, 'http://example.com/model.onnx', 'a' * 64)


def test_production_rejects_development_defaults(configured_backend):
    from pydantic import ValidationError
    from app.config import DEVELOPMENT_JWT_KEY, Settings

    with pytest.raises(ValidationError, match='strong production'):
        Settings(_env_file=None, environment='production', jwt_secret_key=DEVELOPMENT_JWT_KEY)
    with pytest.raises(ValidationError, match='requires MODEL_MODE=onnx'):
        Settings(_env_file=None, environment='production', jwt_secret_key='fixture-key-' * 5, model_mode='stub')
    with pytest.raises(ValidationError, match='requires sslmode'):
        Settings(_env_file=None, environment='production', jwt_secret_key='fixture-key-' * 5, model_mode='onnx',
                 model_sha256='a' * 64, database_url='postgresql://example.com/fixture?sslmode=disable')


def test_postgres_engine_selects_psycopg_and_small_pool(configured_backend):
    from app.database import create_database_engine

    engine = create_database_engine('postgresql://example.com/fixture?sslmode=require&channel_binding=require')
    try:
        assert engine.dialect.driver == 'psycopg'
        assert engine.pool.size() == 2
        assert engine.url.query['channel_binding'] == 'require'
    finally:
        engine.dispose()


def test_demo_seed_is_idempotent_without_password_rotation(configured_backend, tmp_path):
    from pydantic import SecretStr
    from sqlalchemy.orm import sessionmaker
    from app.auth.passwords import verify_password
    from app.database import Base, create_database_engine
    from app.models import Mission, Prediction, Reef, SimulatedTelemetry, Team, User
    from app.services.demo_seed import seed_demo

    engine = create_database_engine(f'sqlite:///{(tmp_path / "seed.db").as_posix()}')
    sessions = sessionmaker(bind=engine)
    try:
        Base.metadata.create_all(engine)
        for password in ('fixture-only-password-1', 'fixture-only-password-2'):
            with sessions.begin() as db:
                seed_demo(db, 'eval@example.com', SecretStr(password))
        with sessions() as db:
            evaluator = db.scalar(select(User))
            assert evaluator.role == 'Marine Conservation Officer'
            assert verify_password('fixture-only-password-1', evaluator.password_hash)
            for model, count in [(User, 1), (Reef, 11), (SimulatedTelemetry, 1), (Team, 0), (Mission, 0), (Prediction, 0)]:
                assert db.scalar(select(func.count()).select_from(model)) == count
            observation = db.scalar(select(SimulatedTelemetry))
            assert db.get(Reef, observation.site_id) is not None
    finally:
        engine.dispose()
