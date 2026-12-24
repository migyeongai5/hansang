# 한상 (HANSANG)

> 당신의 한 끼는 소중합니다. | 1인 밀키트 전문 서비스

혼자 식사하는 고객을 위한 맞춤 식단 추천·밀키트 쇼핑 웹 애플리케이션입니다. 매일 무엇을 먹을지 고민하는 1인 가구를 대상으로, 식단 추천부터 메뉴 선택·장바구니·주문까지 하나의 화면 흐름으로 연결하는 것이 프로젝트 목표입니다.

- [배포 사이트](https://hansang.onrender.com/) · [관리자 체험](https://hansang.onrender.com/admin?demo=1)
- 개발 기준: 2026-12-24 | 과제용 MVP

## 메인 화면

![한상 메인 화면 — 새해 특가, 한상봇 검색창, 일주일 메뉴](screenshots/hansang-home-screen.png)

### AI Chat (한상봇 식단 상담)

![한상봇 AI 상담 검색창](screenshots/hansang-aichat-screen.png)

검색창에 "연어와 채소가 들어간 저녁 식단"처럼 원하는 한 끼를 입력하면 OpenAI가 카탈로그를 바탕으로 메뉴를 추천합니다. 답변은 홈 화면에 직접 표시됩니다.

### 밀키트 담기 화면

![밀키트 담기 — 새해 특가 상품, 떡국 개별 상품과 3종 세트](screenshots/hansang-shopping-screen.png)

상품별 담기 버튼이나 3종 세트 담기를 눌러 원하는 밀키트를 선택하고, 선택 수량과 금액을 확인합니다.

### 관리자 페이지 (CRUD 및 구매순위)

![관리자 — 구매순위 분석, 상품·게시판 CRUD, 테스트 주문 조회](screenshots/hansang-admin-screen.png)

- **C (Create):** 새 상품·게시글 등록
- **R (Read):** 상품·게시글 목록과 주문 내역 조회
- **U (Update):** 상품·게시글 정보 수정
- **D (Delete):** 상품·게시글 삭제

구매순위는 가상 주문 100건을 집계하며, 비로그인 관리자 체험의 CRUD는 실제 DB에 저장되지 않습니다. 실제 관리자 권한이 있는 경우에만 상품·게시글 데이터를 변경할 수 있습니다.

## 주요 기능

| 기능 | 구현 내용 |
|---|---|
| AI 식단 상담 | 홈 검색창에 원하는 메뉴나 식단을 입력하면 OpenAI GPT-4.1-mini가 카탈로그 기반으로 추천합니다. 팝업 없이 답변과 추천 메뉴를 표시합니다. |
| 일주일 식단 | 월~일 아침·점심·저녁 식단을 확인하고 원하는 메뉴만 선택하거나 교체합니다. PC·모바일 반응형 화면을 지원합니다. |
| 밀키트 쇼핑 | 개별 밀키트와 떡국 3종 세트를 선택하고 장바구니에서 수량·최종 금액을 확인합니다. |
| 지점 찾기 | 강남·강서·강북·강동 4개 예시 지점과 카카오맵을 연결해 선택 지점의 위치를 표시합니다. |
| 회원·게시판 | 회원가입, 로그인, 마이페이지, 식단 취향, 테스트 주문 내역, 공지·후기·레시피를 제공합니다. |
| 인기 메뉴·관리자 | 가상 주문 100건으로 전체 TOP 5·연령대별 TOP 3을 시각화합니다. 관리자 상품·게시글 등록·조회·수정·삭제(CRUD)와 주문 조회를 구현했습니다. |

### 고객 이용 흐름

홈 검색창 또는 월~일 메뉴 → 메뉴 추천 → 식단 선택·교체 → 장바구니 → 로그인 및 주문 전 금액 확인 → 테스트 주문 내역 저장

### 상품 및 가격 정책

- 일반 밀키트: 1인분 10,000원 / 기존 새해 특가 3종: 각 9,000원(10% 할인)
- 소고기·사골·매생이 굴 떡국: 각 10,000원 / 3종 세트 30,000원
- 전 상품 무료배송 정책. 주문 시 서버에서 선택한 상품만 합산하고 할인 여부를 재검증합니다.
- 예: 특가 2개 + 일반 1개 = 28,000원, 배송비 0원

## 기술 스택 및 구조

| 구분 | 기술 |
|---|---|
| 프론트엔드 | HTML · CSS · JavaScript (반응형) |
| 백엔드 | Python 3.12 · FastAPI · Pydantic · Uvicorn |
| 데이터베이스 | Supabase(PostgreSQL/Auth), SQLite(로컬 테스트) |
| 외부 API | OpenAI · Kakao Maps |
| 배포 및 검증 | GitHub · Render · Swagger UI · unittest |

```text
src/app/    웹 화면 및 API
src/api/    DB·AI 연결
src/db/     데이터 처리
src/model/  데이터 모델
src/web/    HTML·CSS·JS·이미지
src/test/   자동 테스트
sql/        schema.sql (DB 스키마)
screenshots/ 문서용 화면 캡처 4장
```

## 시스템 구조

브라우저(HTML·CSS·JavaScript) → FastAPI → Supabase(PostgreSQL/Auth)

FastAPI는 OpenAI API를 호출하여 식단을 추천하고, 브라우저는 Kakao Maps JavaScript SDK로 지도 위치를 표시합니다.

| 주요 데이터 | 저장 내용 |
|---|---|
| aichat | 기존 AI 기록 API (홈 검색 상담은 저장하지 않음) |
| item | 상품명, 가격, 메뉴 규격(spec), 판매 상태 |
| board | 공지, 후기, 레시피 |
| hansang_profiles | 회원 정보, 권한, 취향, 장바구니 |
| hansang_orders | 선택 메뉴, 주문 수량, 주문 금액, 테스트 주문 상태 |

### 사용한 SQL문

Supabase의 PostgreSQL에서 사용하는 SQL을 현재 기능 기준으로 정리했다.

| SQL 명령 | 사용 목적 |
|---|---|
| CREATE TABLE | AI 기록, 게시판, 상품, 도매 문의, 테스트 주문 구조 생성 |
| ALTER TABLE · ADD COLUMN | 기존 회원 프로필에 취향·장바구니 JSON 컬럼 추가 |
| PRIMARY KEY · REFERENCES | 행 식별 및 회원과 주문 연결 |
| CHECK | 게시판 분류, 상품 JSON 규격, 주문 수량·가격 검증 |
| CREATE INDEX | 회원별 최신 주문 조회 |
| ENABLE ROW LEVEL SECURITY · GRANT · REVOKE | 데이터 접근 권한 설정 |
| INSERT · ON CONFLICT DO NOTHING | 떡국 밀키트 3종 추가 및 기존 상품 보존 |
| BEGIN · COMMIT · NOTIFY | 주문 관련 변경을 묶고 API 스키마 갱신 |

현재 주문은 `hansang_orders`에 저장하며 과거 월간 식단 요청 SQL은 제거했다. 도매 문의용 `order`는 별도 API에서 사용하는 구조이다. `hansang_profiles`는 기존 Supabase Auth와 연결되어 있어야 한다.

**운영 DB에는 이미 적용되어 있으므로 아래 SQL을 다시 실행할 필요가 없다.** 현재 파일은 기존 회원 프로필과 설정을 전제로 하는 스키마이며 신규 Supabase 프로젝트의 완전한 설치 스크립트는 아니다.

<details>
<summary>정리된 SQL 전체 보기 (75줄)</summary>

```sql
create table if not exists public.aichat (
    id uuid primary key default gen_random_uuid(),
    user_id text,
    question text,
    answer text,
    model text,
    created_at timestamptz default now()
);

create table if not exists public.board (
    id text primary key,
    title text,
    content text,
    category text constraint board_category_valid
        check (category in ('NOTICE', 'REVIEW', 'RECIPE')),
    created_at timestamptz default now()
);

create table if not exists public.item (
    id text primary key,
    name text,
    price integer,
    rate numeric(5, 2),
    spec jsonb constraint item_spec_is_object
        check (spec is null or jsonb_typeof(spec) = 'object'),
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

create table if not exists public."order" (
    id uuid primary key,
    order_type text not null default 'WHOLESALE' check (order_type = 'WHOLESALE'),
    status text not null default 'REQUESTED' check (status in ('REQUESTED', 'CONTACTED', 'CLOSED')),
    product_id text not null,
    requested_boxes integer not null check (requested_boxes between 1 and 1000000),
    destination_country text not null,
    company_name text not null,
    business_email text not null,
    confirmed_at timestamptz not null default now()
);
alter table public."order" enable row level security;
revoke all on table public."order" from anon, authenticated;
grant insert on table public."order" to service_role;

begin;
alter table public.hansang_profiles
    add column if not exists preference_json jsonb,
    add column if not exists cart_json jsonb;
create table if not exists public.hansang_orders (
    id uuid primary key,
    customer_id uuid not null references public.hansang_profiles(id),
    quantity integer not null check (quantity between 1 and 21),
    total_price_krw integer not null,
    start_date date not null,
    meals jsonb not null check (jsonb_typeof(meals) = 'array' and jsonb_array_length(meals) = quantity),
    constraint hansang_orders_total_price_krw_check check (total_price_krw = quantity * 10000 - 1000 * jsonb_array_length(jsonb_path_query_array(meals, '$[*] ? (@.sale_percent == 10 && (@.id == "bibimbap-bowl" || @.id == "chicken-bowl" || @.id == "salmon-rice"))'))),
    status text not null default 'TEST_REQUESTED' check (status = 'TEST_REQUESTED'),
    created_at timestamptz not null default now()
);
create index if not exists hansang_orders_customer_created_idx on public.hansang_orders(customer_id, created_at desc);
alter table public.hansang_orders enable row level security;
revoke all on table public.hansang_orders from anon, authenticated;
grant select, insert on table public.hansang_orders to service_role;
alter table public.hansang_profiles enable row level security;
revoke all on table public.hansang_profiles from anon, authenticated;
grant select on table public.hansang_profiles to authenticated;
grant select, insert, update on table public.hansang_profiles to service_role;
commit;
notify pgrst, 'reload schema';

insert into public.item (id,name,price,rate,spec) values
 ('tteokguk-beef','소고기 떡국 밀키트',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast","lunch","dinner"],"name_en":"Beef rice cake soup meal kit"}'::jsonb),
 ('tteokguk-sagol','사골 떡국 밀키트',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast","lunch","dinner"],"name_en":"Beef bone broth rice cake soup meal kit"}'::jsonb),
 ('tteokguk-oyster','매생이 굴 떡국 밀키트',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast","lunch","dinner"],"name_en":"Seaweed and oyster rice cake soup meal kit"}'::jsonb)
on conflict (id) do nothing;
```

</details>

[SQL 원본 파일](sql/schema.sql)

### 주요 REST API

| 메서드·경로 | 역할 |
|---|---|
| GET /item/meal-plan/catalog | 상품 카탈로그 조회 |
| POST /item/meal-plan/preview | 주간 식단 및 가격 계산 |
| POST /aichat/home | AI 식단 상담 |
| GET/POST /account/cart | 로그인 회원 장바구니 조회·저장 |
| POST /account/checkout-preview | 주문 전 금액 검증 |
| GET/POST /account/orders | 테스트 주문 조회·등록 |
| GET /account/admin/orders | 관리자 주문 조회 |

## 로컬 실행 (Windows)

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn src.app.main:app --host 127.0.0.1 --port 8015
```

- 홈: http://127.0.0.1:8015/ · Swagger: http://127.0.0.1:8015/docs
- `.env.example`을 참고해 `.env` 및 Render 환경변수를 설정합니다.
  - OpenAI: `OPENAI_API_KEY`, `OPENAI_MODEL`
  - Supabase: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PUBLISHABLE_KEY`
  - DB 연동: `HANSANG_DB_CATALOG_ENABLED`, `HANSANG_CLOUD_ENABLED`
  - 카카오맵: `KAKAO_MAP_JS_KEY` (로컬·Render 도메인과 함께 등록)
- 비밀 키는 서버 환경변수로만 관리하며 GitHub에 올리지 않습니다.
- Render 시작 명령: `python -m uvicorn src.app.main:app --host 0.0.0.0 --port $PORT`

## 검증 및 운영 범위

```powershell
$env:HANSANG_CLOUD_ENABLED='false'
$env:HANSANG_DB_CATALOG_ENABLED='false'
.\.venv\Scripts\python.exe -B -m unittest src.test.test_crud -q
```

로컬 테스트는 외부 서비스 없이 실행되며 상품 가격, 할인, 메뉴 선택, 주문 금액, 접근 권한을 확인합니다.

- 자동 테스트 28건 통과 (2026-12-24)
- Supabase 카탈로그와 가격 계산, 떡국 세트 담기, Render 배포 검증
- 실결제·실배송 미연동. 관리자 체험·인기 통계·지점 주소는 과제용 예시이며 실제 주문·고객 데이터와 분리합니다.
- 음식·라이프스타일·후기 사진은 AI 제작 참고 이미지입니다.

[프론트엔드 계획서](frontend_plan.md) · [백엔드 계획서](backend_plan.md) · [DB 스키마](sql/schema.sql)
