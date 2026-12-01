"""Minimum demonstration data. Run only against an approved demonstration database."""
from pydantic import SecretStr
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.auth.passwords import hash_password
from app.models.prediction import SimulatedTelemetry
from app.models.reef import Reef
from app.models.user import User
from app.services.seed_service import SEED_REEFS

EVALUATOR_ID = 'OCEAN-DEMO-EVALUATOR'
EVALUATOR_ROLE = 'Marine Conservation Officer'


def seed_demo(db: Session, email: str | None, password: SecretStr | None) -> None:
    if bool(email) != bool(password):
        raise ValueError('Set both EVALUATOR_EMAIL and EVALUATOR_PASSWORD or leave both unset.')
    if db.get_bind().dialect.name == 'postgresql':
        db.execute(text('SELECT pg_advisory_xact_lock(18340722)'))

    # Populate only an empty reef catalog. Respect an operator-curated catalog.
    if db.scalar(select(Reef.id).limit(1)) is None:
        sites = [Reef(**site) for site in SEED_REEFS]
        db.add_all(sites)
        db.flush()
        db.add(SimulatedTelemetry(site_id=sites[0].id, dhw=4.0, sst_anomaly=1.0))
    if email is None or password is None:
        return

    address = email.lower()
    existing = db.scalar(select(User).where(User.employee_id == EVALUATOR_ID))
    if existing:
        if existing.email != address or existing.role != EVALUATOR_ROLE:
            raise ValueError('Existing evaluator identity differs; review it privately before provisioning.')
        return
    if db.scalar(select(User.id).where(User.email == address)) is not None:
        raise ValueError('Evaluator email belongs to another account; choose a dedicated address.')
    value = password.get_secret_value()
    if len(value) < 16:
        raise ValueError('Evaluator password must contain at least 16 characters.')
    db.add(User(
        employee_id=EVALUATOR_ID, full_name='Project Evaluator', email=address,
        password_hash=hash_password(value), role=EVALUATOR_ROLE, organization='Ocean Sentinel OS demo',
    ))
