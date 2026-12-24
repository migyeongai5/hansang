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

from pydantic import UUID4, StrictBool

class SupportQuestionModel(BaseModel):
    product_id: str = Field(min_length=1, max_length=128)
    question: str = Field(min_length=1, max_length=500)
    audience: Literal["buyer", "consumer"] = "consumer"
    lang: Literal["ko", "en"] = "en"

class WholesaleInquiryModel(BaseModel):
    request_id: UUID4
    product_id: str = Field(min_length=1, max_length=128)
    requested_boxes: int = Field(strict=True, ge=1, le=1000000)
    destination_country: str = Field(min_length=2, max_length=100)
    company_name: str = Field(min_length=1, max_length=150)
    business_email: str = Field(min_length=3, max_length=254)
    confirmed: StrictBool


class HomeQuestionModel(BaseModel):
    question: str = Field(min_length=1, max_length=300)
    lang: Literal["ko", "en"] = "ko"
