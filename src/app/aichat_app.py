from fastapi import FastAPI, HTTPException
from src.api.llm_api import ask_llm
from src.model.AiChatModel import AiChatModel, SpecQuestionModel, SupportQuestionModel, WholesaleInquiryModel
import os
import re
import src.db.item as item
import src.db.aichat as aichat

app = FastAPI()


@app.post("/")
def chat(chat_model: AiChatModel):
    """  사용자는 사용자 ID와 질문을 입력 한다.  """

    history = aichat.list_chat(chat_model.user_id, 15)

    prompt = f""" 
        너는 한국말을 잘하는 도우미야
        다음 질문에 대해 친절하게 답변해줘:
        {chat_model.question}
        지금 까지 대화 내용은 다음과 같아: {history}
    """

    answer = ask_llm(prompt, "gemini")
    aichat.create_chat(
                        chat_model.user_id, 
                        chat_model.question,
                        answer["answer"],
                        answer["model"]
                       )
    return answer["answer"]

# ==========================================
# 관리자 기능 (tags=["관리자"])
# ==========================================

    





  

# Spec-based product assistance. Never infer safety or legal information from a product name.
_SPEC_TOPICS = {
    "allergens": ("allerg", "ingredient", "peanut", "nut", "milk", "egg", "gluten", "shellfish", "soy", "wheat", "seafood", "알레르", "성분", "원재료", "견과", "땅콩", "우유", "계란", "밀", "갑각", "대두"),
    "microwave": ("microwave", "cook", "heating", "heat", "prepare", "전자레인지", "조리", "가열", "데우", "시간"),
    "frozen_storage": ("frozen", "freez", "storage", "store", "refriger", "shelf life", "expiry", "냉동", "냉장", "보관", "소비기한"),
    "customs": ("customs", "import", "export", "border", "country", "shipping", "duty", "tariff", "통관", "수출", "수입", "세관", "관세", "해외", "배송"),
}
_SPEC_LABELS = {
    "ko": {"allergens": "원재료·알레르기 표시", "microwave": "전자레인지·조리 지침", "frozen_storage": "냉동 보관 안내", "customs": "통관 참고 정보"},
    "en": {"allergens": "Ingredients and allergens", "microwave": "Microwave and cooking instructions", "frozen_storage": "Frozen storage", "customs": "Customs information"},
}
_SPEC_MESSAGES = {
    "ko": {
        "missing": "이 상품의 확인된 사양 정보가 아직 등록되지 않았습니다. 상품 포장 표시나 판매자에게 확인해 주세요.",
        "no_topic": "원재료·알레르기, 전자레인지 조리, 냉동 보관 또는 통관에 대해 질문해 주세요.",
        "field_missing": "이 언어로 확인된 정보가 없습니다. 상품 표시 또는 판매자에게 확인해 주세요.",
        "allergens": "등록 정보만 안내합니다. 알레르기 안전을 보장하지 않으며, 섭취 전 실제 제품 표시와 교차접촉 정보를 확인해 주세요.",
        "microwave": "제품의 실제 포장 조리 지침을 우선 확인하세요.",
        "frozen_storage": "제품의 실제 포장 보관 지침을 우선 확인하세요.",
        "customs": "통관 조건은 목적지와 상품에 따라 달라지고 변경될 수 있습니다. 해당 국가의 공식 통관·검역 기관에 확인해 주세요. 통관 가능 여부를 보장하지 않습니다.",
    },
    "en": {
        "missing": "No verified specification has been registered for this product. Please check the actual package or ask the seller.",
        "no_topic": "Please ask about ingredients and allergens, microwave cooking, frozen storage, or customs.",
        "field_missing": "No verified information is available in this language. Please check the package or ask the seller.",
        "allergens": "This reports recorded information only. It does not guarantee allergy safety; check the actual product label and cross-contact information before eating.",
        "microwave": "Follow the cooking instructions on the actual product packaging.",
        "frozen_storage": "Follow the storage instructions on the actual product packaging.",
        "customs": "Customs rules depend on destination and product and can change. Check the destination's official customs and quarantine authorities. Import eligibility is not guaranteed.",
    },
}


def _spec_answer(record, question, lang):
    messages = _SPEC_MESSAGES[lang]
    spec = record.get("spec") if isinstance(record, dict) else None
    if (not isinstance(spec, dict) or spec.get("verified") is not True
            or not isinstance(spec.get("source"), str) or not spec["source"].strip()):
        return {"status": "unverified", "answer": messages["missing"], "source": None, "topics": []}
    lower = question.casefold()
    topics = [topic for topic, words in _SPEC_TOPICS.items() if any(word in lower for word in words)]
    if not topics:
        return {"status": "clarify", "answer": messages["no_topic"], "source": None, "topics": []}
    parts, provided = [], []
    for topic in topics:
        localized = spec.get(topic)
        value = localized.get(lang) if isinstance(localized, dict) else None
        if isinstance(value, str) and value.strip() and len(value) <= 4000:
            provided.append(topic)
            text = value.strip()
        else:
            text = messages["field_missing"]
        parts.append(f'{_SPEC_LABELS[lang][topic]}: {text}\n{messages[topic]}')
    return {
        "status": "verified" if len(provided) == len(topics) else ("partial" if provided else "unverified"),
        "answer": "\n\n".join(parts), "source": spec["source"] if provided else None, "topics": topics,
    }


@app.post("/spec", summary="Answer from verified product specifications")
def spec_assistant(payload: SpecQuestionModel):
    product_id = payload.product_id.strip()
    question = payload.question.strip()
    if not product_id or not question:
        raise HTTPException(status_code=422, detail="Product and question are required")
    try:
        record = item.get_product_spec(product_id)
    except RuntimeError:
        raise HTTPException(status_code=503, detail="Product specs unavailable; review the schema migration") from None
    return _spec_answer(record, question, payload.lang)

# Do not infer product specs from a catalog name. Existing catalog SKU allowlist.
_HANSANG_SKUS = frozenset((
    "tteokbokki", "gimbap", "japchae", "pajeon", "kimchi-rice", "tofu-gimbap",
    "bibimbap", "abalone-rice", "sundubu", "doenjang", "perilla-soup", "fishcake-soup",
))
_SUPPORT_COPY = {
    "ko": {
        "heading": "한상 상품 기본 안내",
        "storage": "보관 온도", "meat": "육류 제외 여부", "base": "원재료·육수 유형",
        "box": "박스 입수량", "moq": "최소 주문 수량(MOQ)",
        "unknown": "확인 필요 (검증된 상품정보 미등록)",
        "target": "한상 냉동 수출 운영 기준 -18℃ (상품별 실제 표시 미확인)",
        "meat_yes": "육류 제외로 등록됨", "meat_no": "육류 제외 상품이 아님",
        "VEGETABLE_STOCK": "채수", "SEAFOOD": "해물", "PLANT_BASED": "식물성",
        "units": "개/박스", "boxes": "박스",
        "notice": "육류 제외는 해물·알레르기·비건 적합성을 보장하지 않습니다. 조리와 보관은 실제 제품 표시를 확인하세요.",
        "buyer": "도매 거래를 원하시면 별도 도매 문의 양식을 제출해 주세요. 견적·결제·배송은 아직 확정되는 것이 아닙니다.",
        "consumer": "상품에 대해 보관·조리·알레르기 또는 도매 조건을 더 질문할 수 있어요.",
        "db_error": "현재 등록된 상품정보를 조회할 수 없어 제품별 수치를 확인하지 못했습니다.",
        "source_label": "상품정보 출처",
    },
    "en": {
        "heading": "Hansang product information",
        "storage": "Storage temperature", "meat": "Meat exclusion", "base": "Broth or ingredient base",
        "box": "Units per carton", "moq": "Minimum order quantity (MOQ)",
        "unknown": "Needs confirmation (no verified product specification)",
        "target": "Hansang's stated frozen-export target: -18°C (individual product label not verified)",
        "meat_yes": "Recorded as excluding terrestrial meat", "meat_no": "Not recorded as a meat-excluded product",
        "VEGETABLE_STOCK": "Vegetable stock", "SEAFOOD": "Seafood", "PLANT_BASED": "Plant based",
        "units": "units/carton", "boxes": "cartons",
        "notice": "Meat exclusion does not establish seafood, allergy or vegan suitability. Check the actual product instructions before cooking or storing it.",
        "buyer": "For a wholesale quotation, submit the separate buyer inquiry form. This is not a confirmed order, payment or shipping agreement.",
        "consumer": "You can ask about cooking, allergens, storage or wholesale conditions for this product.",
        "db_error": "Recorded specifications are currently unavailable, so individual product values could not be confirmed.",
        "source_label": "Product information source",
    },
}
_WHOLESALE_WORDS = ("wholesale", "b2b", "buyer", "quote", "quotation", "bulk", "carton", "moq", "import", "export", "도매", "수출", "견적", "거래", "바이어", "최소주문", "박스")


def _support_answer(record, question, lang, audience, unavailable=False):
    c = _SUPPORT_COPY[lang]
    spec = record.get("spec") if isinstance(record, dict) else None
    verified = (isinstance(spec, dict) and spec.get("verified") is True
                and isinstance(spec.get("source"), str) and bool(spec["source"].strip()))
    values = spec if verified else {}
    temperature = values.get("storage_temperature_c")
    storage = f"{temperature:g}°C" if type(temperature) in (int, float) and -100 <= temperature <= 30 else c["target"]
    meat = values.get("meat_excluded")
    meat_text = c["meat_yes"] if meat is True else c["meat_no"] if meat is False else c["unknown"]
    base = values.get("base_type")
    base_text = c.get(base, c["unknown"]) if isinstance(base, str) and base in ("VEGETABLE_STOCK", "SEAFOOD", "PLANT_BASED") else c["unknown"]
    pack = values.get("box_units")
    moq = values.get("moq_boxes")
    pack_text = f'{pack} {c["units"]}' if type(pack) is int and 0 < pack <= 1000000 else c["unknown"]
    moq_text = f'{moq} {c["boxes"]}' if type(moq) is int and 0 < moq <= 1000000 else c["unknown"]
    facts = {
        "storage_temperature": storage, "meat_exclusion": meat_text, "ingredient_base": base_text,
        "box_units": pack_text, "moq": moq_text,
    }
    lines = [c["heading"], f'{c["storage"]}: {storage}', f'{c["meat"]}: {meat_text}',
             f'{c["base"]}: {base_text}', f'{c["box"]}: {pack_text}', f'{c["moq"]}: {moq_text}', c["notice"]]
    lower = question.casefold()
    if any(word in lower for words in _SPEC_TOPICS.values() for word in words):
        detail = _spec_answer(record, question, lang)
        lines.append(detail["answer"])
    if unavailable:
        lines.append(c["db_error"])
    buyer = audience == "buyer" or any(word in lower for word in _WHOLESALE_WORDS)
    lines.append(c["buyer"] if buyer else c["consumer"])
    return {"answer": "\n\n".join(lines), "facts": facts, "source": values.get("source"),
            "offer_wholesale": buyer, "verified": bool(verified), "saved": False,
            "spec_status": "unavailable" if unavailable else "available" if verified else "unverified"}


@app.post("/support", summary="Bilingual first-line buyer and consumer support")
def support_chat(payload: SupportQuestionModel):
    product_id, question = payload.product_id.strip(), payload.question.strip()
    if product_id not in _HANSANG_SKUS or not question:
        raise HTTPException(status_code=422, detail="Select a Hansang product and enter a question")
    try:
        record = item.get_product_spec(product_id)
        unavailable = False
    except RuntimeError:
        record, unavailable = None, True
    return _support_answer(record, question, payload.lang, payload.audience, unavailable)


@app.post("/wholesale", summary="Submit a confirmed wholesale quotation inquiry")
def submit_wholesale(payload: WholesaleInquiryModel):
    if not payload.confirmed:
        raise HTTPException(status_code=422, detail="Explicit wholesale submission consent is required")
    if os.getenv("WHOLESALE_REQUESTS_ENABLED", "false").strip().lower() != "true":
        raise HTTPException(status_code=503, detail="Wholesale inquiry submission is not enabled")
    product_id = payload.product_id.strip()
    company, country, email = payload.company_name.strip(), payload.destination_country.strip(), payload.business_email.strip()
    if product_id not in _HANSANG_SKUS or not company or len(country) < 2 or re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email) is None:
        raise HTTPException(status_code=422, detail="Valid product, country, company and business email required")
    record = {"id": str(payload.request_id), "order_type": "WHOLESALE", "status": "REQUESTED",
              "product_id": product_id, "requested_boxes": payload.requested_boxes,
              "destination_country": country, "company_name": company, "business_email": email}
    try:
        result = aichat.create_wholesale_inquiry(record)
    except RuntimeError:
        raise HTTPException(status_code=503, detail="Wholesale inquiry storage unavailable") from None
    return {"request_id": str(payload.request_id), "status": "REQUESTED", "recorded": True,
            "duplicate": result == "already_recorded", "order_type": "WHOLESALE"}
