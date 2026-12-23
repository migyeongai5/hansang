from fastapi import Depends, FastAPI, HTTPException
from src.api.db_api import RecordNotFound
from src.app.errors import record_not_found, require_admin
from src.model.BoradModel import BoardModel, BoardCategory
import src.db.board as board

app = FastAPI()
app.add_exception_handler(RecordNotFound, record_not_found)

#CRUD API SERVER 개발

@app.get("/get/{board_id}")
def board_get(board_id:str):
    result =board.get_board(board_id)
    return result

@app.get("/getall")
def board_getall():
    result =board.list_boards()
    return result

@app.post("/create", dependencies=[Depends(require_admin)])
def board_create(board_model:BoardModel):
    result=board.create_board(board_model.title, board_model.content, board_model.category)
    return result

# 게시글 수정 (PUT)
@app.put("/modify/{board_id}", dependencies=[Depends(require_admin)])
def board_modify(board_id: str, board_model: BoardModel):
    result = board.update_board(board_id, board_model.title, board_model.content, board_model.category)
    return result

# 게시글 삭제 (DELETE)
@app.delete("/delete/{board_id}", dependencies=[Depends(require_admin)])
def board_delete(board_id: str):
    result = board.delete_board(board_id)
    return result


@app.get("/demo-inquiries", summary="List fictional customer inquiries")
def board_demo_inquiries(lang: str = "en"):
    try:
        return board.list_demo_inquiries("ko" if lang == "ko" else "en")
    except RuntimeError:
        raise HTTPException(status_code=503, detail="Sample inquiries unavailable") from None

@app.get("/category/{category}", summary="List notices, reviews, or recipes")
def board_by_category(category: BoardCategory):
    try:
        return board.list_category_posts(category)
    except RuntimeError:
        raise HTTPException(status_code=503, detail="Categorized board unavailable; review the schema migration") from None
