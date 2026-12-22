from html import escape
import json
from pathlib import Path
from string import Template

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

from src.app.store_locale import COPY, ENGLISH_MEALS

WEB_ROOT = Path(__file__).resolve().parents[1] / "web"
LAYOUT = Template((WEB_ROOT / "layout.html").read_text(encoding="utf-8"))
STORE = Template((WEB_ROOT / "store.html").read_text(encoding="utf-8"))
MEAL_CARD = Template((WEB_ROOT / "meal_card.html").read_text(encoding="utf-8"))
ACCOUNT = Template((WEB_ROOT / "account.html").read_text(encoding="utf-8"))
ACCOUNT_COPY = {
    "ko": {
        "notice": "계정 화면 미리보기입니다. 실제 계정 정보 입력은 필요하지 않습니다.",
        "email": "이메일", "password": "비밀번호",
        "consent": "약관과 개인정보 안내를 확인했습니다. (동의 화면 예시)",
        "pending": "계정 서비스 연결 후 이용할 수 있습니다.",
        "profile": "계정 연결 후 회원 정보와 주문 내역을 확인할 수 있습니다.",
    },
    "en": {
        "notice": "This is an account preview. You do not need to enter real credentials.",
        "email": "Email", "password": "Password",
        "consent": "I have reviewed the terms and privacy notice. (Consent preview)",
        "pending": "This feature will be available once accounts are connected.",
        "profile": "Account details and order history will appear here once accounts are connected.",
    },
}
MEALS = (
    ("tteokbokki", "매콤 달콤 떡볶이 키트", 899, 2, 15, "쫄깃한 떡과 매콤달콤한 고추장 소스."),
    ("gimbap", "김밥 키트", 999, 2, 20, "김과 채소, 단무지로 말아 먹는 김밥."),
    ("japchae", "잡채 키트", 1099, 2, 20, "당면과 채소를 달짝지근한 간장 양념에 볶는 잡채."),
    ("pajeon", "해물 파전 키트", 1199, 2, 20, "쪽파와 해물을 넣어 바삭하게 부치는 파전."),
    ("kimchi-rice", "김치 볶음밥 키트", 699, 1, 10, "잘 익은 김치를 넣어 빠르게 볶는 한 그릇."),
    ("tofu-gimbap", "야채 유부 김밥 (냉동 통김밥)", 599, 1, 5, "유부와 채소를 넣은 냉동 통김밥."),
    ("bibimbap", "돌솥 스타일 나물 비빔밥 키트", 999, 1, 15, "나물과 고추장에 고소한 밥을 비비는 한 그릇."),
    ("abalone-rice", "전복·버섯 영양밥 키트", 1299, 1, 20, "전복과 버섯을 올린 영양밥."),
    ("sundubu", "순두부 찌개 키트", 899, 2, 15, "부드러운 순두부를 얼큰한 국물에 끓이는 찌개."),
    ("doenjang", "된장 찌개 키트", 799, 2, 15, "된장 육수에 두부와 애호박을 넣은 찌개."),
    ("perilla-soup", "버섯 들깨탕 키트", 999, 2, 20, "버섯을 넣고 들깨로 고소하게 끓이는 국물 요리."),
    ("fishcake-soup", "어묵탕", 899, 2, 15, "어묵과 무를 넣어 끓이는 맑은 국물 요리."),
)
NAVIGATION = (
    ("/workspace", "홈"),
    ("/chat", "AI 채팅"),
    ("/boards", "게시판"),
    ("/items", "아이템"),
)

router = APIRouter(include_in_schema=False)
assets = StaticFiles(directory=WEB_ROOT / "assets")


def render_page(path: str, title: str, page: str) -> HTMLResponse:
    links = []
    for url, label in NAVIGATION:
        current = ' aria-current="page"' if url == path else ""
        links.append(f'<a href="{url}"{current}>{label}</a>')

    content = (WEB_ROOT / page).read_text(encoding="utf-8")
    return HTMLResponse(
        LAYOUT.substitute(title=title, navigation="".join(links), content=content)
    )


@router.get("/", response_class=HTMLResponse)
def storefront(lang: str = "ko"):
    locale = "en" if lang == "en" else "ko"
    copy = COPY[locale]
    cards = []
    for meal_id, name, price_cents, servings, minutes, description in MEALS:
        korean_name = name
        english_name, english_description = ENGLISH_MEALS[meal_id]
        if locale == "en":
            name, description = english_name, english_description
        cards.append(MEAL_CARD.substitute(
            id=meal_id,
            name=escape(name),
            korean_name=escape(korean_name),
            english_name=escape(english_name),
            price_cents=price_cents,
            price_label=f"${price_cents // 100:,}.{price_cents % 100:02}",
            servings=servings,
            meta=copy["meal_meta"].format(
                servings=servings, minutes=minutes,
                servings_label=copy["one" if servings == 1 else "two"],
            ),
            description=escape(description),
            add=copy["add"],
            add_label=escape(copy["add_label"].format(name=name)),
        ))
    feature_cards = []
    meal_by_id = {meal[0]: meal for meal in MEALS}
    for sku in ("bibimbap", "tofu-gimbap", "tteokbokki", "japchae", "sundubu", "pajeon"):
        _, ko_name, _, servings, minutes, _ = meal_by_id[sku]
        name = ENGLISH_MEALS[sku][0] if locale == "en" else ko_name
        feature_cards.append(
            f'<a class="feature-meal" href="#meal-{sku}" data-feature-sku="{sku}">'
            f'<img src="/web-assets/{sku}.jpg" alt="" loading="lazy">'
            f'<div class="feature-meal-copy"><strong>{escape(copy["feature_"+sku])}</strong>'
            f'<span>{escape(name)}</span><small>{escape(copy["meal_meta"].format(servings=servings,minutes=minutes,servings_label=copy["one" if servings==1 else "two"]))}</small></div></a>'
        )
    current = ' aria-current="page"'
    helper_translations = {
        language: {key: value for key, value in strings.items() if key.startswith("helper")}
        for language, strings in COPY.items()
    }
    store_copy = {**copy, **helper_translations[locale]}
    return HTMLResponse(STORE.substitute(
        {key: escape(value) for key, value in store_copy.items()},
        helper_translations=escape(json.dumps(helper_translations, ensure_ascii=False)),
        ko_current=current if locale == "ko" else "",
        en_current=current if locale == "en" else "",
        ko_selected=" selected" if locale == "ko" else "",
        en_selected=" selected" if locale == "en" else "",
        cards="".join(cards),
        feature_cards="".join(feature_cards),
    ))


@router.get("/workspace", response_class=HTMLResponse)
def home():
    return render_page("/workspace", "홈", "home.html")


@router.get("/login", response_class=HTMLResponse)
@router.get("/signup", response_class=HTMLResponse)
@router.get("/my-page", response_class=HTMLResponse)
@router.get("/admin", response_class=HTMLResponse)
def account_page(request: Request, lang: str = "ko"):
    locale = "en" if lang == "en" else "ko"
    copy = COPY[locale]
    account = ACCOUNT_COPY[locale]
    path = request.scope["route"].path
    section = {"/login": "login", "/signup": "signup", "/my-page": "my_page", "/admin": "admin_page"}[path]
    heading = escape(copy[section])
    notice = account["notice"]
    if section == "admin_page":
        notice = ("관리자 화면 미리보기입니다. 관리자 인증과 연결 후 실제 데이터를 관리할 수 있습니다."
                  if locale == "ko" else "Admin preview. Real management requires administrator authentication.")
        labels = (("식단·상품 관리", "게시판 관리", "제작·배송 관리", "고객 상담 관리") if locale == "ko"
                  else ("Meal plans & products", "Community", "Packing & delivery", "Customer support"))
        content = '<div class="admin-preview">' + "".join(
            f'<section class="cart-box"><h2>{escape(label)}</h2><p>{escape(account["pending"])}</p></section>' for label in labels
        ) + '</div>'
        content += '<section class="cart-box plan-account-preview" id="plan-account-preview"></section>'
    elif section == "my_page":
        content = f'<section class="cart-box">{escape(account["profile"])}</section><section class="cart-box plan-account-preview" id="plan-account-preview"></section>'
    else:
        consent = ""
        if section == "signup":
            consent = f'<label><input type="checkbox" required> {escape(account["consent"])}</label>'
        autocomplete = "new-password" if section == "signup" else "current-password"
        content = (
            '<form class="account-form">'
            f'<label>{escape(account["email"])}<input type="email" required autocomplete="email"></label>'
            f'<label>{escape(account["password"])}<input type="password" required autocomplete="{autocomplete}"></label>'
            f'{consent}<button class="order-button" type="submit">{heading}</button>'
            f'<p id="account-status" role="status" hidden>{escape(account["pending"])}</p>'
            '</form>'
        )
    if section == "login":
        guest_label = "비회원으로 계속하기" if locale == "ko" else "Continue as a guest"
        guest_note = ("회원가입 없이 식단을 선택하고 신청 미리보기를 이용할 수 있어요." if locale == "ko" else "Browse and build a meal plan without signing up.")
        divider = "또는" if locale == "ko" else "or"
        content += (f'<section class="guest-entry"><span class="guest-divider">{escape(divider)}</span>'
                    f'<a class="guest-login-button" href="/?lang={locale}#meal-plan">{escape(guest_label)}</a>'
                    f'<small>{escape(guest_note)}</small></section>')
    current = ' aria-current="page"'
    return HTMLResponse(ACCOUNT.substitute(
        {key: escape(value) for key, value in copy.items()},
        heading=heading, notice=escape(notice), path=path, content=content,
        ko_current=current if locale == "ko" else "",
        en_current=current if locale == "en" else "",
    ))


@router.get("/chat", response_class=HTMLResponse)
def chat():
    return render_page("/chat", "AI 채팅", "chat.html")


@router.get("/boards", response_class=HTMLResponse)
def boards():
    return render_page("/boards", "게시판", "boards.html")


@router.get("/items", response_class=HTMLResponse)
def items():
    return render_page("/items", "아이템", "items.html")
