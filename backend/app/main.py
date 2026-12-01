"""FastAPI application entry point and API router registration."""
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded

from app import models  # Ensures all SQLAlchemy metadata is registered before initialization.
from app.config import get_settings
from app.database import initialize_database
from app.middleware.rate_limits import limiter, rate_limit_exceeded
from app.routers import admin_router, alert_router, analytics_router, auth_router, mission_router, prediction_router, reef_router, report_router, team_router, user_router
from app.schemas.prediction import ModelHealth
from app.services.inference_service import InferenceService

settings = get_settings()


@asynccontextmanager
async def lifespan(application: FastAPI):
    initialize_database()
    application.state.inference = InferenceService(settings.model_mode)
    yield


app = FastAPI(title=settings.app_name, version='1.0.0', lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True,
                   allow_methods=['GET', 'POST', 'PUT', 'DELETE'], allow_headers=['Authorization', 'Content-Type'])

for router in (auth_router.router, user_router.router, reef_router.router, alert_router.router, mission_router.router, team_router.router, analytics_router.router, report_router.router, admin_router.router, prediction_router.router):
    app.include_router(router, prefix='/api/v1')


@app.get('/health', tags=['System'], response_model=ModelHealth, summary='Check backend and inference health',
         description='Public readiness details. A stub is a deterministic stand-in. ONNX failures report degraded status with no loaded model.')
def health_check(request: Request) -> ModelHealth:
    inference = request.app.state.inference
    return ModelHealth(
        status='degraded' if inference.mode == 'onnx' and inference.session is None else 'ok',
        model_loaded=inference.session is not None, model_version=inference.model_version, mode=inference.mode,
    )
