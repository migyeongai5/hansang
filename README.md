# 한상 (HANSANG)

> 당신의 한 끼는 소중합니다. | 1인 밀키트 전문 서비스

## 프로젝트 소개
혼자 사는 고객을 위한 건강식 밀키트 추천·주문 웹사이트입니다.
한상봇을 통해 원하는 메뉴를 찾고 식단과 장바구니를 직접 구성할 수 있습니다.

- 배포: [한상 사이트](https://hansang.onrender.com/)
- 관리자 체험: [관리자 페이지](https://hansang.onrender.com/admin?demo=1)
- 개발 기준: 2026-12-24, 과제 제출용 MVP

## 주요 기능
- 한상봇 홈 검색창에서 OpenAI 직접 상담 및 맞춤 메뉴 추천 (과제용 호출 제한, 대화 미저장)
- 주간 식단, 상품 선택, 장바구니, 테스트 주문
- 서울 예시 지점 찾기 및 카카오맵 연동
- 회원가입·로그인·마이페이지·게시판
- 인기 메뉴·관리자 구매순위 그래프, 가상 주문 100건 기반 통계
- 관리자 상품·게시판 CRUD 및 주문 관리

## 기술 및 구조
- Frontend: HTML, CSS, JavaScript
- Backend: Python 3.12, FastAPI, Pydantic, Uvicorn
- DB: Supabase(PostgreSQL/Auth), SQLite(로컬 테스트)
- Deploy: GitHub, Render

```text
src/app/    웹 화면 및 API
src/api/    DB·AI 연결
src/db/     데이터 처리
src/model/  데이터 모델
src/web/    HTML·CSS·JS·이미지
src/test/   자동 테스트
sql/        DB 스키마
```

## 로컬 실행 (Windows)
```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn src.app.main:app --host 127.0.0.1 --port 8015
```

- 홈: http://127.0.0.1:8015/
- Swagger: http://127.0.0.1:8015/docs
- 환경변수: `.env.example` 참고하여 `.env` 설정 (비밀 키는 GitHub에 올리지 않음)
- Render 시작 명령: `python -m uvicorn src.app.main:app --host 0.0.0.0 --port $PORT`

## 운영 및 검증
- 1개 10,000원, 새해한상 특가 3종 10% 할인(9,000원), 그 외 할인 없음, 무료배송
- Supabase 연동 및 테스트 주문 저장 확인, 자동 테스트 26건 통과
- 비로그인 관리자 체험 및 가상 주문은 실제 DB와 분리
- 카카오 지도 개별 핀은 `KAKAO_MAP_JS_KEY` 설정 필요. 카카오 디벨로퍼스에 로컬 및 Render 도메인 등록 후 .env와 Render 환경변수에 설정.
- OpenAI는 `OPENAI_API_KEY`와 `OPENAI_MODEL`을 서버 환경변수에 설정. 실제 결제·배송은 미연동.

## 기획서
- [프론트엔드 기획서](frontend_plan.md)
- [백엔드 기획서](backend_plan.md)
- [DB 스키마](sql/schema.sql)

- 새해 떡국 3종(소고기·사골·매생이 굴)은 각 10,000원, 세트 담기는 30,000원이며 기존 할인 상품과 구분합니다.
