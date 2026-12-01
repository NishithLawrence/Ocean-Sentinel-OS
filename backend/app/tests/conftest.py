import json
from contextlib import contextmanager
from importlib import import_module
from io import BytesIO

import onnx
import pytest
from fastapi.testclient import TestClient
from onnx import TensorProto, helper
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

PASSWORD = 'Pytest fixture only!7'
LOCAL_ORIGIN = 'http://localhost:5173'
PRODUCTION_ORIGIN = 'https://ocean-sentinel-os.vercel.app'


@pytest.fixture(scope='session')
def configured_backend(tmp_path_factory):
    startup_db = tmp_path_factory.mktemp('startup') / 'startup.db'
    with pytest.MonkeyPatch.context() as env:
        env.setenv('DATABASE_URL', f'sqlite:///{startup_db.as_posix()}')
        env.setenv('JWT_SECRET_KEY', 'pytest-only-synthetic-secret-with-no-production-use')
        env.setenv('JWT_ALGORITHM', 'HS256')
        env.setenv('JWT_ACCESS_TOKEN_EXPIRE_MINUTES', '60')
        env.setenv('MODEL_MODE', 'onnx')
        env.setenv('CORS_ORIGINS', f'{LOCAL_ORIGIN},{PRODUCTION_ORIGIN},*,http://127.0.0.1:5173')
        main = import_module('app.main')
        database = import_module('app.database')
        try:
            yield main, database
        finally:
            database.engine.dispose()


@pytest.fixture(scope='session')
def tiny_model(configured_backend, tmp_path_factory):
    from app.services.inference_service import EXPECTED_METADATA

    directory = tmp_path_factory.mktemp('tiny-onnx')
    graph = helper.make_graph(
        [helper.make_node('Constant', [], ['probabilities'], value=helper.make_tensor(
            'test_probabilities', TensorProto.FLOAT, [1, 2], [0.75, 0.25],
        ))],
        'synthetic-test-only',
        [helper.make_tensor_value_info('input', TensorProto.FLOAT, [1, 3, 224, 224])],
        [helper.make_tensor_value_info('probabilities', TensorProto.FLOAT, [1, 2])],
    )
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid('', 17)], ir_version=8)
    onnx.checker.check_model(model)
    onnx.save(model, directory / 'model.onnx')
    (directory / 'labels.json').write_text(json.dumps(['bleached', 'healthy']), encoding='utf-8')
    (directory / 'preprocess.json').write_text(json.dumps(EXPECTED_METADATA), encoding='utf-8')
    return directory


@pytest.fixture(scope='session')
def running_app(configured_backend, tiny_model):
    from app.models.user import User

    main, database = configured_backend
    inference_service = main.InferenceService
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(main, 'InferenceService', lambda mode: inference_service(mode, tiny_model))
        patch.setattr('app.services.seed_service.seed_database_if_empty', lambda db: None)
        with TestClient(main.app, client=('192.0.2.10', 40000)) as client:
            assert main.app.state.inference.session is not None
            with database.SessionLocal() as db:
                assert db.get(User, 1) is None
            yield main.app, client


@pytest.fixture(scope='session')
def password_hash(configured_backend):
    from app.auth.passwords import hash_password
    return hash_password(PASSWORD)


@pytest.fixture
def db_session(configured_backend, tmp_path, password_hash):
    from app.models.prediction import SimulatedTelemetry
    from app.models.reef import Reef
    from app.models.user import User

    _, database = configured_backend
    engine = create_engine(f'sqlite:///{(tmp_path / "test.db").as_posix()}')
    database.Base.metadata.create_all(engine)
    sessions = sessionmaker(bind=engine)
    with sessions.begin() as db:
        for user_id, role in [(1, 'Marine Conservation Officer'), (2, 'Marine Conservation Officer'), (3, 'Admin')]:
            db.add(User(
                id=user_id, employee_id=f'FIXTURE-{user_id}', full_name=f'Test User {user_id}',
                email=f'fixture{user_id}@example.com', password_hash=password_hash, role=role, organization='Tests',
            ))
        for site_id in (1, 2):
            db.add(Reef(id=site_id, reef_name=f'Test Reef {site_id}', country='Fixture',
                        latitude=0, longitude=0, coral_health=60, sea_temperature=28))
        db.add(SimulatedTelemetry(site_id=1, dhw=8, sst_anomaly=1.25))
    try:
        yield sessions
    finally:
        engine.dispose()


@pytest.fixture
def client(running_app, db_session):
    from app.database import get_db
    from app.middleware.rate_limits import limiter

    app, test_client = running_app
    previous = app.dependency_overrides.copy()

    def test_db():
        with db_session() as db:
            yield db

    app.dependency_overrides[get_db] = test_db
    limiter.reset()
    try:
        yield test_client
    finally:
        limiter.reset()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)


@pytest.fixture
def auth(configured_backend):
    from app.auth.jwt import create_access_token

    def headers(user_id=1, **claims):
        token = create_access_token({'user_id': user_id, **claims})
        return {'Authorization': f'Bearer {token}'}

    return headers


@pytest.fixture
def images():
    result = {}
    for format_label in ('JPEG', 'PNG'):
        with BytesIO() as output:
            Image.new('RGB', (16, 20), color=(120, 35, 170)).save(output, format=format_label)
            result[format_label] = output.getvalue()
    return result


@pytest.fixture
def scan(client, auth, images):
    def send(*, user=1, site=1, format_label='PNG', content=None, mime=None):
        return client.post('/api/v1/predict', headers=auth(user) if user else {},
                           files={'file': ('fixture', images[format_label] if content is None else content,
                                           mime or f'image/{format_label.lower()}')}, data={'site_id': site})
    return send


@pytest.fixture
def use_inference(running_app):
    app, _ = running_app

    @contextmanager
    def use(service):
        previous = app.state.inference
        app.state.inference = service
        try:
            yield
        finally:
            app.state.inference = previous

    return use
