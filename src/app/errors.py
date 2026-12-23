from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse

from src.api.db_api import RecordNotFound


async def record_not_found(_request: Request, _error: RecordNotFound):
    return JSONResponse(status_code=404, content={"detail": "레코드를 찾을 수 없습니다."})


def require_admin(request: Request):
    """Authorize privileged changes using a server-side member session."""
    # Imported at request time to avoid a circular import with web/item_app.
    from src.app import web

    if not web.valid_origin(request):
        raise HTTPException(status_code=403, detail="Cross-origin write not allowed")
    member = web.current_member(request)
    if member is None:
        raise HTTPException(status_code=401, detail="Login required")
    if member["role"] != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required")
    return member
