from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, Path, Query, Request, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.auth.dependencies import get_current_user
from app.database import get_db
from app.middleware.rate_limits import PREDICTION_LIMIT, limiter, prediction_identity
from app.models.prediction import Prediction
from app.models.reef import Reef
from app.models.user import User
from app.reports.report_generator import generate_prediction_report
from app.schemas.prediction import HistoryEntry, PredictionError, PredictionRead, SiteRead
from app.services.image_preprocessing import IMAGE_FORMATS, MAX_IMAGE_BYTES
from app.services.inference_service import ModelUnavailableError
from app.services.prediction_service import prediction_entry, save_prediction


def error(status: int, detail: str, hint: str) -> JSONResponse:
    return JSONResponse(PredictionError(detail=detail, hint=hint).model_dump(), status_code=status)


class PredictionRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def handle(request: Request) -> Response:
            try:
                return await handler(request)
            except RequestValidationError:
                return error(422, 'Invalid request fields.', 'Check the required fields and parameter formats in the API documentation.')
            except StarletteHTTPException as exc:
                if exc.status_code != 400:
                    raise
                return error(400, 'Unable to parse request.', 'Send a valid multipart form with file and site_id fields.')
            except SQLAlchemyError:
                return error(500, 'Prediction database operation failed.', 'Verify that the database is available and retry.')

        return handle


router = APIRouter(tags=['Coral scans'], route_class=PredictionRoute, responses={422: {'model': PredictionError}})
DatabaseSession = Annotated[Session, Depends(get_db)]
AuthenticatedUser = Annotated[User, Depends(get_current_user)]

PREDICTION_EXAMPLE = {
    'prediction_id': 124,
    'class': 'bleached',
    'confidence': 0.91,
    'low_confidence': False,
    'probabilities': {'healthy': 0.09, 'bleached': 0.91},
    'telemetry': {'dhw': 6.2, 'sst_anomaly': 1.4, 'source': 'simulated'},
    'risk': 'High',
    'explanation': ['CNN bleached probability 0.91 is at least 0.70', 'DHW 6.2 is at least 4'],
    'recommended_actions': ['Schedule inspection within 7 days', 'Increase monitoring to daily'],
    'model_version': 'resnet50-v1',
    'latency_ms': 412,
}


def prediction_user(request: Request, user: AuthenticatedUser) -> User:
    request.state.prediction_user_id = user.id
    return user


def visible_predictions(user: User):
    query = select(Prediction)
    return query if user.role == 'Admin' else query.where(Prediction.user_id == user.id)


@router.post('/predict', response_model=PredictionRead,
             summary='Analyze and save a coral scan',
             description='Bearer JWT required. Send multipart fields file (JPEG or PNG, up to 5 MiB) and site_id (from /api/v1/sites). Confidence is the highest probability on a 0–1 scale. Risk uses the image result and stored simulated telemetry when available. Missing telemetry is null. The model version distinguishes trained ONNX from stub output. Limit: 20 requests per minute per authenticated user.',
             responses={200: {'content': {'application/json': {'examples': {
                            'illustrative': {'summary': 'Illustrative response', 'value': PREDICTION_EXAMPLE},
                        }}}},
                        401: {'description': 'Authentication required'},
                        **{code: {'model': PredictionError} for code in (400, 404, 413, 415, 429, 503)}})
@limiter.limit(PREDICTION_LIMIT, key_func=prediction_identity)
def predict(request: Request, db: DatabaseSession, user: Annotated[User, Depends(prediction_user)],
            file: Annotated[UploadFile, File(description='JPEG or PNG, at most 5 MiB')],
            site_id: Annotated[int, Form(gt=0, description='Existing reef ID from the sites endpoint')]):
    inference = request.app.state.inference
    if inference.mode == 'onnx' and inference.session is None:
        return error(503, 'ONNX model unavailable.', inference.hint)
    if file.content_type not in IMAGE_FORMATS:
        return error(415, 'Unsupported image content type.', 'Upload a JPEG or PNG image.')
    if file.size is not None and file.size > MAX_IMAGE_BYTES:
        return error(413, 'Image exceeds 5 MiB.', 'Resize or compress the image and retry.')
    content = file.file.read(MAX_IMAGE_BYTES + 1)
    if len(content) > MAX_IMAGE_BYTES:
        return error(413, 'Image exceeds 5 MiB.', 'Resize or compress the image and retry.')
    if db.get(Reef, site_id) is None:
        return error(404, 'Site not found.', 'Choose an existing site from GET /api/v1/sites.')
    try:
        entry = save_prediction(db, user.id, site_id, content, file.content_type, inference)
    except ValueError:
        return error(400, 'Invalid or undecodable image.', 'Export a valid JPEG or PNG that matches its declared format.')
    except ModelUnavailableError as exc:
        return error(503, 'ONNX model unavailable.', str(exc))
    return entry


@router.get('/history', response_model=list[HistoryEntry],
            summary='List saved coral scans',
            description='Bearer JWT required. Ordinary users see their own scans. Admins see all scans. The flat list is newest first by UTC timestamp and prediction ID. Filter by site_id and inclusive UTC dates (from and to). Limit defaults to 20 (1–100), and offset defaults to zero.',
            responses={401: {'description': 'Authentication required'}})
def history(db: DatabaseSession, user: AuthenticatedUser,
            site_id: Annotated[int | None, Query(gt=0)] = None,
            date_from: Annotated[date | None, Query(alias='from', examples=['2026-01-01'])] = None,
            date_to: Annotated[date | None, Query(alias='to', examples=['2026-01-31'])] = None,
            limit: Annotated[int, Query(ge=1, le=100)] = 20,
            offset: Annotated[int, Query(ge=0, le=2_147_483_647)] = 0):
    if date_from is not None and date_to is not None and date_from > date_to:
        return error(422, 'Invalid date range.', 'Set from to a date on or before to.')
    query = visible_predictions(user)
    if site_id is not None:
        query = query.where(Prediction.site_id == site_id)
    timestamp = Prediction.created_at
    if db.get_bind().dialect.name == 'postgresql':
        timestamp = func.timezone('UTC', timestamp)
    if date_from is not None:
        query = query.where(func.date(timestamp) >= date_from)
    if date_to is not None:
        query = query.where(func.date(timestamp) <= date_to)
    query = query.order_by(Prediction.created_at.desc(), Prediction.id.desc()).offset(offset).limit(limit)
    return [prediction_entry(record) for record in db.scalars(query)]


@router.get('/report/{prediction_id}', response_class=Response,
            summary='Download a coral scan PDF',
            description='Bearer JWT required. Downloads an application/pdf attachment for the owner or an Admin. An unavailable or inaccessible record returns 404.',
            responses={200: {'content': {'application/pdf': {'schema': {'type': 'string', 'format': 'binary'}}}},
                       401: {'description': 'Authentication required'}, 404: {'model': PredictionError}})
def report(prediction_id: Annotated[int, Path(gt=0, examples=[124])], db: DatabaseSession, user: AuthenticatedUser):
    record = db.scalar(visible_predictions(user).where(Prediction.id == prediction_id))
    if record is None:
        return error(404, 'Prediction not found.', 'Use a prediction identifier from your history.')
    site = db.get(Reef, record.site_id)
    site_name = f'{site.reef_name} (#{record.site_id})' if site else f'#{record.site_id}'
    pdf = generate_prediction_report(prediction_entry(record), site_name)
    return Response(pdf, media_type='application/pdf', headers={
        'Content-Disposition': f'attachment; filename="ocean-sentinel-prediction-{prediction_id}.pdf"',
    })


@router.get('/sites', response_model=list[SiteRead], summary='List existing reef sites',
            description='Bearer JWT required. Returns reef identifiers and display names for scan uploads.',
            responses={200: {'content': {'application/json': {'examples': {
                'empty': {'summary': 'Illustrative response when no reefs are available', 'value': []},
            }}}}, 401: {'description': 'Authentication required'}})
def sites(db: DatabaseSession, _: AuthenticatedUser):
    return db.scalars(select(Reef).order_by(Reef.reef_name, Reef.id)).all()
