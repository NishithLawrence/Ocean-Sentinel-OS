"""Team suggestions must reflect eligible rows in an isolated test database."""
import pytest
from sqlalchemy import func, select


def add_team(db, *, team_id: int, specialization: str, status: str = 'Available',
             availability: bool = True, member_count: int = 6):
    from app.models.team import Team

    db.add(Team(
        id=team_id, team_name=f'Fixture Team {team_id}', leader_name='Fixture Leader',
        specialization=specialization, member_count=member_count,
        contact_email=f'team{team_id}@example.com', contact_phone='1234567890',
        status=status, availability=availability,
    ))


@pytest.mark.parametrize(('teams', 'expected_id'), [
    ([{'team_id': 7, 'specialization': 'Inspection Specialist'}], 7),
    ([{'team_id': 7, 'specialization': 'Mapping Specialist'}], None),
    ([{'team_id': 7, 'specialization': 'Inspection Specialist', 'availability': False}], None),
    ([{'team_id': 7, 'specialization': 'Inspection Specialist', 'status': 'On Mission'}], None),
    ([{'team_id': 7, 'specialization': 'Inspection Specialist', 'member_count': 0}], None),
    ([], None),
    ([{'team_id': 2, 'specialization': 'Mapping Specialist'},
      {'team_id': 7, 'specialization': 'Inspection Specialist'}], 7),
])
def test_assessment_recommends_only_matching_eligible_team(client, auth, db_session, teams, expected_id):
    from app.models.mission import Mission

    with db_session.begin() as db:
        for team in teams:
            add_team(db, **team)

    response = client.get('/api/v1/reefs/1/assessment', headers=auth())
    assert response.status_code == 200
    recommendation = response.json()['operational_recommendation']
    assert recommendation['suggested_team_id'] == expected_id
    if expected_id is None:
        assert recommendation['suggested_team_name'] is None
        assert recommendation['team_message'] == 'No suitable team available.'
        assert 'Team Alpha' not in response.text
    else:
        assert recommendation['suggested_team_name'] == f'Fixture Team {expected_id}'
        assert recommendation['team_message'] is None
        assert expected_id != 1
    with db_session() as db:
        assert db.scalar(select(func.count()).select_from(Mission)) == 0


def test_recommendation_without_database_has_no_team(configured_backend):
    from app.models.reef import Reef
    from app.services.ai_recommendation_service import generate_ai_recommendation

    reef = Reef(reef_name='Fixture Reef', coral_health=60, sea_temperature=28,
                bleaching_alert=False, protected_area=False)
    recommendation = generate_ai_recommendation(reef)['operational_recommendation']
    assert recommendation['suggested_team_id'] is None
    assert recommendation['suggested_team_name'] is None
    assert recommendation['team_message'] == 'No suitable team available.'
