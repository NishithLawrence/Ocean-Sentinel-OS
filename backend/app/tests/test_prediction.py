from datetime import date
from unittest.mock import patch

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError

A9_FIELDS = set('prediction_id class confidence low_confidence probabilities telemetry risk explanation recommended_actions model_version latency_ms'.split())


@pytest.mark.parametrize('format_label', ['JPEG', 'PNG'])
def test_valid_image_runs_real_onnx_and_persists(scan, db_session, running_app, format_label):
    from app.models.prediction import Prediction

    app, _ = running_app
    session = app.state.inference.session
    assert session.get_providers() == ['CPUExecutionProvider']
    response = scan(format_label=format_label)
    assert response.status_code == 200
    result = response.json()
    assert set(result) == A9_FIELDS
    assert result['class'] == 'bleached'
    assert result['probabilities'] == {'bleached': 0.75, 'healthy': 0.25}
    assert result['confidence'] == max(result['probabilities'].values())
    assert result['low_confidence'] is False and result['risk'] == 'Critical'
    assert result['telemetry'] == {'dhw': 8.0, 'sst_anomaly': 1.25, 'source': 'simulated'}
    assert result['latency_ms'] >= 0
    assert app.state.inference.session is session
    with db_session() as db:
        row = db.get(Prediction, result['prediction_id'])
        assert row.probabilities_json == result['probabilities']
        assert row.user_id == 1 and row.site_id == 1
        assert not any('image' in name or 'file' in name for name in Prediction.__table__.columns.keys())


@pytest.mark.parametrize(('condition', 'expected'), [
    ('unsupported', 415), ('oversized', 413), ('corrupt', 400), ('missing', 422),
    ('unknown_site', 404), ('unauthorized', 401),
])
def test_bad_prediction_upload_does_not_persist(scan, client, auth, db_session, condition, expected):
    from app.models.prediction import Prediction
    from app.services.image_preprocessing import MAX_IMAGE_BYTES

    arguments = {
        'unsupported': {'mime': 'text/plain'}, 'corrupt': {'content': b'Invalid image'},
        'unknown_site': {'site': 999}, 'unauthorized': {'user': None},
    }
    if condition == 'missing':
        response = client.post('/api/v1/predict', headers=auth())
    elif condition == 'oversized':
        response = scan(content=b'x' * (MAX_IMAGE_BYTES + 1))
    else:
        response = scan(**arguments[condition])
    assert response.status_code == expected
    if expected != 401:
        assert set(response.json()) == {'detail', 'hint'}
    with db_session() as db:
        assert db.scalar(select(func.count()).select_from(Prediction)) == 0


@pytest.mark.parametrize(('probability', 'dhw', 'level', 'conditions'), [
    (0.70, 8, 'Critical', ['at least 0.70', 'at least 8']),
    (0.699, 8, 'High', ['DHW 8 is at least 4']),
    (0.399, 4, 'High', ['DHW 4 is at least 4']),
    (0.399, 1, 'Moderate', ['DHW 1 is at least 1']),
    (0.399, 0.999, 'Low', ['below 0.40', 'DHW 0.999 is below 1']),
    (0.70, None, 'High', ['at least 0.70', 'unavailable']),
    (0.40, None, 'Moderate', ['at least 0.40', 'unavailable']),
    (0.399, None, 'Low', ['below 0.40', 'unavailable']),
])
def test_risk_fusion_boundaries(configured_backend, probability, dhw, level, conditions):
    from app.ai.risk_engine import fuse_bleaching_risk

    risk, explanations, actions = fuse_bleaching_risk(probability, dhw)
    assert risk == level and actions
    assert len(explanations) == len(conditions)
    assert all(any(condition in reason for reason in explanations) for condition in conditions)
    if dhw is None:
        assert not any('DHW ' in reason for reason in explanations)


def test_history_filters_and_pagination_respect_ownership(client, scan, auth):
    first = scan(user=1, site=1).json()
    second = scan(user=1, site=2).json()
    other = scan(user=2, site=1).json()
    path = '/api/v1/history'
    assert client.get(path).status_code == 401

    def ids(actor, **params):
        response = client.get(path, headers=auth(actor, role='Admin'), params=params)
        assert response.status_code == 200
        return [row['prediction_id'] for row in response.json()]

    assert ids(1) == [second['prediction_id'], first['prediction_id']]
    assert ids(2) == [other['prediction_id']]
    assert ids(3) == [other['prediction_id'], second['prediction_id'], first['prediction_id']]
    assert ids(1, site_id=1, limit=1, user_id=2, role='Admin') == [first['prediction_id']]
    assert ids(1, limit=1, offset=1) == [first['prediction_id']]
    assert ids(1, site_id=1, offset=1) == []
    today = client.get(path, headers=auth()).json()[0]['created_at'][:10]
    assert ids(1, **{'from': today, 'to': today}) == ids(1)
    assert ids(1, to=date(2000, 1, 1)) == []
    assert client.get(path, headers=auth(), params={'limit': 101}).status_code == 422
    assert client.get(path, headers=auth(), params={'from': today, 'to': '2000-01-01'}).status_code == 422


def test_pdf_is_downloadable_and_access_is_scoped(client, scan, auth):
    prediction = scan().json()['prediction_id']
    path = f'/api/v1/report/{prediction}'
    owner = client.get(path, headers=auth())
    assert owner.status_code == 200 and owner.content.startswith(b'%PDF-')
    assert owner.headers['Content-Type'] == 'application/pdf'
    assert 'attachment' in owner.headers['Content-Disposition']
    assert client.get(path, headers=auth(2, role='Admin')).status_code == 404
    assert client.get(path, headers=auth(3)).status_code == 200


def test_stub_is_deterministic_and_missing_telemetry_is_null(client, scan, use_inference):
    from app.services.inference_service import InferenceService

    with use_inference(InferenceService('stub')):
        assert client.get('/health').json() == {
            'status': 'ok', 'model_loaded': False, 'model_version': 'stub', 'mode': 'stub',
        }
        first, second = scan(site=2).json(), scan(site=2).json()
        assert first['probabilities'] == second['probabilities']
        assert first['telemetry'] is None and first['model_version'] == 'stub'
        assert any('unavailable' in reason for reason in first['explanation'])


def test_missing_onnx_returns_503_with_degraded_health(client, scan, use_inference, tmp_path):
    from app.services.inference_service import InferenceService

    with use_inference(InferenceService('onnx', tmp_path)):
        assert client.get('/health').json() == {
            'status': 'degraded', 'model_loaded': False, 'model_version': None, 'mode': 'onnx',
        }
        response = scan()
        assert response.status_code == 503 and set(response.json()) == {'detail', 'hint'}


@pytest.mark.parametrize(('confidence', 'low'), [(0.60, False), (0.599, True)])
def test_low_confidence_threshold(scan, running_app, confidence, low):
    app, _ = running_app
    with patch.object(app.state.inference, 'predict', return_value={'bleached': confidence, 'healthy': 1 - confidence}):
        assert scan().json()['low_confidence'] is low


def test_failed_commit_rolls_back_prediction(scan, db_session):
    from app.models.prediction import Prediction

    with patch('sqlalchemy.orm.Session.commit', side_effect=SQLAlchemyError('test fixture')):
        assert scan().status_code == 500
    with db_session() as db:
        assert db.scalar(select(func.count()).select_from(Prediction)) == 0


def test_existing_reef_and_sites(client, auth):
    sites = client.get('/api/v1/sites', headers=auth())
    assert sites.status_code == 200 and [site['id'] for site in sites.json()] == [1, 2]
    response = client.get('/api/v1/reefs/1/assessment', headers=auth())
    assert response.status_code == 200 and response.json()['risk_score'] == 20


def test_openapi_documents_contracts_and_rate_limits(client):
    from app.tests.test_security import LOGIN

    spec = client.get('/openapi.json').json()
    paths = spec['paths']
    for path, method in [(LOGIN, 'post'), ('/api/v1/predict', 'post'), ('/api/v1/history', 'get'),
                         ('/api/v1/report/{prediction_id}', 'get'), ('/api/v1/sites', 'get'), ('/health', 'get')]:
        assert paths[path][method]['summary'] and paths[path][method]['description']
    predict = paths['/api/v1/predict']['post']
    assert 'multipart/form-data' in predict['requestBody']['content'] and predict['security']
    assert '429' in paths[LOGIN]['post']['responses'] and '429' in predict['responses']
    example = predict['responses']['200']['content']['application/json']['examples']['illustrative']
    assert set(example['value']) == A9_FIELDS
    assert set(spec['components']['schemas']['PredictionRead']['properties']) == A9_FIELDS
    assert 'application/pdf' in paths['/api/v1/report/{prediction_id}']['get']['responses']['200']['content']
    assert len(spec['components']['schemas']['ModelHealth']['examples']) == 3
    assert client.get('/health').json() == {
        'status': 'ok', 'model_loaded': True, 'model_version': 'resnet50-v1', 'mode': 'onnx',
    }
