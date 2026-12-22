#BoradModel.py

from pydantic import BaseModel, Field


from typing import Literal

BoardCategory = Literal["NOTICE", "REVIEW", "RECIPE"]

class BoardModel(BaseModel):
    title:str =Field(min_length =1)
    content:str =Field(min_length =1)
    category: BoardCategory | None = None
