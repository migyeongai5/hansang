from fastapi import Depends, FastAPI, HTTPException
from src.api.db_api import RecordNotFound
from src.app.errors import record_not_found, require_admin
from src.model.ItemModel import ItemModel, MealPlanModel, MealPlanRequestPreviewModel
import src.db.item as item

app = FastAPI()
app.add_exception_handler(RecordNotFound, record_not_found)

# CRUD API SERVER 개발

@app.get("/get/{item_id}")
def item_get(item_id: str):
    result = item.get_item(item_id)
    return result

@app.get("/getall")
def item_getall():
    result = item.list_items()
    return result

@app.post("/create", dependencies=[Depends(require_admin)])
def item_create(item_model: ItemModel):
    result = item.create_item(item_model.name, item_model.price, item_model.rate, item_model.spec)
    return result

# 아이템 수정 (PUT)
@app.put("/modify/{item_id}", dependencies=[Depends(require_admin)])
def item_modify(item_id: str, item_model: ItemModel):
    result = item.update_item(item_id, item_model.name, item_model.price, item_model.rate, item_model.spec)
    return result

# 아이템 삭제 (DELETE)
@app.delete("/delete/{item_id}", dependencies=[Depends(require_admin)])
def item_delete(item_id: str):
    result = item.delete_item(item_id)
    return result

# One-person meal kits are design concepts; never treat them as verified product specs.
from datetime import datetime, timedelta, timezone
from collections import Counter
import os
from typing import Literal
from uuid import uuid4

UNIT_PRICE_KRW = 10000
DISCOUNT_MIN_QUANTITY = 7
QUANTITY_DISCOUNT_PERCENT = 0
SLOTS = ("breakfast","lunch","dinner")
SLOT_LABELS = {"ko":{"breakfast":"아침","lunch":"점심","dinner":"저녁"},"en":{"breakfast":"Breakfast","lunch":"Lunch","dinner":"Dinner"}}
DISCOUNTS = {}
TTEOKGUK_IDS = ("tteokguk-beef", "tteokguk-sagol", "tteokguk-oyster")
NEW_YEAR_SALE_PERCENT = 10
NEW_YEAR_SALE_IDS = ("bibimbap-bowl", "chicken-bowl", "salmon-rice")

def product_price(mid):
    percent=NEW_YEAR_SALE_PERCENT if mid in NEW_YEAR_SALE_IDS else 0
    return {"original_price_krw":UNIT_PRICE_KRW,"price_krw":UNIT_PRICE_KRW*(100-percent)//100,"sale_percent":percent}
# Menu concepts, reference imagery only.
PLAN_CATALOG = (
 ("pumpkin-porridge","porridge","단호박죽·삶은 달걀·사과","Pumpkin porridge, egg and apple"),
 ("oats-yogurt",None,"오트밀·플레인 요거트·견과","Oats, plain yogurt and nuts"),
 ("abalone-porridge","porridge","전복죽·데친 채소","Abalone porridge and vegetables"),
 ("egg-rice",None,"잡곡밥·채소 달걀찜·김","Multigrain rice, steamed egg and seaweed"),
 ("sandwich",None,"통밀 달걀 샌드위치·과일","Wholegrain egg sandwich and fruit"),
 ("tofu-porridge","porridge","두부 채소죽·바나나","Tofu vegetable porridge and banana"),
 ("rice-ball",None,"현미 주먹밥·달걀·토마토","Brown rice balls, egg and tomatoes"),
 ("bibimbap-bowl","bibimbap","나물 비빔밥·두부","Vegetable bibimbap and tofu"),
 ("chicken-bowl",None,"닭가슴살 채소덮밥·양배추","Chicken vegetable rice bowl and cabbage"),
 ("tofu-roll","tofu-gimbap","유부채소 김밥·두부 샐러드","Tofu gimbap and salad"),
 ("abalone-rice","abalone-rice","전복 버섯 영양밥·채소","Abalone mushroom rice and vegetables"),
 ("salmon-rice",None,"연어구이·현미밥·브로콜리","Salmon, brown rice and broccoli"),
 ("japchae-tofu","japchae","채소 잡채·두부·잡곡밥","Japchae, tofu and multigrain rice"),
 ("lentil-rice",None,"렌틸콩 채소 카레·현미밥","Lentil vegetable curry and brown rice"),
 ("soft-tofu","sundubu","순두부찌개·현미밥·나물","Soft tofu stew, brown rice and greens"),
 ("mackerel",None,"고등어구이·잡곡밥·무나물","Mackerel, multigrain rice and radish"),
 ("soybean-stew","doenjang","된장찌개·잡곡밥·채소","Soybean stew, multigrain rice and vegetables"),
 ("perilla-mushroom","perilla-soup","버섯 들깨탕·현미밥·두부","Perilla mushroom soup, brown rice and tofu"),
 ("chicken-soup",None,"닭고기 채소국·잡곡밥","Chicken vegetable soup and multigrain rice"),
 ("fishcake-soup","fishcake-soup","어묵 채소탕·잡곡밥","Fish cake vegetable soup and multigrain rice"),
 ("seafood-pancake","pajeon","해물 파전·채소·잡곡밥","Seafood pancake, vegetables and multigrain rice"),
 ("tteokguk-beef","tteokguk-beef","소고기 떡국 밀키트","Beef rice cake soup meal kit"),
 ("tteokguk-sagol","tteokguk-sagol","사골 떡국 밀키트","Beef bone broth rice cake soup meal kit"),
 ("tteokguk-oyster","tteokguk-oyster","매생이 굴 떡국 밀키트","Seaweed and oyster rice cake soup meal kit"),
)
INDEX={x[0]:x for x in PLAN_CATALOG}
BREAKFAST=[x[0] for x in PLAN_CATALOG[:7]]
MAINS=[x[0] for x in PLAN_CATALOG[7:]]
SEQUENCES={"variety":MAINS,"rice":MAINS[3:7]+MAINS[:3]+MAINS[7:],"soup":MAINS[7:]+MAINS[:7]}
DEFAULT_SLOTS={1:["dinner"],2:["lunch","dinner"],3:list(SLOTS)}

def product(mid,lang):
    _,pic,ko,en=INDEX[mid]
    if mid in TTEOKGUK_IDS:
        return {"id":mid,**product_price(mid),"name":ko if lang=="ko" else en,"image":"/web-assets/"+mid+".jpg","image_tile":None,"servings":1,"slots":list(SLOTS),"new_year_tteokguk":True}
    index=list(INDEX).index(mid)
    sheet=("hansang-breakfast-grid.png" if index<7 else "hansang-lunch-grid.png" if index<16 else "hansang-dinner-grid.png")
    tile=index if index<7 else index-7 if index<16 else index-16
    return {"id":mid,**product_price(mid),"name":ko if lang=="ko" else en,"image":"/web-assets/"+sheet,"image_tile":tile,
            "servings":1,"slots":["breakfast"] if mid in BREAKFAST else ["lunch","dinner"]}

def db_catalog_enabled():
    return os.getenv("HANSANG_DB_CATALOG_ENABLED", "").lower() == "true"


def load_plan_catalog(lang):
    if not db_catalog_enabled():
        return [product(x[0], lang) for x in PLAN_CATALOG]
    try:
        rows=item.get_client().table("item").select("id,name,price,spec").contains("spec", {"hansang_meal": True}).order("id").execute().data
    except Exception:
        raise HTTPException(503, "Meal catalog unavailable") from None
    menus=[]
    for row in rows:
        spec=row.get("spec") or {}
        slots=spec.get("slots")
        if spec.get("active") is not True or row.get("price") != UNIT_PRICE_KRW or not isinstance(slots,list) or not slots:
            continue
        if any(x not in SLOTS for x in slots) or not isinstance(row.get("name"),str) or not row["name"].strip():
            continue
        mid=row["id"]
        base=product(mid,lang) if mid in INDEX else {"id":mid,"image":None,"image_tile":None,"servings":1}
        english=spec.get("name_en")
        menus.append({**base,**product_price(mid),"name":english if lang=="en" and isinstance(english,str) and english.strip() else row["name"],"slots":[x for x in SLOTS if x in slots]})
    # Existing menu images use the old sequence; names and availability come from the DB.
    return sorted(menus,key=lambda m:(list(INDEX).index(m["id"]) if m["id"] in INDEX else len(INDEX),m["id"]))


@app.get("/meal-plan/catalog")
def meal_plan_catalog(lang: Literal["ko","en"]="ko"):
    return {"menus":load_plan_catalog(lang),"unit_price_krw":UNIT_PRICE_KRW,"discount_min_quantity":DISCOUNT_MIN_QUANTITY,"quantity_discount_percent":QUANTITY_DISCOUNT_PERCENT,"daily_price_krw":UNIT_PRICE_KRW,"discounts":DISCOUNTS,"new_year_sale_percent":NEW_YEAR_SALE_PERCENT,"new_year_sale_ids":list(NEW_YEAR_SALE_IDS),"available_days":[7],"preview_only":True}

def build_meal_plan(model):
    today=datetime.now(timezone(timedelta(hours=9))).date()
    start=model.start_date or today+timedelta(days=1)
    if start<=today or start>today+timedelta(days=365):raise HTTPException(422,"Choose a future date within one year")
    count=model.meals_per_day
    slots=model.meal_slots if model.meal_slots is not None else DEFAULT_SLOTS[count]
    if len(slots)!=count or slots!=[s for s in SLOTS if s in slots]:raise HTTPException(422,"Choose distinct meal times")
    catalog={m["id"]:m for m in load_plan_catalog(model.lang)}
    pools={slot:[mid for mid,m in catalog.items() if slot in m["slots"]] for slot in slots}
    if any(not pool for pool in pools.values()):
        raise HTTPException(409,"No available menus for the selected meal time")
    for slot,pool in pools.items():
        preferred=BREAKFAST if slot=="breakfast" else SEQUENCES[model.style]
        pools[slot]=[mid for mid in preferred if mid in pool]+[mid for mid in pool if mid not in preferred]
    ids=model.menu_ids
    if ids is None:
        ids=[pools[slot][(day+(7 if slot=="dinner" else 0))%len(pools[slot])] for day in range(model.days) for slot in slots]
    if len(ids)!=model.days*count or any(mid not in catalog or slots[i%count] not in catalog[mid]["slots"] for i,mid in enumerate(ids)):raise HTTPException(422,"Select a valid available menu for each meal")
    meals=[{"day":i//count+1,"slot":slots[i%count],"slot_label":SLOT_LABELS[model.lang][slots[i%count]],"date":(start+timedelta(days=i//count)).isoformat(),**catalog[mid]} for i,mid in enumerate(ids)]
    indices=model.selected_indices if model.selected_indices is not None else list(range(len(meals)))
    if not indices or len(set(indices))!=len(indices) or any(i<0 or i>=len(meals) for i in indices):
        raise HTTPException(422,"Choose valid, distinct meals")
    indices=sorted(indices); selected=[meals[i] for i in indices]
    batches=[]
    for offset in range(0,model.days,7):
        end=min(offset+7,model.days);group=[m for m in selected if offset<m["day"]<=end]
        if not group:continue
        qty=Counter(x["id"] for x in group)
        batches.append({"batch":len(batches)+1,"delivery_date":group[0]["date"],"day_from":offset+1,"day_to":end,"kits":len(group),"packing_list":[{**catalog[mid],"quantity":n} for mid,n in qty.items()]})
    subtotal=len(selected)*UNIT_PRICE_KRW
    saving=sum(UNIT_PRICE_KRW-m["price_krw"] for m in selected)
    discount=round(saving*100/subtotal,2)
    sale_count=sum(m["sale_percent"]>0 for m in selected)
    return {"version":4,"days":model.days,"meals_per_day":count,"meal_slots":slots,"meal_count":len(selected),"style":model.style,"start_date":start.isoformat(),
            "unit_price_krw":UNIT_PRICE_KRW,"discount_min_quantity":DISCOUNT_MIN_QUANTITY,"quantity_discount_percent":QUANTITY_DISCOUNT_PERCENT,"daily_price_krw":UNIT_PRICE_KRW,"subtotal_price_krw":subtotal,"discount_percent":discount,"discount_krw":saving,"sale_count":sale_count,"new_year_sale_percent":NEW_YEAR_SALE_PERCENT,"total_price_krw":subtotal-saving,
            "currency":"KRW","shipping_fee_krw":0,"preview_only":True,"menu_ids":ids,"selected_indices":indices,"meals":selected,"delivery_batches":batches}

@app.post("/meal-plan/preview")
def meal_plan_preview(model: MealPlanModel):
    """Generate a 1/2/3-meal daily plan, fixed per-kit price and packing preview."""
    return build_meal_plan(model)

@app.post("/meal-plan/request-preview")
def meal_plan_request_preview(model: MealPlanRequestPreviewModel):
    """Return a test-only packing/request preview. Never write an order, collect payment or schedule shipping."""
    if not model.confirmed:
        raise HTTPException(400, "Please confirm the preview first.")
    if model.menu_ids is None:
        raise HTTPException(422, "Confirm the selected menus first.")
    return {**build_meal_plan(model), "reference": "DEMO-" + uuid4().hex[:12].upper(),
            "recorded": False, "delivery_confirmed": False}

from src.model.AiChatModel import SupportQuestionModel
@app.post("/meal-plan/support")
def plan_support(model:SupportQuestionModel):
    if model.lang=="ko":
        answer="일반 밀키트 1개 10,000원, 새해한상 특가 3종은 10% 할인된 9,000원이며 무료배송입니다. 30일 플랜은 준비 중입니다. 나만의 밀키트에서 메뉴를 교체할 수 있습니다. 영양·알레르기·원재료 확인은 별도 필요합니다. 현재 실습용입니다."
    else:
        answer="Regular meal kits are KRW 10,000; three New Year specials are KRW 9,000 (10% off). Delivery is free. Monthly plans are not available yet. Customize menus in your meal kit. Nutrition, allergens and actual delivery require confirmation. Demo only."
    return {"answer":answer,"offer_wholesale":False,"saved":False}
