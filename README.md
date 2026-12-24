# 한상 (HANSANG)

> 당신의 한 끼는 소중합니다. | 1인 밀키트 전문 서비스

혼자 식사하는 고객을 위한 맞춤 식단 추천·밀키트 쇼핑 웹 애플리케이션입니다. 한상봇 검색창에서 원하는 메뉴를 질문하고, 일주일 식단을 직접 구성해 주문을 체험할 수 있습니다.

- [배포 사이트](https://hansang.onrender.com/) · [관리자 체험](https://hansang.onrender.com/admin?demo=1)
- 개발 기준: 2026-12-24 | 과제용 MVP

## 메인 화면

![한상 메인 화면 — 새해 특가, 한상봇 검색창, 일주일 메뉴](hansang-home-screen.png)

## 주요 기능

- 한복 한상봇과 홈 검색창에서 OpenAI(GPT-4.1-mini) 식단 상담
- 일주일 식단(아침·점심·저녁), 월~일 대표 메뉴, 선택 상품 장바구니·테스트 주문
- 새해 특가 3종 10% 할인(각 9,000원), 일반 밀키트 1개 10,000원, 무료배송
- 떡국 3종(소고기·사골·매생이 굴) 각 10,000원, 3종 세트 30,000원
- 카카오맵 서울 4개 예시 지점, 회원가입·로그인·마이페이지·게시판
- 가상 주문 100건 기반 인기 메뉴·연령별 TOP 3 및 관리자 구매순위 그래프, 상품·게시글 CRUD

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
sql/        DB 스키마
```

## 로컬 실행 (Windows)

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn src.app.main:app --host 127.0.0.1 --port 8015
```

- 홈: http://127.0.0.1:8015/ · Swagger: http://127.0.0.1:8015/docs
- `.env.example`을 참고해 `.env` 및 Render 환경변수 설정. 비밀 키는 GitHub에 올리지 않습니다.
- Render 시작 명령: `python -m uvicorn src.app.main:app --host 0.0.0.0 --port $PORT`

## 검증 및 운영 범위

- 자동 테스트 28건 통과 (2026-12-24)
- Supabase 카탈로그와 가격 계산, 떡국 세트 담기, Render 배포 검증
- 실결제·실배송 미연동. 관리자 체험·인기 통계·지점 주소는 과제용 예시이며 실제 주문·고객 데이터와 분리합니다.
- 음식·라이프스타일·후기 사진은 AI 제작 참고 이미지입니다.

[프론트엔드 계획서](frontend_plan.md) · [백엔드 계획서](backend_plan.md) · [DB 스키마](sql/schema.sql)
