"""SQLAlchemy engine, session dependency, and model metadata."""
from collections.abc import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings

settings = get_settings()


def create_database_engine(database_url: str):
    url = make_url(database_url)
    if url.drivername in ('postgres', 'postgresql', 'postgresql+psycopg'):
        url = url.set(drivername='postgresql+psycopg')
        return create_engine(url, pool_pre_ping=True, pool_size=2, max_overflow=1,
                             pool_timeout=10, connect_args={'connect_timeout': 10})
    return create_engine(url, connect_args={'check_same_thread': False} if url.get_backend_name() == 'sqlite' else {})


engine = create_database_engine(settings.database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def initialize_database() -> None:
    """Create the documented tables and import initial datasets when the application starts."""
    with engine.begin() as connection:
        if connection.dialect.name == 'postgresql':
            connection.execute(text('SELECT pg_advisory_xact_lock(18340721)'))
        Base.metadata.create_all(bind=connection)
    # SQLite create_all does not add newly declared columns to an existing table.
    if engine.dialect.name == 'sqlite' and 'missions' in inspect(engine).get_table_names():
        mission_columns = {column['name'] for column in inspect(engine).get_columns('missions')}
        if 'completed_date' not in mission_columns:
            with engine.begin() as connection:
                connection.execute(text('ALTER TABLE missions ADD COLUMN completed_date DATE'))
    if engine.dialect.name == 'sqlite' and 'teams' in inspect(engine).get_table_names():
        team_columns = {column['name'] for column in inspect(engine).get_columns('teams')}
        additions = {
            'leader_name': "TEXT NOT NULL DEFAULT ''",
            'member_count': 'INTEGER NOT NULL DEFAULT 0',
            'contact_email': "TEXT NOT NULL DEFAULT ''",
            'contact_phone': "TEXT NOT NULL DEFAULT ''",
        }
        with engine.begin() as connection:
            for column_name, column_type in additions.items():
                if column_name not in team_columns:
                    connection.execute(text(f'ALTER TABLE teams ADD COLUMN {column_name} {column_type}'))

    if settings.environment.lower() == 'production':
        if settings.demo_seed:
            from app.services.demo_seed import seed_demo
            with SessionLocal.begin() as db:
                seed_demo(db, settings.evaluator_email, settings.evaluator_password)
        return

    db = SessionLocal()
    try:
        from app.services.seed_service import seed_database_if_empty
        seed_database_if_empty(db)
    except Exception:
        db.rollback()
    finally:
        db.close()

