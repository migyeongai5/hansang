from html import escape
import json
import hashlib
import hmac
import re
import secrets
import sqlite3
import time
import os
from uuid import UUID
from src.api.db_api import get_client
from supabase import create_client
from contextlib import contextmanager
from threading import Lock
from pathlib import Path
from string import Template

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from src.app.store_locale import COPY, ENGLISH_MEALS
from src.app.item_app import build_meal_plan, db_catalog_enabled
from src.model.ItemModel import MealPlanModel
from pydantic import ValidationError
from fastapi import HTTPException

WEB_ROOT = Path(__file__).resolve().parents[1] / "web"
LAYOUT = Template((WEB_ROOT / "layout.html").read_text(encoding="utf-8"))
STORE = Template((WEB_ROOT / "store.html").read_text(encoding="utf-8"))
MEAL_CARD = Template((WEB_ROOT / "meal_card.html").read_text(encoding="utf-8"))
ACCOUNT = Template((WEB_ROOT / "account.html").read_text(encoding="utf-8"))
ACCOUNT_COPY = {
    "ko": {
        "notice": "계정 화면 미리보기입니다. 실제 계정 정보 입력은 필요하지 않습니다.",
        "email": "아이디", "password": "비밀번호",
        "consent": "약관과 개인정보 안내를 확인했습니다. (동의 화면 예시)",
        "pending": "계정 서비스 연결 후 이용할 수 있습니다.",
        "profile": "계정 연결 후 회원 정보와 주문 내역을 확인할 수 있습니다.",
    },
    "en": {
        "notice": "This is an account preview. You do not need to enter real credentials.",
        "email": "Username", "password": "Password",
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

# Synthetic data for the assignment demo only; separate from real orders.
DEMO_GROUPS = [
    ("10", "10대", "Teens", 12, ("tofu", "chicken", "bibi")),
    ("20", "20대", "20s", 24, ("chicken", "tofu", "bibi")),
    ("30", "30대", "30s", 21, ("bibi", "chicken", "salmon")),
    ("40", "40대", "40s", 18, ("salmon", "bibi", "sundubu")),
    ("50", "50대", "50s", 15, ("abalone", "salmon", "perilla")),
    ("60", "60대 이상", "60+", 10, ("perilla", "abalone", "porridge")),
]
DEMO_NAMES = {
    "tofu": ("유부채소 김밥", "Tofu vegetable gimbap"),
    "chicken": ("닭가슴살 채소덮밥", "Chicken vegetable rice bowl"),
    "bibi": ("나물 비빔밥", "Vegetable bibimbap"),
    "salmon": ("연어구이 현미밥", "Grilled salmon brown rice"),
    "sundubu": ("순두부찌개", "Soft tofu stew"),
    "abalone": ("전복 버섯 영양밥", "Abalone mushroom rice"),
    "perilla": ("버섯 들깨탕", "Mushroom perilla soup"),
    "porridge": ("단호박죽", "Pumpkin porridge"),
}

def demo_orders(locale="ko"):
    rows=[]
    for age, ko, en, count, choices in DEMO_GROUPS:
        for index in range(count):
            n=len(rows)+1
            sku=choices[(0,1,0,2,0,1,0,1,2,0)[index % 10]]
            qty=n % 3 + 1
            date=f"2026-12-{(n-1)%23+1:02d}"
            rows.append({"id":f"DEMO-{n:03d}","customer":f"SAMPLE-{(n-1)%30+1:03d}",
                         "age_group":age,"age_label":en if locale=="en" else ko,
                         "menu_id":sku,"name":DEMO_NAMES[sku][locale=="en"],"created_at":date,
                         "quantity":qty,"total_price_krw":qty*10000,"status":"TEST_REQUESTED"})
    return rows


def sample_popularity_chart(admin=False):
    from collections import Counter
    rows=demo_orders()
    def bi(ko,en):
        return f'<span class="coverage-ko">{escape(ko)}</span><span class="coverage-en">{escape(en)}</span>'
    def ranks(counts, limit, bar_max=0):
        ranked=counts.most_common(limit)
        from src.app.item_app import product
        menu_ids={"tofu":"tofu-roll","chicken":"chicken-bowl","bibi":"bibimbap-bowl","salmon":"salmon-rice","sundubu":"soft-tofu","abalone":"abalone-rice","perilla":"perilla-mushroom","porridge":"pumpkin-porridge"}
        cards=[]
        for i,(sku,n) in enumerate(ranked,1):
            menu=product(menu_ids[sku],"ko")
            tile=menu["image_tile"]
            background=f"background-image:url('{menu['image']}');background-size:300% 300%;background-position:{tile%3*50}% {tile//3*50}%"
            bar=f'<span class="popularity-track" aria-hidden="true"><i class="rank-color-{i}" style="width:{n/bar_max*100:.1f}%"></i></span>' if bar_max else ""
            cards.append(f'<li class="popularity-rank-row popularity-picture-row"><span class="popularity-food-photo" aria-hidden="true" style="{escape(background,quote=True)}"><span class="popularity-rank-number rank-{i}">{i}</span></span><div class="popularity-rank-label"><strong>{bi(*DEMO_NAMES[sku])}</strong>{bar}</div><b>{n}{bi("건"," orders")}</b></li>')
        return "".join(cards)
    groups=[]
    age_counts={age:Counter(r["menu_id"] for r in rows if r["age_group"]==age) for age, *_ in DEMO_GROUPS}
    bar_max=max((n for counts in age_counts.values() for n in counts.values()),default=1)
    for age,ko,en,count,_ in DEMO_GROUPS:
        counts=age_counts[age]
        groups.append(f'<article class="popularity-age-card"><div class="popularity-card-head"><h3>{bi(ko+" TOP 3",en+" TOP 3")}</h3><span class="popularity-top-label">{count}{bi("건"," orders")}</span></div><ol class="popularity-list">{ranks(counts,3,bar_max)}</ol></article>')
    overall=Counter(r["menu_id"] for r in rows)
    title=bi("구매순위 분석","Purchase rankings") if admin else bi("인기 메뉴","Popular meals")
    overall_title=bi("전체 구매순위 TOP 5","Top 5 purchased meals") if admin else bi("전체 인기 메뉴 TOP 5","Overall top 5")
    view_attr="" if admin else ' data-store-view="meal-plan"'
    shop_link="" if admin else f'<a class="button chart-plan-link" href="#meal-plan">{bi("나만의 밀키트 구성하기 →","Build your own meal kit →")}</a>'
    return (f'<section id="age-popularity" class="home-discovery age-chart-section"{view_attr} aria-labelledby="age-chart-title"><div class="discovery-heading"><p class="section-kicker">HANSANG POPULAR MENU</p><h2 id="age-chart-title">{title} <span class="chart-example">{bi("MOCK 100건","100 mock orders")}</span></h2><p>{bi("가상 주문 100건 기준 · 실제 판매 기록이 아닙니다.","Rankings calculated from 100 fictional orders, not real sales.")}</p></div>'
            f'<article class="popularity-overall"><div class="popularity-card-head"><h3>{overall_title}</h3><span class="chart-example">{bi("예시 주문 건수","Mock order count")}</span></div><ol class="popularity-list" tabindex="0">{ranks(overall,5,max(overall.values()) if admin else 0)}</ol></article><div class="popularity-age-grid" tabindex="0">{"".join(groups)}</div>{shop_link}</section>')


NAVIGATION = (
    ("/workspace", "홈"),
    ("/chat", "AI 채팅"),
    ("/boards", "게시판"),
    ("/items", "아이템"),
)

router = APIRouter(include_in_schema=False)
assets = StaticFiles(directory=WEB_ROOT / "assets")

def fresh_store_response(html: str) -> HTMLResponse:
    """Serve current frontend assets without stale browser-cached revisions."""
    for name in ("store.css", "store.js", "account.js"):
        url = "/web-assets/" + name
        revision = (WEB_ROOT / "assets" / name).stat().st_mtime_ns
        html = html.replace(url + '?v=2"', f'{url}?v={revision}"')
        html = html.replace(url + '"', f'{url}?v={revision}"')
    return HTMLResponse(html, headers={"Cache-Control": "no-store"})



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
    return fresh_store_response(Template((WEB_ROOT / "store.html").read_text(encoding="utf-8")).substitute(
        {key: escape(value) for key, value in store_copy.items()},
        helper_translations=escape(json.dumps(helper_translations, ensure_ascii=False)),
        ko_current=current if locale == "ko" else "",
        en_current=current if locale == "en" else "",
        ko_selected=" selected" if locale == "ko" else "",
        en_selected=" selected" if locale == "en" else "",
        cards="".join(cards),
        feature_cards="".join(feature_cards),
        popularity_chart=sample_popularity_chart(),
        kakao_map_js_key=escape(os.getenv("KAKAO_MAP_JS_KEY","").strip(),quote=True),
    ))


@router.get("/workspace", response_class=HTMLResponse)
def home():
    return render_page("/workspace", "홈", "home.html")


# Isolated local member database; never uses the existing Supabase service.
MEMBER_DB = WEB_ROOT.parents[1] / "hansang-members.sqlite3"
ADMIN_PAGE_ENABLED = True
SESSION_COOKIE = "hansang_session"
SESSION_SECONDS = 7 * 24 * 60 * 60
PASSWORD_ROUNDS = 600_000
_login_attempts = {}
_attempt_lock = Lock()


@contextmanager
def member_db():
    conn = sqlite3.connect(MEMBER_DB, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def init_member_db():
    with member_db() as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS members (
                id INTEGER PRIMARY KEY,
                username TEXT NOT NULL UNIQUE,
                password_salt TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                full_name TEXT NOT NULL,
                address TEXT NOT NULL,
                phone TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('member','admin')),
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
                expires_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
            CREATE TABLE IF NOT EXISTS member_preferences (
                member_id INTEGER PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
                preference_json TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS member_carts (
                member_id INTEGER PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
                plan_json TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            );
        """)


init_member_db()


def password_digest(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt), PASSWORD_ROUNDS).hex()


def token_digest(token):
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def cloud_enabled():
    return os.getenv("HANSANG_CLOUD_ENABLED", "").lower() == "true"


def auth_client():
    url=os.getenv("SUPABASE_URL","").strip()
    key=os.getenv("SUPABASE_PUBLISHABLE_KEY","").strip()
    if not url or not key:
        raise RuntimeError("Supabase Auth not configured")
    return create_client(url,key)


def profile_for(uid):
    rows=get_client().table("hansang_profiles").select("id,username,full_name,address,phone,role").eq("id",uid).limit(1).execute().data
    return rows[0] if rows else None


def cloud_member(request):
    token=request.cookies.get("hansang_auth","")
    if not token or len(token)>4096:
        return None
    try:
        user=auth_client().auth.get_user(token).user
        return profile_for(str(user.id)) if user else None
    except Exception:
        return None


def current_member(request):
    if cloud_enabled():
        return cloud_member(request)
    token = request.cookies.get(SESSION_COOKIE, "")
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
        return None
    with member_db() as db:
        return db.execute(
            "SELECT m.id,m.username,m.full_name,m.address,m.phone,m.role "
            "FROM members m JOIN sessions s ON m.id=s.member_id "
            "WHERE s.token_hash=? AND s.expires_at>?",
            (token_digest(token), int(time.time()))
        ).fetchone()


def account_error(status, message, message_en):
    return JSONResponse({"ok": False, "message": message, "message_en": message_en},
                        status_code=status, headers={"Cache-Control": "no-store"})


def valid_origin(request):
    origin = request.headers.get("origin")
    expected = f"{request.url.scheme}://{request.url.netloc}"
    return (not origin or origin == expected) and request.headers.get("sec-fetch-site", "") not in ("cross-site", "same-site")


async def account_payload(request):
    if not valid_origin(request) or request.headers.get("content-type", "").split(";")[0] != "application/json":
        return None
    if len(await request.body()) > 8192:
        return None
    try:
        data = await request.json()
    except (ValueError, UnicodeError):
        return None
    return data if isinstance(data, dict) else None


def text_field(data, key, trim=True):
    value = data.get(key)
    return (value.strip() if trim else value) if isinstance(value, str) else ""


def valid_username(value):
    return 3 <= len(value) <= 32 and all(c.isalnum() or c in "_-" for c in value)


def throttled(request, username):
    # Local preview: cap attempts per account and per client in a rolling ten-minute window.
    now = time.monotonic()
    source = request.client.host if request.client else "local"
    keys = (("client", source), ("user", username),)
    with _attempt_lock:
        for key in list(_login_attempts):
            _login_attempts[key] = [t for t in _login_attempts[key] if now - t < 600]
            if not _login_attempts[key]:
                del _login_attempts[key]
        if len(_login_attempts.get(keys[0], [])) >= 40 or len(_login_attempts.get(keys[1], [])) >= 8:
            return True
        for key in keys:
            _login_attempts.setdefault(key, []).append(now)
    return False


def cloud_signup(request,data):
    email=text_field(data,"email").casefold()
    username=text_field(data,"username").casefold()
    password=text_field(data,"password",False)
    name=text_field(data,"full_name")
    address=text_field(data,"address")
    phone=text_field(data,"phone")
    if (not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",email) or len(email)>254 or not valid_username(username)
            or not 10<=len(password)<=128 or not 1<=len(name)<=80 or not 3<=len(address)<=240
            or not re.fullmatch(r"[0-9+() -]{7,25}",phone) or not 7<=len(re.sub(r"[^0-9]","",phone))<=15 or data.get("consent") is not True):
        return account_error(400,"이메일과 가입 정보를 확인해 주세요.","Check your email and registration details.")
    if throttled(request,username):
        return account_error(429,"잠시 후 다시 시도해 주세요.","Please try again later.")
    try:
        auth_client().auth.sign_up({"email":email,"password":password,"options":{"data":{"username":username,"full_name":name,"address":address,"phone":phone}}})
    except Exception:
        return account_error(400,"가입 요청을 완료하지 못했습니다. 이메일과 비밀번호를 확인하세요.","Could not complete sign-up. Check your email and password.")
    return JSONResponse({"ok":True,"confirm_email":True},status_code=201,headers={"Cache-Control":"no-store"})


def cloud_login(request,data):
    email=text_field(data,"email").casefold()
    password=text_field(data,"password",False)
    if not email or len(email)>254 or not 1<=len(password)<=128:
        return account_error(401,"이메일과 비밀번호를 확인하세요.","Check your email and password.")
    if throttled(request,email):
        return account_error(429,"잠시 후 다시 시도해 주세요.","Please try again later.")
    try:
        result=auth_client().auth.sign_in_with_password({"email":email,"password":password})
        if not result.user or not result.session:
            raise ValueError()
        uid=str(result.user.id)
        profile=profile_for(uid)
        if profile is None:
            # Auth metadata is untrusted; never derive an administrator role from it.
            m=result.user.user_metadata or {}
            username=text_field(m,"username").casefold()
            name=text_field(m,"full_name")
            address=text_field(m,"address")
            phone=text_field(m,"phone")
            if not valid_username(username) or not 1<=len(name)<=80 or not 3<=len(address)<=240 or not re.fullmatch(r"[0-9+() -]{7,25}",phone):
                return account_error(409,"회원 프로필 등록이 필요합니다.","A member profile must be registered.")
            get_client().table("hansang_profiles").insert({"id":uid,"username":username,"full_name":name,"address":address,"phone":phone,"role":"member"}).execute()
            profile=profile_for(uid)
        if not profile:
            raise ValueError()
        response=JSONResponse({"ok":True,"role":profile["role"]},headers={"Cache-Control":"no-store"})
        response.set_cookie("hansang_auth",result.session.access_token,max_age=min(int(result.session.expires_in or 3600),3600),httponly=True,samesite="strict",secure=request.url.scheme=="https",path="/")
        response.delete_cookie(SESSION_COOKIE,path="/")
        return response
    except Exception:
        return account_error(401,"로그인하지 못했습니다. 이메일 인증 또는 회원 정보를 확인해 주세요.","Sign-in failed. Check your email verification and profile.")


@router.post("/account/signup")
async def signup_member(request: Request):
    data = await account_payload(request)
    if data is None:
        return account_error(400, "잘못된 요청입니다.", "Invalid request.")
    if cloud_enabled():
        return cloud_signup(request,data)
    username = text_field(data, "username").casefold()
    password = text_field(data, "password", False)
    name = text_field(data, "full_name")
    address = text_field(data, "address")
    phone = text_field(data, "phone")
    if (not valid_username(username) or not 10 <= len(password) <= 128 or
            not 1 <= len(name) <= 80 or not 3 <= len(address) <= 240 or
            not 7 <= len(re.sub(r"[^0-9]", "", phone)) <= 15 or
            not re.fullmatch(r"[0-9+() -]{7,25}", phone) or data.get("consent") is not True):
        return account_error(400, "아이디 3~32자, 비밀번호 10자 이상 및 이름·주소·전화번호를 확인해 주세요.",
                             "Check your username (3–32 characters), password (10+ characters), name, address and phone.")
    if throttled(request, username):
        return account_error(429, "잠시 후 다시 시도해 주세요.", "Please try again later.")
    salt = secrets.token_hex(16)
    digest = password_digest(password, salt)
    try:
        with member_db() as db:
            db.execute("INSERT INTO members(username,password_salt,password_hash,full_name,address,phone,role,created_at) VALUES(?,?,?,?,?,?,'member',?)",
                       (username,salt,digest,name,address,phone,int(time.time())))
    except sqlite3.IntegrityError:
        return account_error(409, "이미 사용 중인 아이디입니다.", "That username is already in use.")
    return JSONResponse({"ok": True}, status_code=201, headers={"Cache-Control": "no-store"})


@router.post("/account/login")
async def login_member(request: Request):
    data = await account_payload(request)
    if data is None:
        return account_error(400, "잘못된 요청입니다.", "Invalid request.")
    if cloud_enabled():
        return cloud_login(request,data)
    username = text_field(data,"username").casefold()
    password = text_field(data,"password",False)
    if not valid_username(username) or not 1 <= len(password) <= 128:
        return account_error(401,"아이디 또는 비밀번호를 확인해 주세요.","Incorrect username or password.")
    if throttled(request, username):
        return account_error(429,"잠시 후 다시 시도해 주세요.","Please try again later.")
    with member_db() as db:
        row = db.execute("SELECT id,password_salt,password_hash,role FROM members WHERE username=?",(username,)).fetchone()
        digest = password_digest(password, row["password_salt"] if row else "00"*16)
        if not row or not hmac.compare_digest(digest,row["password_hash"]):
            return account_error(401,"아이디 또는 비밀번호를 확인해 주세요.","Incorrect username or password.")
        old = request.cookies.get(SESSION_COOKIE, "")
        if re.fullmatch(r"[A-Za-z0-9_-]{43}", old):
            db.execute("DELETE FROM sessions WHERE token_hash=?",(token_digest(old),))
        now = int(time.time())
        db.execute("DELETE FROM sessions WHERE expires_at<=?",(now,))
        token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO sessions VALUES(?,?,?)",(token_digest(token),row["id"],now+SESSION_SECONDS))
    response = JSONResponse({"ok": True, "role": row["role"]}, headers={"Cache-Control": "no-store"})
    response.set_cookie(SESSION_COOKIE,token,max_age=SESSION_SECONDS,httponly=True,samesite="strict",
                        secure=request.url.scheme=="https",path="/")
    return response


@router.post("/account/logout")
async def logout_member(request: Request):
    if await account_payload(request) is None:
        return account_error(400, "잘못된 요청입니다.", "Invalid request.")
    if cloud_enabled():
        response=cart_response({"ok":True})
        response.delete_cookie("hansang_auth",path="/",httponly=True,samesite="strict",secure=request.url.scheme=="https")
        return response
    token = request.cookies.get(SESSION_COOKIE,"")
    if re.fullmatch(r"[A-Za-z0-9_-]{43}",token):
        with member_db() as db:
            db.execute("DELETE FROM sessions WHERE token_hash=?",(token_digest(token),))
    response=JSONResponse({"ok": True},headers={"Cache-Control": "no-store"})
    response.delete_cookie(SESSION_COOKIE,path="/",httponly=True,samesite="strict",secure=request.url.scheme=="https")
    return response


def cart_response(data):
    return JSONResponse(data,headers={"Cache-Control":"no-store"})


def cart_plan(data, lang):
    return build_meal_plan(MealPlanModel.model_validate({**data,"lang":lang}))


def profile_json(member_id,field):
    rows=get_client().table("hansang_profiles").select(field).eq("id",member_id).limit(1).execute().data
    if not rows: raise HTTPException(401,"Profile unavailable")
    return rows[0].get(field)


def save_profile_json(member_id,field,value):
    get_client().table("hansang_profiles").update({field:value}).eq("id",member_id).execute()


def stored_cart(member_id):
    if cloud_enabled():
        return profile_json(member_id,"cart_json")
    with member_db() as db:
        row=db.execute("SELECT plan_json FROM member_carts WHERE member_id=?",(member_id,)).fetchone()
    return json.loads(row["plan_json"]) if row else None


@router.get("/account/preferences")
def get_member_preferences(request: Request):
    member=current_member(request)
    if not member:
        return account_error(401,"로그인이 필요합니다.","Please sign in.")
    if cloud_enabled():
        return cart_response({"ok":True,"preferences":profile_json(member["id"],"preference_json")})
    with member_db() as db:
        row=db.execute("SELECT preference_json FROM member_preferences WHERE member_id=?",(member["id"],)).fetchone()
    return cart_response({"ok":True,"preferences":json.loads(row["preference_json"]) if row else None})


@router.post("/account/preferences")
async def save_member_preferences(request: Request):
    member=current_member(request)
    if not member:
        return account_error(401,"로그인이 필요합니다.","Please sign in.")
    data=await account_payload(request)
    if data is None:
        return account_error(400,"잘못된 요청입니다.","Invalid request.")
    if data.get("clear") is True:
        if cloud_enabled():
            save_profile_json(member["id"],"preference_json",None)
            return cart_response({"ok":True,"preferences":None})
        with member_db() as db: db.execute("DELETE FROM member_preferences WHERE member_id=?",(member["id"],))
        return cart_response({"ok":True,"preferences":None})
    goal=data.get("goal"); spice=data.get("spice"); favorites=data.get("favorites"); slots=data.get("slots"); avoid=data.get("avoid")
    if (goal not in ("balanced","protein","vegetable") or spice not in ("any","mild","medium","hot") or
        not isinstance(favorites,list) or len(favorites)>5 or any(x not in ("korean","meat","fish","vegetable","tofu") for x in favorites) or
        not isinstance(slots,list) or not 1<=len(slots)<=3 or any(x not in ("breakfast","lunch","dinner") for x in slots) or
        not isinstance(avoid,str) or len(avoid)>100):
        return account_error(422,"취향 선택을 확인해 주세요.","Please check your preferences.")
    pref={"goal":goal,"spice":spice,"favorites":[x for x in ("korean","meat","fish","vegetable","tofu") if x in favorites],"slots":[x for x in ("breakfast","lunch","dinner") if x in slots],"avoid":avoid.strip()}
    if cloud_enabled():
        save_profile_json(member["id"],"preference_json",pref)
        return cart_response({"ok":True,"preferences":pref})
    with member_db() as db:
        db.execute("INSERT INTO member_preferences(member_id,preference_json,updated_at) VALUES(?,?,?) ON CONFLICT(member_id) DO UPDATE SET preference_json=excluded.preference_json,updated_at=excluded.updated_at",(member["id"],json.dumps(pref,ensure_ascii=False),int(time.time())))
    return cart_response({"ok":True,"preferences":pref})


@router.get("/account/cart")
def get_member_cart(request: Request, lang: str="ko"):
    member=current_member(request)
    if not member:
        return account_error(401,"로그인이 필요합니다.","Please sign in.")
    saved=stored_cart(member["id"])
    if saved is None:
        return cart_response({"ok":True,"cart":None})
    try:
        plan=cart_plan(saved,"en" if lang=="en" else "ko")
    except (ValidationError,HTTPException):
        return cart_response({"ok":True,"cart":None,"expired":True})
    return cart_response({"ok":True,"cart":plan})


@router.post("/account/cart")
async def save_member_cart(request: Request):
    member=current_member(request)
    if not member:
        return account_error(401,"로그인이 필요합니다.","Please sign in.")
    data=await account_payload(request)
    if data is None:
        return account_error(400,"잘못된 요청입니다.","Invalid request.")
    try:
        plan=cart_plan(data,"en" if data.get("lang")=="en" else "ko")
        if not data.get("menu_ids"):raise ValueError()
    except (ValidationError,HTTPException,ValueError):
        return account_error(422,"식단과 배송 희망일을 다시 선택해 주세요.","Please select your meals and requested date again.")
    saved={k:plan[k] for k in ("days","meals_per_day","meal_slots","style","start_date","menu_ids","selected_indices")}
    if cloud_enabled():
        save_profile_json(member["id"],"cart_json",saved)
        return cart_response({"ok":True,"cart":plan})
    with member_db() as db:
        db.execute("INSERT INTO member_carts(member_id,plan_json,updated_at) VALUES(?,?,?) ON CONFLICT(member_id) DO UPDATE SET plan_json=excluded.plan_json,updated_at=excluded.updated_at",(member["id"],json.dumps(saved),int(time.time())))
    return cart_response({"ok":True,"cart":plan})


@router.post("/account/cart/remove")
async def remove_member_cart(request: Request):
    member=current_member(request)
    if not member:
        return account_error(401,"로그인이 필요합니다.","Please sign in.")
    if await account_payload(request) is None:
        return account_error(400,"잘못된 요청입니다.","Invalid request.")
    if cloud_enabled():
        save_profile_json(member["id"],"cart_json",None)
        return cart_response({"ok":True})
    with member_db() as db:db.execute("DELETE FROM member_carts WHERE member_id=?",(member["id"],))
    return cart_response({"ok":True})


@router.post("/account/checkout-preview")
async def checkout_preview(request: Request):
    member=current_member(request)
    if not member:
        return account_error(401,"로그인이 필요합니다.","Please sign in.")
    data=await account_payload(request)
    if data is None:
        return account_error(400,"잘못된 요청입니다.","Invalid request.")
    saved=stored_cart(member["id"])
    if saved is None:
        return account_error(409,"장바구니가 비어 있습니다.","Your cart is empty.")
    try:
        plan=cart_plan(saved,"en" if data.get("lang")=="en" else "ko")
    except (ValidationError,HTTPException):
        return account_error(422,"배송 희망일을 다시 선택해 주세요.","Please select a new requested date.")
    return cart_response({"ok":True,"preview_only":True,"charged":False,"order_created":False,"total_price_krw":plan["total_price_krw"],"shipping_fee_krw":plan["shipping_fee_krw"],"discount_krw":plan["discount_krw"]})


@router.get("/account/orders")
def customer_orders(request: Request):
    if not cloud_enabled():
        return cart_response({"ok":True,"enabled":False,"orders":[]})
    member=current_member(request)
    if not member:
        return account_error(401,"로그인이 필요합니다.","Please sign in.")
    try:
        rows=get_client().table("hansang_orders").select("id,created_at,status,quantity,total_price_krw,start_date,meals").eq("customer_id",member["id"]).order("created_at",desc=True).limit(100).execute().data
        return cart_response({"ok":True,"enabled":True,"orders":rows})
    except Exception:
        return account_error(503,"주문 DB 연결을 확인해 주세요.","Order database unavailable.")


@router.post("/account/orders")
async def save_order(request: Request):
    if not cloud_enabled() or not db_catalog_enabled():
        return account_error(503,"주문 저장은 연동 준비 중입니다.","Order storage is not enabled.")
    member=current_member(request)
    if not member:
        return account_error(401,"로그인이 필요합니다.","Please sign in.")
    data=await account_payload(request)
    if not data or data.get("confirmed") is not True:
        return account_error(400,"테스트 주문 저장을 확인해 주세요.","Confirm test order storage.")
    try:
        oid=str(UUID(text_field(data,"request_id")))
    except ValueError:
        return account_error(422,"주문번호 오류입니다.","Invalid order reference.")
    try:
        db=get_client()
        existing=db.table("hansang_orders").select("id,total_price_krw,status").eq("id",oid).eq("customer_id",member["id"]).limit(1).execute().data
        if existing:
            return cart_response({"ok":True,"order":existing[0],"charged":False})
        saved=stored_cart(member["id"])
        if not saved:
            return account_error(409,"장바구니가 비어 있습니다.","Your cart is empty.")
        plan=cart_plan(saved,"ko")
        meals=[{k:m[k] for k in ("id","name","date","slot")} for m in plan["meals"]]
        record={"id":oid,"customer_id":member["id"],"quantity":len(meals),"total_price_krw":plan["total_price_krw"],"start_date":plan["start_date"],"meals":meals,"status":"TEST_REQUESTED"}
        rows=db.table("hansang_orders").insert(record).execute().data
        if len(rows)!=1: raise RuntimeError()
        # Keep cart for deliberate repeat ordering, but one click/retry uses the same ID.
        return cart_response({"ok":True,"order":{k:rows[0][k] for k in ("id","total_price_krw","status")},"charged":False})
    except (ValidationError,HTTPException):
        return account_error(422,"식단이 변경되었습니다. 장바구니를 다시 구성해 주세요.","Meal availability changed. Rebuild your cart.")
    except Exception:
        return account_error(503,"주문 저장을 확인하지 못했습니다. 같은 요청으로 다시 시도하세요.","Could not confirm order storage; retry the same request.")


@router.get("/account/admin/orders")
def admin_orders(request: Request):
    if not cloud_enabled():
        return cart_response({"ok":True,"enabled":False,"orders":[]})
    member=current_member(request)
    if not member: return account_error(401,"로그인이 필요합니다.","Please sign in.")
    if member["role"]!="admin": return account_error(403,"관리자 권한이 필요합니다.","Administrator only.")
    try:
        rows=get_client().table("hansang_orders").select("id,created_at,status,quantity,total_price_krw,start_date,meals").order("created_at",desc=True).limit(100).execute().data
        return cart_response({"ok":True,"enabled":True,"orders":rows})
    except Exception:
        return account_error(503,"주문 DB 연결을 확인해 주세요.","Order database unavailable.")


@router.get("/login", response_class=HTMLResponse)
@router.get("/signup", response_class=HTMLResponse)
@router.get("/my-page", response_class=HTMLResponse)
@router.get("/admin", response_class=HTMLResponse)
def account_page(request: Request, lang: str = "ko"):
    locale = "en" if lang == "en" else "ko"
    en = locale == "en"
    copy = COPY[locale]
    path = request.scope["route"].path
    if path == "/admin" and not ADMIN_PAGE_ENABLED:
        return RedirectResponse(f"/?lang={locale}", status_code=303, headers={"Cache-Control":"no-store"})
    section = {"/login": "login", "/signup": "signup", "/my-page": "my_page", "/admin": "admin_page"}[path]
    heading = escape(copy[section])
    member = current_member(request)
    if path == "/my-page" and not member:
        next_path="taste" if path=="/my-page" and request.query_params.get("taste")=="1" else path
        return RedirectResponse(f"/login?lang={locale}&next={next_path}",status_code=303,headers={"Cache-Control":"no-store"})
    logout = f'<button class="order-button" id="member-logout" type="button">{"Sign out" if en else "로그아웃"}</button>'
    status_code=200
    if section == "admin_page":
        demo = request.query_params.get("demo") == "1" or not member or member["role"] != "admin"
        if demo:
            notice = "Assignment demo: sample data only. No sign-in required. Changes never reach Supabase." if en else "과제 제출용 관리자 체험 화면입니다. 로그인 없이 이용하며, 변경 내용은 실제 Supabase에 반영되지 않습니다."
            demo_label = "Demo members" if en else "예시 회원 수"
            products = "Sample products" if en else "예시 상품"
            posts = "Sample posts" if en else "예시 게시글"
            orders = "Sample orders" if en else "예시 주문"
            demo_link = "Sign in as real administrator" if en else "실제 관리자 로그인"
            reset = "Reset demo data" if en else "예시 데이터 초기화"
            sample_orders = demo_orders(locale)
            sample_json = escape(json.dumps(sample_orders, ensure_ascii=False), quote=True)
            content = f'<div id="admin-dashboard" data-mode="demo" data-demo-orders="{sample_json}"><div class="admin-metrics"><section class="cart-box"><small>{demo_label}</small><strong>30</strong></section><section class="cart-box"><small>{products}</small><strong id="admin-item-count">—</strong></section><section class="cart-box"><small>{posts}</small><strong id="admin-board-count">—</strong></section><section class="cart-box"><small>{orders}</small><strong>{len(sample_orders)}</strong></section></div>{sample_popularity_chart(admin=True)}<p class="demo-note">{"Use only fictional data. Saved in this browser tab." if en else "실제 개인정보는 입력하지 마세요. 예시 정보만 이 브라우저 탭에 저장합니다."}</p><p><button class="add" type="button" id="admin-demo-reset">{reset}</button> <a class="order-button" href="/login?lang={locale}&amp;next=/admin">{demo_link}</a></p><div class="admin-panels" id="admin-panels"></div></div>'
        else:
            notice = "Manage Hansang test data. No real payment or delivery." if en else "한상 관리자 전용 화면입니다. 실제 결제·배송은 연결하지 않았습니다."
            if cloud_enabled():
                try:
                    count=get_client().table("hansang_profiles").select("id",count="exact",head=True).eq("role","member").execute().count
                except Exception: count="—"
            else:
                with member_db() as db:
                    count=db.execute("SELECT COUNT(*) FROM members WHERE role='member'").fetchone()[0]
            label = "Registered members" if en else "가입 회원 수"
            products = "Product records" if en else "등록 상품"
            posts = "Board records" if en else "게시글"
            pending = ("Test requests" if en else "테스트 주문") if cloud_enabled() else ("Not connected" if en else "연동 준비 중")
            orders = "Orders" if en else "주문 관리"
            content = f'<div id="admin-dashboard" data-mode="live"><div class="admin-metrics"><section class="cart-box"><small>{label}</small><strong>{count}</strong></section><section class="cart-box"><small>{products}</small><strong id="admin-item-count">—</strong></section><section class="cart-box"><small>{posts}</small><strong id="admin-board-count">—</strong></section><section class="cart-box"><small>{orders}</small><strong class="admin-pending">{pending}</strong></section></div><div class="admin-panels" id="admin-panels"></div></div>' + logout
    elif section == "my_page":
        notice = "Your member profile" if en else "가입하신 회원 정보를 확인할 수 있어요."
        labels = ("Username","Name","Address","Phone") if en else ("아이디","이름","주소","전화번호")
        content='<section class="cart-box member-profile">'+''.join(f'<p><strong>{label}</strong> {escape(member[key] or "")}</p>' for label,key in zip(labels,("username","full_name","address","phone")))+'</section>'
        content += f'<section class="cart-box member-profile member-taste" id="member-taste" aria-labelledby="member-taste-title"><h2 id="member-taste-title">{"My meal preferences" if en else "나의 식단 취향"}</h2><p>{"Chat with Hansangbot to register your favorite meals." if en else "한상봇과 대화하며 나에게 맞는 식단 취향을 등록해 보세요."}</p><div id="my-design-panel"><p id="my-design-status" role="status" aria-live="polite"></p></div></section>'
        cart_title="Cart" if en else "장바구니"
        checkout_title="Payment preview" if en else "결제"
        content += f'<section class="cart-box member-cart"><h2>{cart_title}</h2><div id="member-cart" role="status">{"Loading…" if en else "장바구니 불러오는 중…"}</div></section>'
        content += f'<section class="cart-box member-orders"><h2>{"Order history" if en else "테스트 주문 내역"}</h2><div id="member-orders" role="status"></div></section>'
        content += f'<section class="cart-box member-checkout"><h2>{checkout_title}</h2><div id="member-checkout"><p>{"No actual payment is processed." if en else "실제 결제는 진행되지 않습니다."}</p></div></section>'+logout
        if ADMIN_PAGE_ENABLED and member["role"] == "admin":
            content += f'<p><a class="order-button" href="/admin?lang={locale}">{"Administrator dashboard" if en else "관리자페이지"}</a></p>'
    else:
        signup = section == "signup"
        notice = ("Local test service. Use test information, not actual personal details." if en else "로컬 실습 서비스입니다. 실제 개인정보 대신 테스트 정보를 사용해 주세요.") if signup else ("Sign in with your Hansang username." if en else "한상 회원 아이디로 로그인해 주세요.")
        if ADMIN_PAGE_ENABLED and path == "/login" and request.query_params.get("next")=="/admin":
            notice = "Please sign in with an administrator account." if en else "관리자 계정으로 로그인해 주세요."
        extra = ""
        if signup:
            for key,label,autocomplete,kind,maxlen in (
                ("full_name","Name" if en else "이름","name","text",80),
                ("address","Address" if en else "주소","street-address","text",240),
                ("phone","Phone" if en else "전화번호","tel","tel",25),
            ):
                extra += f'<label>{label}<input name="{key}" type="{kind}" autocomplete="{autocomplete}" maxlength="{maxlen}" required></label>'
            extra += f'<label><input type="checkbox" name="consent" required> {"I understand that test records are saved locally." if en else "테스트 회원정보가 이 컴퓨터에 저장되는 것을 확인했습니다."}</label>'
        if cloud_enabled():
            notice = ("Test service. Use test information. Confirm your email before signing in." if en else "실습용 서비스입니다. 테스트 정보를 사용하고 가입 이메일 인증 후 로그인하세요.") if signup else ("Sign in with your verified email." if en else "인증한 이메일로 로그인해 주세요.")
            extra=extra.replace("I understand that test records are saved locally.","Test records are saved in Supabase.").replace("테스트 회원정보가 이 컴퓨터에 저장되는 것을 확인했습니다.","테스트 회원정보가 Supabase에 저장되는 것을 확인했습니다.")
        identity = (f'<label>{"Email" if en else "이메일"}<input type="email" name="email" required autocomplete="email" maxlength="254"></label>' if cloud_enabled() else "")
        if not cloud_enabled() or signup:
            identity += f'<label>{"Username" if en else "아이디"}<input type="text" name="username" required autocomplete="username" minlength="3" maxlength="32"></label>'
        autocomplete = "new-password" if signup else "current-password"
        minimum = ' minlength="10"' if signup else ""
        content = (
            f'<form class="account-form" method="post" action="/account/{section}" data-endpoint="/account/{section}">'
            f'{identity}'
            f'<label>{"Password" if en else "비밀번호"}<input type="password" name="password" required autocomplete="{autocomplete}" maxlength="128"{minimum}></label>'
            f'{extra}<button class="order-button" type="submit">{heading}</button>'
            f'<p id="account-status" role="status" hidden></p></form>'
        )
    current = ' aria-current="page"'
    response=fresh_store_response(Template((WEB_ROOT / "account.html").read_text(encoding="utf-8")).substitute(
        {key: escape(value) for key, value in copy.items()},
        heading=heading, notice=escape(notice), path=path, content=content, account_nav_label=heading if path=="/admin" else escape(copy["my_page"]), account_nav_href=("/admin" if path=="/admin" else "/my-page"),
        ko_current=current if locale == "ko" else "",
        en_current=current if locale == "en" else "",
    ))
    response.status_code=status_code
    return response


@router.get("/chat", response_class=HTMLResponse)
def chat():
    return render_page("/chat", "AI 채팅", "chat.html")


@router.get("/boards", response_class=HTMLResponse)
def boards():
    return render_page("/boards", "게시판", "boards.html")


@router.get("/items", response_class=HTMLResponse)
def items():
    return render_page("/items", "아이템", "items.html")
