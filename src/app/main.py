from fastapi import FastAPI
from src.api.db_api import RecordNotFound
from src.app.errors import record_not_found
import src.app.aichat_app as aichat
import src.app.board_app as board
import src.app.item_app as item ##요기
from src.app import web
app  =FastAPI(title="Total API Server")

app.include_router(
    aichat.app.router,
    prefix="/aichat",
    tags=["Ai Chat"]
)

app.include_router(
    board.app.router,
    prefix="/board",
    tags=["Board API"]
)
# 2. Item API 라우터 등록 추가 ##요기
app.include_router(
    item.app.router,
    prefix="/item",
    tags=["Item API"]
)


@app.get("/health")
def health():
    return {"status":"OK"}


app.add_exception_handler(RecordNotFound, record_not_found)
app.mount("/web-assets", web.assets, name="web-assets")
app.include_router(web.router)
