#AiChatModel.py

from pydantic import BaseModel, Field

class AiChatModel(BaseModel):
    user_id:str =Field(min_length =1)
    question:str =Field(min_length =1)
from typing import Literal

class SpecQuestionModel(BaseModel):
    product_id: str = Field(min_length=1, max_length=128)
    question: str = Field(min_length=1, max_length=500)
    lang: Literal["ko", "en"] = "en"

class SupportQuestionModel(BaseModel):
    product_id: str = Field(min_length=1, max_length=128)
    question: str = Field(min_length=1, max_length=500)
    lang: Literal["ko", "en"] = "en"

class HomeQuestionModel(BaseModel):
    question: str = Field(min_length=1, max_length=300)
    lang: Literal["ko", "en"] = "ko"
