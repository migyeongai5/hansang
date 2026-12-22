from fastapi import Request
from fastapi.responses import JSONResponse

from src.api.db_api import RecordNotFound


async def record_not_found(_request: Request, _error: RecordNotFound):
    return JSONResponse(status_code=404, content={"detail": "레코드를 찾을 수 없습니다."})
