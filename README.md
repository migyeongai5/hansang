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

[밀키트 담기 화면 보기](https://hansang.onrender.com/?lang=ko#meal-plan)

상품별 담기 버튼을 눌러 원하는 밀키트를 선택하고, 선택 수량과 금액을 확인합니다.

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
| 밀키트 쇼핑 | 개별 밀키트를 선택하고 장바구니에서 수량·최종 금액을 확인합니다. |
| 지점 찾기 | 강남·강서·강북·강동 4개 예시 지점과 카카오맵을 연결해 선택 지점의 위치를 표시합니다. |
| 회원·게시판 | 회원가입, 로그인, 마이페이지, 식단 취향, 테스트 주문 내역, 공지·후기·레시피를 제공합니다. |
| 인기 메뉴·관리자 | 가상 주문 100건으로 전체 TOP 5·연령대별 TOP 3을 시각화합니다. 관리자 상품·게시글 등록·조회·수정·삭제(CRUD)와 주문 조회를 구현했습니다. |

### 고객 이용 흐름

홈 검색창 또는 월~일 메뉴 → 메뉴 추천 → 식단 선택·교체 → 장바구니 → 로그인 및 주문 전 금액 확인 → 테스트 주문 내역 저장

### 상품 및 가격 정책

- 일반 밀키트: 1인분 10,000원 / 기존 새해 특가 3종: 각 9,000원(10% 할인)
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
screenshots/ 문서용 화면 캡처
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

- 실제 SQL: [sql/schema.sql](sql/schema.sql) (54줄)
- 테이블 생성, 회원·주문 연결, 주문 금액 검증, RLS 접근 권한을 정의합니다.
- 기존 Supabase Auth 및 회원 프로필과 연동합니다. 현재 운영 DB에 재실행할 필요는 없습니다.

### 사용한 SQL 유형

| 유형 | 주요 명령 | 활용 목적 |
|---|---|---|
| DDL (데이터 정의어) | `CREATE TABLE`, `ALTER TABLE`, `CREATE INDEX` | 테이블·컬럼 생성 및 주문 조회 인덱스 |
| DQL (데이터 조회어) | `SELECT` | 상품·게시글·회원·주문 조회 |
| DML (데이터 조작어) | `INSERT`, `UPDATE`, `DELETE` | 상품·게시글 CRUD, 회원 정보·장바구니·테스트 주문 저장 |
| DCL (데이터 제어어) | `GRANT`, `REVOKE` | 회원과 서버의 접근 권한 제어 |
| TCL (트랜잭션 제어어) | `BEGIN`, `COMMIT` | 관련 DB 변경을 한 단위로 적용 |

- `PRIMARY KEY`, `REFERENCES`, `CHECK`: 회원·주문 관계와 가격·데이터 무결성 검증
- `JSONB`: 상품 규격, 식단 취향, 장바구니, 선택 메뉴 저장
- 데이터 조회 및 CRUD는 Python의 Supabase SDK를 통해 수행합니다. SQL 파일은 DB 구조 및 권한을 정의합니다.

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
- Supabase 카탈로그와 가격 계산 및 Render 배포 검증
- 실결제·실배송 미연동. 관리자 체험·인기 통계·지점 주소는 과제용 예시이며 실제 주문·고객 데이터와 분리합니다.
- 음식·라이프스타일·후기 사진은 AI 제작 참고 이미지입니다.

[프론트엔드 계획서](frontend_plan.md) · [백엔드 계획서](backend_plan.md) · [DB 스키마](sql/schema.sql)
