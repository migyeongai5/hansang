# 한상(HANSANG) 백엔드 기획서

> 2026-12-24 기준

## 1. 목표 및 기술
회원·상품·게시판·식단·주문 데이터를 관리하고 프론트엔드와 REST API로 연결한다.
- Python 3.12, FastAPI, Uvicorn, Pydantic
- Supabase(PostgreSQL/Auth), 로컬 테스트용 SQLite
- GitHub, Render, Swagger UI, unittest

## 2. 데이터베이스
| 테이블 | 역할 |
|---|---|
| item | 상품·가격·규격(spec) |
| board | 공지·후기·레시피(category) |
| aichat | 대화 데이터 구조 |
| hansang_profiles | 회원 프로필·권한 및 고객 설정 |
| hansang_orders | 테스트 주문 내역 |

## 3. 주요 API
| 경로 | 기능 |
|---|---|
| /item/getall | 상품 조회 |
| /item/meal-plan/catalog | 밀키트 식단 조회 |
| /item/meal-plan/preview | 식단·가격 계산 |
| /item/meal-plan/support | 기본 상담·메뉴 안내 |
| /aichat/home | OpenAI 상담 및 메뉴 추천 |
| /board/getall | 게시판 조회 |
| /account/signup, /account/login | 회원가입·로그인 |
| /account/cart, /account/orders | 장바구니·주문 |
| /account/admin/orders | 관리자 주문 조회 |

## 4. 처리 및 보안
- 상품·게시글 등록, 수정, 삭제는 실제 관리자만 가능
- 주문 금액은 서버에서 재계산: 개당 10,000원, 새해한상 특가 3종 10% 할인(9,000원), 그 외 할인 없음, 배송비 0원
- Supabase Auth, 관리자 권한 검사 및 RLS 적용
- 과제용 관리자 체험은 가상 데이터만 사용하며 실제 DB를 수정하지 않음
- API 키 및 DB 비밀 키는 서버 환경변수로 관리
- 홈 LLM: 프로세스당 24시간 60회, 분당 접속자 6회, 동시 2회, 대화 미저장. 재시작 시 한도 초기화.

## 5. 검증 및 향후 계획
- 자동 테스트 26건 통과(2026-12-24 기준)
- Supabase 식단 조회 및 테스트 주문 저장 확인
- 실제 결제, 배송 API 및 운영 정책은 향후 연동

- 떡국 3종은 Supabase item 카탈로그에 등록하며 세트 가격은 개별 3개 합계로 서버에서 검증합니다.
