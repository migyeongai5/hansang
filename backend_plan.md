# 한상(HANSANG) 백엔드 개발 계획

> 최신 기준: 2026-12-23. 아래 내용이 기존 기록보다 우선한다. 기존 기록은 변경 이력으로 보존한다.

## 1. 목표 및 구조
국내 1인 밀키트 서비스. Python 3.12, FastAPI, Pydantic, REST API, SQLite(회원/세션/취향/카트), Supabase(PostgreSQL: 기존 상품/게시판/상담). 기존 파일 구조를 유지한다.

## 2. 구현 현황
| 영역 | 현재 상태 |
|---|---|
| 상품·게시판 CRUD | 공개 조회, 서버 세션 기반 관리자 등록·수정·삭제만 허용 |
| 회원 인증 | 로컬 SQLite, PBKDF2 해시, HttpOnly/SameSite 세션, 회원별 취향·장바구니 |
| 가격 | 단가 10,000원, 할인 없음, 배송비 0원. 서버가 수량 및 가격 재계산 |
| 식단 | 7일, 하루 1~3끼, 선택 인덱스 중복/범위 검증, 포장 목록 |
| 한상봇 | 카탈로그 규칙 기반 추천, 가격·메뉴·배송 등 상담, 검증된 상품 사양 조회 |
| 구형 AI 채팅 | 임의 사용자 ID로 상담 기록 조회 가능했던 POST /aichat/ 비활성화(410) |
| 주문 | 미리보기만 구현, 실제 주문 생성·결제·배송 미연결 |
| 관리자 화면 | 관리자 세션 전용 대시보드, 기존 상품·게시판 CRUD |

## 3. 확인한 REST API
- GET /health, GET /item/meal-plan/catalog
- POST /item/meal-plan/preview, /item/meal-plan/request-preview, /item/meal-plan/support
- POST /account/signup, /account/login, /account/logout
- GET·POST /account/preferences, /account/cart
- POST /account/cart/remove, /account/checkout-preview
- GET /item/getall, /item/get/{item_id}, /board/getall, /board/get/{board_id}, /board/category/{category}
- POST /item/create, /board/create; PUT /item/modify/{item_id}, /board/modify/{board_id}; DELETE /item/delete/{item_id}, /board/delete/{board_id}: 관리자만.
- POST /aichat/spec 및 /aichat/support: 사양/상담, 실제 주문 생성 없음.
- /aichat/wholesale: 기본 비활성화, 별도 명시적 승인과 스키마 확정 시에만 연결.

## 4. DB 점검 (2026-12-23)
Supabase 현재 프로젝트 REST API 0건 조회 기준:
| 테이블 | 결과 |
|---|---|
| public.item | 200 |
| public.board | 200 |
| public.aichat | 200 |
| public."order" | 404 PGRST205 |
| public.meal_plan_request | 404 PGRST205 |

404는 API 스키마 캐시에서 확인되지 않았다는 뜻이며 실제 테이블 존재 및 노출 여부는 추가 점검 필요.
기존 order는 도매 문의 전용, meal_plan_request는 과거 할인과 UUID 회원 기준으로 설계되었다.
**현재 sql/schema.sql을 통째로 실행하지 않는다.** 새 주문은 orders(주문 헤더), order_items(선택 상품 상세) 설계안으로 검토한다. Supabase Auth 회원 ID와 SQLite 회원 ID 연결 방식을 먼저 결정한다. 원격 DDL은 별도 승인 후 실행하며 기존 데이터 변경이나 회원 이전은 하지 않는다.
RLS 기본 차단 및 서버 전용 권한, 권한별 접근을 테스트한다.

## 5. 테스트와 오류 기록
- 기존 가격 기대값 2개 수정 및 수량 1/6/7/8/21개 경계 추가. 최신 정책: 7개 70,000원, 21개 210,000원.
- 상품·게시판 등록/수정/삭제: 비회원 401, 일반 회원 403, 교차 출처 403, 관리자만 허용. 공개 조회 유지.
- 구형 채팅 410, 기록 조회/저장 및 LLM 호출하지 않음.
- src/test/test_crud.py: **18개 전체 통과**. 원격 Supabase·LLM 호출을 가짜 함수로 대체하고 임시 DB 사용.
- 로컬 /health, 홈, 카탈로그 200 및 7개 선택 금액 70,000원 확인.
- GitHub push 및 Render 배포는 별도 승인 및 재검증 필요.

## 6. 우선 순위
1. Supabase 스키마 실제 존재·RLS·권한 확인 및 회원 인증 결정.
2. 신규 국내 주문 스키마 검토/승인, 테스트 DB에서 트랜잭션과 ID 중복 방지 검증.
3. 주문 상세/이력 및 관리자 주문 처리 API 구현, 권한 회귀 테스트.
4. 실제 결제·배송·개인정보 보안과 영속 저장소 검증.
5. README·테스트 업데이트 후 배포 검토.

---



### 관리자 화면과 스키마 추가 점검 (2026-12-23)
- /admin: 비회원 로그인 이동, 일반회원 403, 관리자 전용 상품·게시판 CRUD와 회원 수 카드. 실제 관리자 계정은 별도 승인 후 지정.
- 기존 item/board 기본 필드 200. item.spec 및 board.category는 각각 400(42703, 컬럼 없음), order와 meal_plan_request는 404. 원격 SQL과 실제 데이터 변경 없음.
- 관리자 상품 DB와 고객 식단 카탈로그는 아직 분리되어 있으며 주문·결제·배송은 미연결. 관리자 테스트 포함 18개 통과.
## 과거 개발 계획과 변경 기록 (보존)
아래는 개발 이력이며 이전 5%, 10%, 20% 할인, 구형 AI 채팅, 해외 주문 계획 등 폐지/보류된 내용을 포함한다.

# 한상(Hansang) — Backend 개발 계획

> 상태: 계획서. Windows의 기존 `aichat`에서 `sql/schema.sql`의 현재 테이블 정의를 확인했다. 실제 Supabase 데이터베이스나 배포 서버는 변경하지 않았다.

## 1. 프로젝트 목표
- 현재 한상 밀키트 쇼핑몰을 기반으로 해외 고객이 한국 밀키트를 조회·추천받고 문의할 수 있는 서비스로 개선한다.
- 우선순위는 기존 기능 보존, 고객문의 게시판 추가, Supabase 연결 및 CRUD 실습이다.
- 신규 서비스나 별도 프로젝트로 재개발하지 않는다.

## 2. 공통 개발 원칙
1. 개발 시작 전 현재 파일·디렉토리 및 DB 정의를 확인한다.
2. 기존 코드와 디렉토리 이름·구조는 최대한 유지한다. 변경은 필요한 최소한으로 제한한다.
3. 추가 파일·디렉토리가 필요한 경우 정확한 경로, 목적, 영향 범위를 제시하고 미경님의 승인을 받은 뒤 생성한다.
4. DB 변경은 기존 `sql/`의 스키마 파일에서 시작한다. 실제 파일명이 `schema.spl`인지 `schema.sql`인지 확인 후 원래 이름을 보존한다.
5. DB 작업 전에 현재 SQL과 Supabase의 실제 테이블·컬럼·제약조건·권한 정책을 비교한다. 기존 데이터를 삭제하거나 테이블을 새로 만들지 않는다(필요한 경우 별도 승인).
6. 기존 환경변수 및 API 연결은 그대로 유지하고 비밀값을 깃이나 문서에 기록하지 않는다.
7. 백엔드 기능은 이 계획에 먼저 반영한 뒤 구현한다.

## 3. 사전 확인 (구현 전 필수)
- [x] 실제 파일명 `sql/schema.sql`과 현재 테이블 정의 확인
- [ ] Supabase의 실제 테이블·컬럼·권한 정책과 대조
- [ ] 기존 테이블, PK/FK, 컬럼 타입, 기본값, UNIQUE, RLS 정책 목록 작성
- [x] 기존 `sql/schema.sql`에 `public.aichat`, `public.board`, `public.item` 정의가 존재함을 확인
- [ ] 현재 `src/` 구조, FastAPI 진입점, 앱/DB/API/model 파일 및 호출 방식 확인
- [ ] 상품, 추천, 로그인, 장바구니, 내 계정 기존 기능 및 회귀 테스트 기준 확인

## 4. 데이터베이스 설계

### 확인한 현행 스키마 (2026-12-22, 로컬 `sql/schema.sql` 기준)
| 테이블 | 현재 컬럼 |
|---|---|
| `public.aichat` | `id` uuid PK, `user_id`, `question`, `answer`, `model`, `created_at` |
| `public.board` | `id` text PK (기본값 없음), `title`, `content`, `created_at` |
| `public.item` | `id` text PK, `name`, `price` integer, `rate` numeric(5,2), `created_at`, `updated_at` |

고객문의 등록에 기존 `board.id` 값이 반드시 필요하다. `user_id`, `status`, `reply` 등은 현행 `board` 정의에 없으므로 임의 추가하지 않는다. 먼저 기존 코드의 ID 생성과 권한 정책을 확인하고 필요할 때 최소 변경 SQL을 계획한다. 위는 로컬 SQL 정의이며 실제 Supabase 상태와 동일한지는 아직 확인하지 않았다.

- [ ] `sql/`의 기존 스키마 정의를 먼저 보존하고 필요한 변경만 제안
- [ ] 가능한 경우 기존 `board` 테이블을 고객문의용으로 재사용. 현재 용도 및 필드를 확인 후 결정
- [ ] 문의 제목·내용·작성자 식별자·처리 상태·작성일·관리자 답변의 기존 필드 존재 여부 확인
- [ ] 필드가 없으면 추가 필요성을 설명하고 최소 변경 DDL 작성. 실제 테이블·컬럼 이름을 스키마와 일치시킬 것
- [ ] 샘플 데이터는 기존 행과 구분할 수 있도록 `[테스트]` 표시. 실제 고객 개인정보 사용 금지
- [ ] 스키마 적용 및 샘플 데이터 삽입 전에 대상 Supabase 프로젝트가 맞는지 확인
- [ ] 사용자 본인의 문의만 조회·변경할 수 있게 검증하고 관리자 권한은 서버에서 검사. RLS와 서버 접근권한을 점검

### 고객문의 Mock 데이터 (10건, 삽입 전 실제 컬럼에 맞춰 변환)
| 번호 | 제목 | 문의 내용 |
|---|---|---|
| 1 | 떡볶이 맵기 조절 | 매운맛을 줄이려면 소스 양을 조절해도 되나요? |
| 2 | 냉동 김밥 조리법 | 전자레인지 조리 방법을 안내해 주세요. |
| 3 | 비빔밥 알레르기 | 원재료와 알레르기 표시를 어디서 확인하나요? |
| 4 | 순두부찌개 소비기한 | 개봉 전 보관 방법과 소비기한은 어떻게 확인하나요? |
| 5 | 1인분 추천 | 혼자 먹기 좋은 1인분 상품을 추천해 주세요. |
| 6 | 해외 배송 | 미국에서도 주문할 수 있나요? 배송 가능 지역을 알려주세요. |
| 7 | 냉동 보관 및 배송 | 배송된 냉동 밀키트의 보관 방법이 궁금합니다. |
| 8 | 주문 수량 변경 | 주문 완료 후 상품 수량 변경이 가능한가요? |
| 9 | 결제 및 취소 | 이용 가능한 결제 수단과 주문 취소 방법을 알려주세요. |
| 10 | 단체 주문 | 여러 세트를 주문할 때 견적을 요청할 수 있나요? |

※ 위 내용은 가상 고객의 질문이다. 실제 해외 배송 국가, 안전 보관기준, 관세·통관, 결제 조건은 확인 전 답변이나 사이트에 사실로 표시하지 않는다.

## 5. 구현 순서
1. 스키마 분석 및 최소 변경안 작성 → 필요 시 승인 → Supabase에 적용.
2. 기존 DB 연결 모듈 유지 및 문의 CRUD 구현(기존 파일 재사용 우선).
3. Pydantic 요청/응답 모델 및 검증 구현.
4. FastAPI에 고객 문의 등록·본인 문의 조회, 관리자 조회·답변·상태 변경 연결. 경로와 함수명은 기존 규칙에 맞춘다.
5. Swagger에서 정상·오류·권한 테스트를 수행한 뒤 프런트엔드와 연결한다.
6. 변경 파일 목록 및 테스트 결과를 정리한다. 기존 배포 설정을 유지하고 승인된 변경만 GitHub에 반영한다.

## 6. 테스트 및 완료 기준
- [ ] 기존 상품·AI 추천·로그인·장바구니 기능 동작 유지
- [ ] 가상 문의 10개 확인 및 중복 삽입 방지
- [ ] 문의 작성·조회·관리자 답변 및 상태 변경 테스트
- [ ] 다른 고객 문의 접근 불가, 관리자 권한 없는 접근 거부
- [ ] 필수값 누락, 잘못된 ID, DB 오류 시 적절한 처리
- [ ] GitHub/Render 환경 변수와 실행 명령 변경 여부 확인

## 7. 현재 작업 상태 / 승인 사항
- 현재 계획: 초안 작성 완료.
- 원본 스키마의 테이블 정의 확인 완료; 실제 Supabase 및 전체 소스 확인은 대기 중.
- 실행 SQL, 확정 테이블 목록, 적용할 코드 및 배포: 아직 만들거나 변경하지 않음.
- 새 파일 또는 디렉토리가 필요한 경우 목록을 먼저 제안하고 승인 후 생성한다.


## 8. 1차 백엔드 실습 확정 — 기존 CRUD 재사용 (2026-12-22)

- 현행 `sql/schema.sql`의 `board(id, title, content, created_at)`로 고객문의 Mock 10건을 저장할 수 있으므로 이번 단계는 DDL 변경 및 신규 파일 생성 없이 진행한다.
- 기존 API `/board/getall`, `/board/get/{board_id}`, `/board/create`, `/board/modify/{board_id}`, `/board/delete/{board_id}`를 그대로 사용한다. 기존 `src.test.test_crud` 통과를 확인했다.
- 실제 고객 정보 없이 `[테스트]` 제목과 `hansang-mock-01`~`hansang-mock-10`의 고유 ID를 사용하고 기존 기록은 수정·삭제하지 않는다. 중복 ID가 실제 데이터와 충돌하면 중단한다.
- 로컬 FastAPI를 127.0.0.1에만 실행해 `/health`, `/docs`, OpenAPI 및 샘플 조회를 확인한다. 공개 배포는 하지 않는다.
- 관리자 답변·처리 상태·실제 고객 문의의 접근 제어는 인증 설계 및 최소 스키마 변경안 검토 후 다음 단계에서 구현한다. 이번 단계에서 공개 게시판으로 개인정보를 수집하지 않는다.

### 1st-stage verification (2026-12-22)
- Supabase board: 10 new labeled mock records inserted and all 10 verified.
- CRUD unit test: PASS. Local health: OK. Swagger: HTTP 200.
- GET /board/get/hansang-mock-01: actual HTTP 200 and expected sample verified in Swagger.
- Schema and existing CRUD source unchanged; no new project files, no deployment.
- Next stage: design customer-specific UI and authenticated customer/admin permissions before collecting real inquiries.

## 9. 다국어 상품 Spec 도우미 및 게시판 분류 — 2차 개발 (2026-12-22)

- 현재 aichat, board, item 테이블과 기존 행을 유지한다. sql/schema.sql에 board.category (NOTICE / REVIEW / RECIPE 또는 NULL)와 item.spec (선택적 JSONB 객체)만 추가하는 멱등 SQL을 먼저 기록한다. 기존 데이터의 카테고리를 추측하거나 일괄 수정하지 않는다.
- item.spec은 상품 ID 또는 SKU로 찾으며, verified=true와 공개 가능한 출처가 있는 사양만 조회한다. 키: sku, verified, source, allergens, microwave, frozen_storage, customs. 각 정보는 ko/en 문자열로 저장한다. 제조사 표시, 실제 조리·보관 지침 및 확인된 목적지별 통관 자료만 등록한다.
- 기존 POST /aichat/를 유지하고 POST /aichat/spec에 별도의 한국어/영어 데이터 기반 질문·응답을 추가한다. 질문에서 주제를 선택한 후 해당 Spec 원문만 답변하며 LLM이 식품 안전 또는 통관 정보를 추측하지 않게 한다. 자료 미등록·언어 미등록·DB 오류는 명시한다. 질문·사용자 개인정보는 저장하거나 외부 LLM에 보내지 않는다.
- 기존 board CRUD의 제목/내용을 유지하면서 선택적인 category 입력 및 카테고리 조회 API를 추가한다. category 미지정 시 기존 요청과 동작이 그대로 유지된다. 가상 고객문의 10건의 NULL 카테고리는 변경하지 않는다.
- 실제 고객/후기 제출 및 관리자 공지는 인증·권한 정책과 별도 검증 전 공개 운영하지 않는다. 이번 프런트 화면은 분류별 읽기 전용이다. 기존 미인증 CRUD는 개발용이며 공개 운영 전 보호해야 한다.
- 실제 Supabase에 SQL 실행, 사양 등록, 신규 후기 삽입, 외부 배포는 이번 요청에 포함하지 않는다. 기존 파일 수정 및 모의 테스트만 진행한다.

## 10. 24시간 1차 바이어·소비자 상담 (3차 계획, 2026-12-22)

- 기존 12개 메뉴 SKU를 유지한다. /aichat/support에서 바이어(B2B)와 일반 소비자(B2C)를 구분하고 기존 /aichat/ 및 /aichat/spec은 유지한다.
- 사용자 지정 냉동 수출 운영 목표 -18℃는 제품별 실제 표시 지침과 구분한다. item.spec의 verified=true 및 source가 있는 자료를 먼저 조회한다. 추가 필드: storage_temperature_c, meat_excluded (육류 제외 여부), base_type (VEGETABLE_STOCK, SEAFOOD, PLANT_BASED), box_units, moq_boxes. 미확정 상품별 정보·박스 수량·MOQ는 생성하지 않고 확인 필요라고 응답한다. 육류 제외는 해물·알레르기·비건 적합 보장을 의미하지 않는다.
- 질문/일반 상담으로 주문을 등록하지 않는다. 바이어가 상품, 예상 박스 수량, 목적지 국가, 회사, 연락용 이메일을 입력하고 명시적으로 도매 문의 제출에 동의할 경우에만 별도 POST /aichat/wholesale에서 public."order"에 order_type=WHOLESALE, status=REQUESTED로 저장하도록 구현한다. 실제 계약·결제·발주·배송 확정을 의미하지 않는다. 요청 ID로 중복 저장을 방지한다.
- order 테이블은 기존 schema.sql 뒤에 추가하고 RLS 활성화 및 anon/authenticated 직접 접근 권한을 제거한다. 서버 전용 service role만 사용하며 개인정보가 포함된 문의의 공개 조회 API를 만들지 않는다.
- WHOLESALE_REQUESTS_ENABLED=true로 별도 운영 승인이 있기 전에는 실제 저장 기능을 기본 비활성으로 유지한다. .env.example에 설정명만 기록하며 기존 .env는 변경하지 않는다. 운영 전 이용약관·개인정보 안내·스팸 방지·담당자 확인 및 호스팅 가용성을 확인한다.
- 실제 Supabase SQL 적용이나 실제 주문/도매 문의 저장, Render 배포는 이번에는 실행하지 않는다. 모의 DB와 자동 테스트로 검증하며 24시간 실시간 운영은 호스팅과 장애 대응이 준비된 이후 확인한다.

## 11. 관리자페이지 연결 (2026-12-22)
- 기존 account.html 렌더링을 사용해 /admin의 한영 관리자 화면 미리보기를 연결한다. 관리자 인증·권한이 구현되기 전에는 고객 데이터, 실제 견적, 변경 동작을 제공하지 않는다. DB/API/환경 설정은 변경하지 않는다.

## 12. 1인 가구 건강 밀키트 주간·월간 맞춤 플랜 (2026-12-22)
- 하루 1인분 한 끼 10,000원, 7일 70,000원, 30일 300,000원(식단 상품가; 배송비 별도 확인). 월간은 7+7+7+7+2끼 단위 나눔 배송 제안.
- 기존 SKU 사진과 새 1인분 건강식 구성 예시를 이용한다. 제조 가능 여부·검증된 영양/원재료/알레르기 정보·실배송 일정은 확인 전까지 단정하지 않는다.
- schema.sql에 향후 인증된 주문용 meal_plan_request를 추가하고 RLS 활성화, 공개 권한 차단. 실제 DB 적용은 하지 않는다.
- 기존 ItemModel.py / item_app.py에 GET /item/meal-plan/catalog, POST /item/meal-plan/preview 및 POST /item/meal-plan/request-preview를 구현하고 Swagger 검증. 서버에서 7/30일, 메뉴 ID, 시작 날짜, 수량과 가격 계산 검증. 실제 주문 생성이나 배송 확정, 결제, 개인정보 수집은 하지 않는다.
- 신청 미리보기는 명시적 확인 후 미리보기 번호 및 주차별 포장 목록을 반환하고 해당 브라우저에만 저장한다. 기존 사용자/관리자 기능 및 해외 바이어 문의 유지.

- 검증: 7일/30일 서버 가격, 7+7+7+7+2 배송 구성, 메뉴 교체와 잘못된 ID/과거 날짜 거부, 명시 동의 요구, 미리보기는 DB 미저장. 로컬 Swagger http://127.0.0.1:8013/docs.

## 13. 국내 1인 가구 1·2·3끼 및 기간별 할인 (2026-12-22)
- B2B 수출 기능은 기존 코드와 DB에서 보존하고 국내 고객 화면에서 보류한다. 한 끼 정상가 1만원; 하루 1·2·3끼와 시간대 선택. 7일 5%, 30일 20% 할인. 30일 하루 3끼는 90끼, 정상가 900,000원, 최종 720,000원.
- 서버 검증: 슬롯/메뉴적합/수량/기간/가격/할인/희망일, 주차별 포장 미리보기. 정기배송 실제 일정·영양·생산·알레르기는 제조사와 별도 확인.
- 미적용 schema 초안을 수정하되 실제 공유 Supabase에 적용하지 않는다. 실습 신청 미리보기만 생성하며 실제 주문·개인정보·결제·배송 확정 없음.

- 기간별 배송료: 30일 무료배송(0원), 7일 미확정(null). 생일 및 첫구매 쿠폰은 회원 인증/1회 사용 여부 검증 전 실제 발급하지 않는다.

## 14. 한상 회원가입·로그인·관리자 인증 (2026-12-23, 저장소 선택 대기)
- 회원가입 필드: 아이디(중복 확인), 비밀번호(일방향 안전 해시), 이름, 주소, 전화번호. 일반 회원으로만 가입 가능. 개인정보 수집 안내 및 명시 동의.
- 로그인: 서버에서 자격 검증 및 무작위 만료 세션 발급, HttpOnly/SameSite 쿠키, 로그아웃. 마이페이지는 본인만 조회. 관리자 페이지 및 관리 API는 서버에서 관리자 권한 확인, 일반 가입으로 관리자 권한 획득 금지. 관리 계정 지정 및 생성은 별도 본인 조작/승인.
- 기존 AIChat 공유 Supabase를 임의로 변경하지 않는다. 사용자가 한상 전용 로컬 SQLite 파일 생성 또는 한상 전용 Supabase 연결 중 선택 후 해당 저장소만 사용. 실제 회원 정보를 테스트할 때 입력하지 않고 합성 데이터로 가입→로그인→로그아웃, 잘못된 비밀번호, 중복 아이디, 관리자 접근 거부 검증.
- 관리자 기본 화면: 회원 목록은 인증된 관리자에게만 표시, 연락처 및 주소 기본 마스킹; 게시판·식단·배송 관리 분리. 실제 결제, 배송, 쿠폰 및 외부 시스템은 연결하지 않음.

## 15. 주간 플랜 단순화 (2026-12-23)
- 하루 기본 10,000원, 7일 정상가 70,000원에 10% 할인 = 63,000원, 배송비 0원. 30일 플랜 보류 및 API에서 선택 거부. 현재 아침·점심·저녁 구성은 유지하고 하루 총액으로 계산하되, 1끼/3끼 포함 여부는 사용자 확인에 따라 조정. 실제 주문 저장 및 결제 없음.


## Local member authentication (approved 2026-12-23)
- Isolated SQLite file hansang-members.sqlite3, ignored by git. No shared AIChat database updates. Passwords salted PBKDF2; random opaque hashed session tokens; expiry, logout, same-origin JSON, login throttling, role checks. Public signup creates members only. Admin provisioning requires owner-selected account.

- Disable administrator page temporarily at the owner’s request; keep role checks and member DB intact.

- One server-priced, authenticated cart per local member. Payment preview only; no card data, real charge or order.

- 2026-12-23: 기존 회원 SQLite DB에 회원별 취향 테이블과 인증된 조회·저장·삭제 API 추가. 결제·장바구니와 분리.

- 2026-12-23: 기존 회원 취향 데이터 유지, 한식 선택값 허용. 명시적 추천 버튼에서 서버 취향을 불러와 식단 적용.

- 2026-12-23: 나의 설계 바로가기 로그인 후 취향 등록 위치로 이동.

- 2026-12-23: 선택 인덱스를 검증·회원 장바구니에 저장하고 선택 메뉴만 포장 목록에 반영. 서버에서 수량 x 10,000원 및 7개 이상 10% 할인 계산.

- 2026-12-23: 앱 전환 검토: 기존 FastAPI/SQLite/로그인·장바구니 API를 그대로 활용하고 공개 배포나 실제 결제는 별도 승인. 로컬 설치 시험 후 휴대폰 설치에는 HTTPS 배포가 필요. 인증·주문 응답은 오프라인 캐시에 저장하지 않음.

- 2026-12-23: 자동 테스트 가격 기대값을 개당 10,000원, 7개 이상 10% 할인 정책에 맞게 수정. 선택 수량 1/6/7/8/21의 가격 및 포장 수량 경계 테스트 추가. 기존 운영 가격 로직 및 원격 DB 유지.

- 2026-12-23: 상품·게시판 등록/수정/삭제 API에 서버의 세션 및 관리자 역할 검사, 교차 출처 차단 적용. 구형 임의 사용자 ID 기반 /aichat/ API 비활성화(410), 한상봇 지원/식단 조회 유지. 실제 원격 데이터 변경 없이 권한 회귀 테스트 추가.

- 2026-12-23: 사용자 가격 정책 변경: 모든 1인분 밀키트 개당 10,000원 고정, 수량 할인 폐지, 무료배송 유지. 홈/식단/장바구니/상담 및 자동 테스트 반영. 기존 원격 DB 스키마 미실행.

- 2026-12-23: 관리자페이지 활성화(인증 세션 관리자만). 기존 Supabase 상품/게시판 CRUD와 회원 수 대시보드 구현. 상품 spec 및 게시판 category 컬럼 부재 확인, 주문 테이블은 API 404. 기존 DB 값과 회원 권한은 변경하지 않으며 실제 주문/결제/배송은 준비 중으로 표시.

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

- 관리자 과제 시연은 합성 주문 100건·가상 회원 30명, 주문 검색·연령 필터·10건씩 페이지 표시를 제공한다. 고객 인기 차트는 동일한 가상 주문에서 메뉴별 주문 건수를 집계한다. 실제 Supabase에는 저장하지 않는다.
