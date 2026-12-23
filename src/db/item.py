from src.api.db_api import *
from datetime import datetime, timezone, timedelta

# 현재 한국 시간(KST)을 Supabase가 알아듣는 표준 형식으로 만드는 함수
def get_now_kst():
    kst = timezone(timedelta(hours=9))
    return datetime.now(kst).strftime("%Y-%m-%d %H:%M:%S")

def get_item(item_id):
    """ """
    try:
        rows = get_client().table("item").select("*").eq("id", item_id).execute().data
    except:
        raise Exception("조회시 오류")
    return first_record(rows)

def create_item(name, price, rate, spec=None):
    ""
    now = get_now_kst()
    record = {
        "id": get_date_key(),
        "name": name,
        "price": price,
        "rate": rate,
        "created_at": now,
        "updated_at": now
    }
    if spec is not None:
        record["spec"] = spec
    try:
        result = get_client().table("item").insert(record).execute().data
    except:
        raise Exception("입력시 문제 발생")
    return result[0]

def list_items():
    ""
    try:
        rows = get_client().table("item").select("*").execute().data
    except:
        raise Exception("조회시 오류")
    return rows

def update_item(item_id, name, price, rate, spec=None):
    ""
    record = {
        "name": name,
        "price": price,
        "rate": rate,
        "updated_at": get_now_kst()  # <-- 수정 시 현재 한국 시간 자동 입력!
    }
    if spec is not None:
        record["spec"] = spec
    try:
        rows = get_client().table("item").update(record).eq("id", item_id).execute().data
    except:
        raise Exception("수정시 오류")
    return first_record(rows)

def delete_item(item_id):
    ""
    try:
        item = get_client().table("item").delete().eq("id", item_id).execute().data
    except:
        raise Exception("삭제시 오류")
    return first_record(item)


def get_product_spec(product_id):
    """Return one public-facing product spec only; never read other item fields."""
    try:
        table = get_client().table("item")
        rows = table.select("id,name,spec").eq("id", product_id).limit(2).execute().data
        if not rows:
            rows = table.select("id,name,spec").contains("spec", {"sku": product_id}).limit(2).execute().data
    except Exception:
        raise RuntimeError("Product spec is unavailable; check schema and database") from None
    if len(rows) != 1:
        return None
    return rows[0]
