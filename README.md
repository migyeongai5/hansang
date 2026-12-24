# 한상 (HANSANG) — 1인분 맞춤 한식 밀키트

> 당신의 한 끼는 소중합니다.

한상은 국내 1인 가구를 위한 한식 밀키트 웹 서비스 MVP입니다. 원하는 식단을 설계하고, 아침·점심·저녁 메뉴를 직접 선택하여 장바구니와 주문 금액을 확인할 수 있습니다.

**현재 단계: 교육·포트폴리오용 시제품 (2026-12-23).** 실제 결제·배송·주문 저장은 아직 연결하지 않았습니다. 예시 후기, 인기 차트, 영양 정보 및 예정 지점은 실제 판매 실적 또는 운영 데이터가 아닙니다.

- GitHub: [migyeongai5/hansang](https://github.com/migyeongai5/hansang)
- 로컬 실행: [한국어 홈](http://127.0.0.1:8015/?lang=ko) / [영어 홈](http://127.0.0.1:8015/?lang=en)
- Render: 최신 배포 상태는 별도 확인. 이 문서 수정은 배포를 실행하지 않습니다.

## 1. 주요 기능

| 기능 | 구현 내용 |
|---|---|
| 홈 | 한상 브랜드, 주간 식단 사진, 한상봇, 가격/배송 안내 |
| 서울 지점 | 강남·강서·강북·강동 예정 지점, 카카오맵 지역 검색 |
| 나의 설계 | 자유 문장 입력, 카탈로그 기반 추천 3개 |
| 밀키트 담기 | 7일 식단 1~3끼, 메뉴 교체, 체크한 메뉴만 합산 |
| 한상봇 | 다섯 종류 문의와 직접 질문, 한영 안내 (규칙 기반) |
| 회원 | 가입·로그인·로그아웃, 취향 등록, 마이페이지, 회원별 카트 |
| 게시판 | 공지·예시 구매 후기·레시피 |
| 가격 | 개당 10,000원 고정, 수량 할인 없음, 무료배송 |

가격 예: 1개 10,000원 / 7개 70,000원 / 21개 210,000원. 서버에서 선택 수량을 검증하고 가격을 다시 계산합니다.

## 2. 기술 스택 및 구성

- Frontend: HTML/CSS/JavaScript, FastAPI 템플릿, 반응형 디자인
- Backend: Python 3.12, FastAPI, Uvicorn, Pydantic
- DB: 로컬 SQLite(회원·세션·취향·카트), Supabase/PostgreSQL(기존 상품·게시판·상담)
- AI: OpenAI/Gemini 연동 모듈. 현재 식단 추천은 규칙 기반, 구형 AI 채팅 API는 보안상 비활성화.
- Git/GitHub, VS Code, Swagger UI, unittest, Render.

```text
hansang/
├── README.md
├── frontend_plan.md
├── backend_plan.md
├── PROJECT_REVIEW.md
├── setup.md
├── requirements.txt
├── sql/schema.sql
└── src/
    ├── app/main.py          FastAPI 진입점
    ├── app/web.py           화면 및 회원·장바구니 API
    ├── app/item_app.py      상품 CRUD와 식단/가격
    ├── app/board_app.py     게시판 CRUD
    ├── app/aichat_app.py    상담 및 상품 사양
    ├── app/errors.py       오류 처리 및 권한 검사
    ├── app/store_locale.py  한국어/영어 문구
    ├── api/                외부 DB·AI 연결
    ├── db/                 데이터 CRUD
    ├── model/              Pydantic 모델
    ├── test/test_crud.py    자동 테스트
    └── web/                HTML 및 assets (CSS, JS, 이미지)
```

## 3. 설치 및 Windows 실행

VS Code에서 hansang 프로젝트 폴더를 열고 터미널에서 실행합니다. 기존 .venv가 있다면 생성은 생략합니다.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -B -m uvicorn src.app.main:app --host 127.0.0.1 --port 8015
```

서버가 이미 실행 중이면 중복 실행하지 않습니다. 직접 시작한 터미널을 중지하려면 Ctrl+C를 누릅니다.

### 환경변수

.env 파일에는 SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 등 필요한 서버 설정을 넣습니다. AI 연동에 필요한 GEMINI_API_KEY, OPENAI_API_KEY는 사용 시에만 준비합니다. 키·회원 정보·실제 DB 파일을 GitHub에 올리거나 프론트엔드에 노출하지 않습니다.

### 로컬 주소

| 화면 | 경로 |
|---|---|
| 홈 | http://127.0.0.1:8015/?lang=ko |
| 나의 설계 | http://127.0.0.1:8015/#my-design |
| AI 상담 | http://127.0.0.1:8015/#phone-assistant |
| 밀키트 담기 | http://127.0.0.1:8015/#meal-plan |
| 게시판 | http://127.0.0.1:8015/#community |
| Swagger | http://127.0.0.1:8015/docs |
| 상태 확인 | http://127.0.0.1:8015/health |

## 4. API와 권한

- GET /health — 서버 상태
- GET /item/meal-plan/catalog — 공개 카탈로그
- POST /item/meal-plan/preview — 선택 메뉴와 고정 단가 계산
- POST /item/meal-plan/request-preview — 포장/요청 미리보기 (저장·결제 없음)
- POST /account/signup, /account/login, /account/logout — 계정
- GET/POST /account/preferences, /account/cart — 본인 취향·카트
- POST /account/cart/remove, /account/checkout-preview — 카트 삭제 및 결제 예정 금액
- GET /item/getall, /board/getall 및 상세 — 공개 조회
- 상품·게시판 등록/수정/삭제: 관리자 세션 필요 (비회원 401, 일반 회원 403).
- POST /aichat/ — 구형 상담 API 410, 이용 중지. 현재 한상봇 및 상품 사양/지원 기능 유지.

## 5. DB 및 보안

SQLite 회원 인증은 테스트 환경에서 작동하며 비밀번호는 PBKDF2 해시로 저장됩니다. HttpOnly·SameSite 세션을 사용하고 다른 회원의 취향/카트에 접근하지 못하도록 검사합니다.

Supabase REST 점검 결과(2026-12-23): item·board·aichat HTTP 200. order·meal_plan_request는 HTTP 404 PGRST205(스키마 캐시에서 확인되지 않음).
기존 order는 도매 문의용이며 meal_plan_request는 구형 할인 정책입니다. 현재 sql/schema.sql 전체를 실행하지 마세요. 국내 주문용 orders/order_items와 회원 인증 방식 확정 후 별도 검토·승인하여 DB에 반영해야 합니다.

## 6. 자동 테스트

```powershell
.\.venv\Scripts\python.exe -B -m unittest -v src.test.test_crud
```

개발 환경에서 실행합니다. 2026-12-23: 실제 Supabase/LLM 호출을 차단하고 임시 회원 DB를 사용해 **18개 모두 통과**했습니다.
- 고정 단가와 수량별 가격, 무료배송, 포장 수량
- 잘못된 식단 요청 검증, 상품 사양/게시판 분류
- 관리자/일반 회원/비회원 권한 및 교차 출처 검사
- 구형 채팅의 이력 조회·저장 차단

로컬 홈/카탈로그 HTTP 200, 선택 7개 가격 70,000원 확인.

## 7. 배포 및 다음 단계

1. 로컬 변경 검토: git status, git diff. API 키·DB 파일이 커밋 대상이 아닌지 확인.
2. GitHub에 검토한 변경만 반영. Push 거부 시 강제 Push 대신 원격과 로컬 이력을 비교.
3. Render 환경변수, 영속 DB 및 권한 검사, 테스트 환경 확인 후 배포.
4. Supabase 회원·주문 연동, 실제 주문 저장/조회, 관리자 기능 보완.
5. 실제 결제·배송, 개인정보·영양/식품 정보 검토 후 운영 전환.

배포 설정 참고: Build Command: pip install -r requirements.txt; Start Command: python -m uvicorn src.app.main:app --host 0.0.0.0 --port $PORT; Health Check: /health.
현재 파일 수정은 원격 DB 마이그레이션 또는 배포를 실행하지 않습니다.

## 8. 개발 문서

- [프론트엔드 계획](frontend_plan.md)
- [백엔드 계획](backend_plan.md)
- [설치 가이드](setup.md) (이전 포트가 표시될 경우 README의 현재 포트 8015 우선)
- [기존 스키마 참고](sql/schema.sql)
- [이전 점검 보고](PROJECT_REVIEW.md) (최신 결과는 README 우선)

기존 코드와 디렉터리 구조를 유지하며 새 파일·디렉터리 생성 또는 원격 DB 변경은 별도 승인을 받습니다.


### 관리자 화면과 스키마 추가 점검 (2026-12-23)
- /admin: 비회원 로그인 이동, 일반회원 403, 관리자 전용 상품·게시판 CRUD와 회원 수 카드. 실제 관리자 계정은 별도 승인 후 지정.
- 기존 item/board 기본 필드 200. item.spec 및 board.category는 각각 400(42703, 컬럼 없음), order와 meal_plan_request는 404. 원격 SQL과 실제 데이터 변경 없음.
- 관리자 상품 DB와 고객 식단 카탈로그는 아직 분리되어 있으며 주문·결제·배송은 미연결. 관리자 테스트 포함 18개 통과.

## 2026-12-24 관리자 Supabase 연동
- 관리자 상품 등록·수정에서 `item.spec`(JSON 객체, 선택), 게시판에서 `board.category`(NOTICE/REVIEW/RECIPE, 선택) 저장 지원.
- 관리자 화면은 서버를 호출하며 Supabase 비밀 키는 브라우저에 노출하지 않음.
- ymk는 현재 로컬 SQLite 관리자. Supabase Auth 회원 이전, 고객용 식단 카탈로그와 주문·결제·배송 연동은 별도 작업.

## 2026-12-24 고객 식단 및 테스트 주문 연동
- Supabase item에 기존 21개 식단 등록. 관리자 공개 여부·식사 시간대·한/영 메뉴명 관리. 고객 식단 API는 HANSANG_DB_CATALOG_ENABLED=true일 때 공개 상태·10,000원 상품만 조회.
- HANSANG_CLOUD_ENABLED=true에서 이메일 기반 Supabase Auth 로그인, hansang_profiles의 장바구니/취향, hansang_orders의 미결제 테스트 주문 저장 및 소유자/관리자 조회. 주문 수량과 10,000원 단가는 서버에서 재계산. 실제 결제와 배송 없음.
- 기존 회원은 SQLite에 보존. Auth 회원과 역할을 자동 이전하지 않음. Render에서 새 Supabase URL/secret key/publishable key 설정, sql/schema.sql 마지막 HANSANG CLOUD CHECKOUT 블록만 SQL Editor에서 실행, Auth 관리자 이메일 및 프로필 확인 후 클라우드 플래그 활성화.
- sql/schema.sql의 과거 수출용/할인 주문 블록은 실행하지 않음.

## 2026-12-24 과제 제출용 관리자 체험 모드
- `/admin`에 로그인하지 않은 이용자 또는 일반 회원은 예시 관리자 화면을 이용할 수 있다. 로그인한 관리자는 실제 Supabase 관리자 화면을 이용하며 `?demo=1`로 예시 모드도 열 수 있다.
- 예시 모드의 상품·게시판 CRUD는 이 브라우저 탭의 sessionStorage에만 저장한다. 예시 회원 수와 테스트 주문은 합성 데이터이며 실제 Supabase API를 호출하지 않는다. 실제 회원, 주문, CRUD 권한 및 RLS는 기존대로 보호한다.
- 메인 상단 오른쪽 관리자 페이지 탭을 추가했다. 과제 평가자는 인증 없이 시연하며 실제 결제·배송은 연결하지 않는다.

- 2026-12-24: 메인 홈 옆 지점찾기 탭으로 서울 4개 예정 지점을 별도 화면에 표시한다. 카카오맵 공식 퍼가기 지도와 선택 지역 검색 URL을 이용하며, 상세 주소와 SDK 앱키 없이는 마커를 실제 점포 위치로 표시하지 않는다. 연령대별 인기 메뉴는 10대~60대+ TOP 3 및 전체 합산 TOP 5의 시연용 예시 데이터로 표시한다.

- 관리자 과제 시연은 합성 주문 100건·가상 회원 30명, 주문 검색·연령 필터·10건씩 페이지 표시를 제공한다. 고객 인기 차트는 동일한 가상 주문에서 메뉴별 주문 건수를 집계한다. 실제 Supabase에는 저장하지 않는다.

- 지점찾기 주소는 과제용으로 강남구 학동로 426, 강서구 화곡로 302, 강북구 도봉로89길 13, 강동구 성내로 25(구청 소재지 참고)를 사용한다. 실제 한상 매장이 아님을 표시한다. 카카오맵 주소 검색 링크는 키 없이 작동한다. 지도 내 4개 마커·선택 위치 이동은 유효한 `KAKAO_MAP_JS_KEY`(JavaScript 플랫폼 키) 및 등록 도메인이 있을 때 SDK로 활성화하며, 키가 없으면 기존 퍼가기 지도로 표시한다. 도메인: `http://127.0.0.1:8015`, `https://hansang.onrender.com`. 메인 왼쪽은 한상봇만 중앙에 남기고 우측 일주일 메뉴를 유지한다.

- 홈 한상봇 아래 상담 검색창으로 기존 나의 설계 식단 추천을 즉시 시작한다. 중복 입력 없이 기존 상품 카탈로그 추천 결과로 이동한다.

- 홈 가격·메뉴·배송·계정·기타 버튼을 누르면 같은 검색창에 문의 유형이 입력된다. 한상봇 모달은 더 이상 열지 않으며, 문의 답변과 식단 추천 결과 모두 홈에서 확인할 수 있다.
