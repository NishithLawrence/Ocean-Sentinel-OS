"""Central application settings loaded from environment variables."""
from functools import lru_cache
from typing import Literal

from pydantic import EmailStr, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

DEVELOPMENT_JWT_KEY = 'change-this-before-deployment'


class Settings(BaseSettings):
    model_mode: Literal['stub', 'onnx'] = 'stub'
    app_name: str = 'Ocean Sentinel OS API'
    environment: str = 'development'
    database_url: str = 'sqlite:///./ocean_sentinel.db'
    jwt_secret_key: str = DEVELOPMENT_JWT_KEY
    jwt_algorithm: str = 'HS256'
    jwt_access_token_expire_minutes: int = 60
    cors_origins: str = 'http://localhost:5173,https://ocean-sentinel-os.vercel.app'



    model_sha256: str = ''
    allow_ephemeral_sqlite: bool = False
    demo_seed: bool = False
    evaluator_email: EmailStr | None = None
    evaluator_password: SecretStr | None = None

    model_config = SettingsConfigDict(env_file='.env', extra='ignore', hide_input_in_errors=True)

    @model_validator(mode='after')
    def validate_production(self):
        if self.environment.lower() != 'production':
            return self
        if len(self.jwt_secret_key) < 32 or self.jwt_secret_key == DEVELOPMENT_JWT_KEY:
            raise ValueError('Set a strong production JWT_SECRET_KEY.')
        if self.model_mode != 'onnx' or len(self.model_sha256) != 64 or any(
            c not in '0123456789abcdef' for c in self.model_sha256.lower()
        ):
            raise ValueError('Production requires MODEL_MODE=onnx and a valid MODEL_SHA256.')
        try:
            url = make_url(self.database_url)
        except Exception:
            raise ValueError('Set a valid production DATABASE_URL.') from None
        if url.get_backend_name() == 'sqlite' and self.allow_ephemeral_sqlite:
            return self
        if url.drivername not in ('postgres', 'postgresql', 'postgresql+psycopg'):
            raise ValueError('Production requires PostgreSQL or opted-in ephemeral SQLite.')
        if url.query.get('sslmode') not in ('require', 'verify-ca', 'verify-full'):
            raise ValueError('Production PostgreSQL requires sslmode=require or stronger.')
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        permitted = {'http://localhost:5173', 'https://ocean-sentinel-os.vercel.app'}
        configured = {origin.strip() for origin in self.cors_origins.split(',')}
        return sorted(permitted & configured)


@lru_cache
def get_settings() -> Settings:
    return Settings()
