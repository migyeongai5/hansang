#ItemModel.py

from pydantic import BaseModel, Field


class ItemModel(BaseModel):
    name: str = Field(min_length=1)
    price: int = Field(ge=0)       # 0원 이상 정수
    rate: float = Field(ge=0.0, le=999.99)    # 0.0 이상 소수점 숫자
    spec: dict | None = None
# One-person meal-plan preview; no personal or payment information.
from datetime import date
from typing import Literal
from pydantic import StrictBool, StrictInt

class MealPlanModel(BaseModel):
    days: Literal[7]
    meals_per_day: Literal[1, 2, 3] = 3
    meal_slots: list[Literal["breakfast", "lunch", "dinner"]] | None = Field(default=None, max_length=3)
    style: Literal["variety", "rice", "soup"] = "variety"
    start_date: date | None = None
    menu_ids: list[str] | None = Field(default=None, max_length=21)
    selected_indices: list[StrictInt] | None = Field(default=None, min_length=1, max_length=21)
    lang: Literal["ko", "en"] = "ko"

class MealPlanRequestPreviewModel(MealPlanModel):
    confirmed: StrictBool
