"""Mission team assignments use eligible rows from an isolated database."""
from sqlalchemy import func, select


def add_team(db, *, team_id, availability=True, status='Available', member_count=2):
    from app.models.team import Team

    db.add(Team(
        id=team_id, team_name=f'Fixture Mission Team {team_id}', leader_name='Fixture Leader',
        specialization='Inspection Specialist', member_count=member_count,
        contact_email=f'mission-team-{team_id}@example.com', contact_phone='1234567890',
        availability=availability, status=status,
    ))


def mission_payload(team_id):
    return {
        'title': 'Fixture reef survey', 'description': 'Isolated API test',
        'reef_id': 1, 'assigned_team': team_id, 'priority': 'LOW',
        'status': 'Planned', 'scheduled_date': '2026-12-15',
    }


def test_mission_create_rejects_missing_team_without_writing(client, auth, db_session):
    from app.models.mission import Mission

    response = client.post('/api/v1/missions', json=mission_payload(999), headers=auth())
    assert response.status_code == 422
    assert response.json()['detail'] == 'Assigned team does not exist.'
    with db_session() as db:
        assert db.scalar(select(func.count()).select_from(Mission)) == 0


def test_mission_create_rejects_unavailable_team_without_writing(client, auth, db_session):
    from app.models.mission import Mission

    with db_session.begin() as db:
        add_team(db, team_id=7, availability=False)
        add_team(db, team_id=8, status='On Mission')
    for team_id in (7, 8):
        response = client.post('/api/v1/missions', json=mission_payload(team_id), headers=auth())
        assert response.status_code == 422
        assert response.json()['detail'] == 'Assigned team is unavailable.'
    with db_session() as db:
        assert db.scalar(select(func.count()).select_from(Mission)) == 0


def test_mission_create_rejects_empty_team_without_writing(client, auth, db_session):
    from app.models.mission import Mission

    with db_session.begin() as db:
        add_team(db, team_id=7, member_count=0)
    response = client.post('/api/v1/missions', json=mission_payload(7), headers=auth())
    assert response.status_code == 422
    assert response.json()['detail'] == 'Assigned team has no members.'
    with db_session() as db:
        assert db.scalar(select(func.count()).select_from(Mission)) == 0


def test_mission_create_and_update_accept_only_eligible_team(client, auth, db_session):
    from app.models.mission import Mission

    with db_session.begin() as db:
        add_team(db, team_id=7)
        add_team(db, team_id=8)
        add_team(db, team_id=9, member_count=0)
    response = client.post('/api/v1/missions', json=mission_payload(7), headers=auth())
    assert response.status_code == 201
    mission_id = response.json()['id']
    assert response.json()['assigned_team'] == 7

    for team_id, detail in [(999, 'does not exist'), (9, 'has no members')]:
        rejected = client.put(f'/api/v1/missions/{mission_id}', json={'assigned_team': team_id}, headers=auth())
        assert rejected.status_code == 422
        assert detail in rejected.json()['detail']
        with db_session() as db:
            assert db.get(Mission, mission_id).team_id == 7

    accepted = client.put(f'/api/v1/missions/{mission_id}', json={'assigned_team': 8}, headers=auth())
    assert accepted.status_code == 200
    assert accepted.json()['assigned_team'] == 8


def test_mission_authentication_still_required(client, db_session):
    from app.models.mission import Mission

    with db_session.begin() as db:
        add_team(db, team_id=7)
    response = client.post('/api/v1/missions', json=mission_payload(7))
    assert response.status_code == 401
    with db_session() as db:
        assert db.scalar(select(func.count()).select_from(Mission)) == 0
