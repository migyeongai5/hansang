# 한상(HANSANG) 백엔드 계획서

> 2026-12-24 기준

## 1. 목표 및 기술

식단 추천, 상품·회원·장바구니·주문을 REST API로 연결한다.
Python 3.12 · FastAPI · Pydantic · Uvicorn · Supabase · OpenAI · GitHub · Render

## 2. 시스템 흐름

```text
고객 / 관리자
     ↓
HTML · CSS · JavaScript
     ↓ REST API
FastAPI (인증 · 상품 · 식단 · 주문)
     ├── Supabase (Auth · PostgreSQL)
     └── OpenAI (홈 식단 상담)

브라우저 ── Kakao Maps JavaScript SDK
```

## 3. 주요 데이터베이스

| 테이블 | 역할 |
|---|---|
| item | 밀키트 상품·가격·규격(spec), 떡국 3종 |
| board | 공지·후기·레시피 |
| aichat | 대화 데이터 구조 (홈 AI 상담은 저장하지 않음) |
| hansang_profiles | Auth 연동 회원 프로필·권한·취향·장바구니 |
| hansang_orders | 테스트 주문, 선택 메뉴 JSON·수량·금액 |

로컬 테스트는 SQLite도 지원한다. [스키마](sql/schema.sql)

- SQL은 `sql/schema.sql` 한 파일(75줄)로 정리했다. 게시판 분류와 상품 규격은 CREATE TABLE에 통합하고, 미사용 식단 요청·중복된 변경 이력·주석은 제거했다. 기존 운영 DB에 재실행하지 않는다.
- 도매 문의용 `order`는 별도 API 호환을 위해 유지한다. 현재 핵심 회원·주문 데이터와 접근 권한은 유지한다.
- 실제 사용 SQL 및 폴더 구성은 [README](README.md)에 정리했다.

## 4. 주요 API

| 경로 | 기능 |
|---|---|
| GET /item/meal-plan/catalog | 밀키트 상품 조회 |
| POST /item/meal-plan/preview | 식단 및 가격 재계산 |
| POST /aichat/home | GPT-4.1-mini 상담 및 메뉴 추천 |
| GET /board/getall | 게시판 조회 |
| POST /account/signup, /account/login | 회원가입·인증 |
| GET/POST /account/cart | 장바구니 조회·저장 |
| POST /account/checkout-preview | 주문 전 금액 검증 |
| GET/POST /account/orders | 주문 조회·테스트 주문 |
| GET /account/admin/orders | 관리자 주문 조회 |
| POST /item/create · /board/create | C: 상품·게시글 등록 |
| GET /item/getall · /board/getall | R: 상품·게시글 조회 |
| PUT /item/modify/{item_id} · /board/modify/{board_id} | U: 상품·게시글 수정 |
| DELETE /item/delete/{item_id} · /board/delete/{board_id} | D: 상품·게시글 삭제 |

## 5. 가격·보안 및 검증

- 서버에서 정가 10,000원, 기존 새해 특가 3종 9,000원, 무료배송을 계산하며 떡국 3종 세트 30,000원을 검증
- Supabase Auth·RLS·관리자 권한 검사, 비로그인 관리자 체험은 가상 데이터만 사용
- OpenAI 및 Supabase 비밀 키는 서버 환경변수로 관리 (Git 미등록)
- 홈 AI 상담: 프로세스당 24시간 60회, 접속자당 분당 6회, 동시 2회 제한, 대화 미저장
- 자동 테스트 28건 통과, Supabase 상품 및 Render 배포 확인
- 실제 결제·배송 API는 향후 연동

[README](README.md) · [프론트엔드 계획서](frontend_plan.md)
