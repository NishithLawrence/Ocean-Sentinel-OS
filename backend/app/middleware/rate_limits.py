from fastapi import Request
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

LOGIN_LIMIT = '10/minute'
PREDICTION_LIMIT = '20/minute'
limiter = Limiter(key_func=get_remote_address, storage_uri='memory://')


def prediction_identity(request: Request) -> str:
    return f'user:{request.state.prediction_user_id}'


def rate_limit_exceeded(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    return JSONResponse(
        {'detail': 'Too many requests.', 'hint': 'Wait up to one minute before trying again.'},
        status_code=429,
    )
