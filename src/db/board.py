from src.api.db_api import *


def get_board(board_id):
    """  """
    try:#시도해 봅시다.
        rows = get_client().table("board").select("*").eq("id", board_id).execute().data
    except:
        raise Exception("조회시 오류") # 폭탄을 화면으로 던지겠다. (app)
    return first_record(rows)

def create_board(title, content, category=None):
    ""
    record = {                 #딕셔너리
        "id": get_date_key(),  #모든 데이터에는 키값이 존재한다.
        "title": title,
        "content": content
    }
    if category is not None:
        record["category"] = category
    # [{}]
    try:
        result = get_client().table("board").insert(record).execute().data
    except:
        raise Exception(" 입력시 문제 발생")
    return result[0]


def list_boards():
    ""
    # [{}]
    try:
        rows = get_client().table("board").select("*").execute().data
    except:
        raise Exception("조회시 오류")
    return rows

def update_board(board_id, title, content, category=None):
    ""
    record = {
    
        "title": title,
        "content": content
    }
    if category is not None:
        record["category"] = category
    try:
        rows = get_client().table("board").update(record).eq("id",board_id).execute().data
    except:
        raise Exception("수정시 오류")
    return first_record(rows)


def delete_board(board_id):
    ""
    try:
        board = get_client().table("board").delete().eq("id", board_id).execute().data
    except:
        raise Exception("삭제시 오류")
    return first_record(board)





# Only fixed, fictional records are allowed through this public demo view.
DEMO_INQUIRIES = {'hansang-mock-01': ['떡볶이 맵기 조절',
                     '매운맛을 줄이려면 소스 양을 조절해도 되나요?',
                     'Tteokbokki spice level',
                     'Can I use less sauce to make the meal kit less spicy?',
                     '상품',
                     'Product'],
 'hansang-mock-02': ['냉동 김밥 조리법',
                     '전자레인지 조리 방법을 안내해 주세요.',
                     'Frozen gimbap preparation',
                     'How should I heat the frozen gimbap in a microwave?',
                     '조리·보관',
                     'Preparation'],
 'hansang-mock-03': ['비빔밥 알레르기',
                     '원재료와 알레르기 표시를 어디서 확인하나요?',
                     'Bibimbap ingredient and allergen details',
                     'Where can I find the ingredient list and allergen information?',
                     '상품',
                     'Product'],
 'hansang-mock-04': ['순두부찌개 소비기한',
                     '개봉 전 보관 방법과 소비기한은 어떻게 확인하나요?',
                     'Sundubu storage and expiry',
                     'Where can I check the storage instructions and use-by date before opening?',
                     '조리·보관',
                     'Preparation'],
 'hansang-mock-05': ['1인분 밀키트 추천',
                     '혼자 먹기 좋은 1인분 상품을 추천해 주세요.',
                     'Single-serving meal kits',
                     'Which meal kits would you recommend for one person?',
                     '상품',
                     'Product'],
 'hansang-mock-06': ['해외 배송',
                     '미국에서도 주문할 수 있나요? 배송 가능 지역을 알려주세요.',
                     'International delivery',
                     'Can I order from the United States? Which regions can you deliver to?',
                     '배송',
                     'Shipping'],
 'hansang-mock-07': ['냉동 배송 및 보관',
                     '배송된 냉동 밀키트의 보관 방법이 궁금합니다.',
                     'Frozen delivery and storage',
                     'How should I store the frozen meal kits after delivery?',
                     '배송',
                     'Shipping'],
 'hansang-mock-08': ['주문 수량 변경',
                     '주문 완료 후 상품 수량 변경이 가능한가요?',
                     'Changing the quantity of an order',
                     'Can I change the quantity after placing an order?',
                     '주문·결제',
                     'Orders'],
 'hansang-mock-09': ['결제 및 취소',
                     '이용 가능한 결제 수단과 주문 취소 방법을 알려주세요.',
                     'Payment and cancellation',
                     'Which payment methods are available, and how can I cancel an order?',
                     '주문·결제',
                     'Orders'],
 'hansang-mock-10': ['단체 주문',
                     '여러 세트를 주문할 때 견적을 요청할 수 있나요?',
                     'Bulk orders',
                     'Can I request a quote for several meal kits?',
                     '주문·결제',
                     'Orders']}
def list_demo_inquiries(lang="en"):
    try:
        rows = get_client().table("board").select("id,title,content").in_("id", list(DEMO_INQUIRIES)).execute().data
    except Exception:
        raise RuntimeError("Sample inquiries unavailable") from None
    by_id = {record["id"]: record for record in rows}
    result = []
    for number, (record_id, sample) in enumerate(DEMO_INQUIRIES.items(), 1):
        row = by_id.get(record_id)
        ko_title, ko_content, en_title, en_content, ko_category, en_category = sample
        if not row or row.get("title") != "[테스트] " + ko_title or row.get("content") != ko_content:
            continue
        korean = lang == "ko"
        result.append({"id": record_id, "number": number,
                       "title": ko_title if korean else en_title,
                       "content": ko_content if korean else en_content,
                       "category": ko_category if korean else en_category})
    return result

def list_category_posts(category):
    """Read only explicitly categorized records; legacy/demo inquiries are excluded."""
    if category not in ("NOTICE", "REVIEW", "RECIPE"):
        raise ValueError("Invalid board category")
    try:
        rows = (get_client().table("board")
                .select("id,title,content,category,created_at")
                .eq("category", category)
                .order("created_at", desc=True).limit(100).execute().data)
    except Exception:
        raise RuntimeError("Categorized board unavailable; check schema and database") from None
    return [row for row in rows if row.get("category") == category]
