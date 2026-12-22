# 한상 (Hansang) — Korean Meal Kits

> 한국의 따뜻한 한 끼를 세계의 식탁으로.

한상(Hansang)은 해외 고객이 한국 밀키트를 찾아보고, 취향에 맞는 제품을 추천받고, 구매 및 해외 배송에 관해 문의할 수 있도록 개발하는 웹 서비스입니다. 기존 AI Chat 교육 프로젝트(aichat)를 기반으로 FastAPI, Supabase 및 HTML/CSS/JavaScript를 활용하여 구축하고 있습니다.

**현재 단계: 교육·시연용 MVP.** 상품과 가격은 예시이며, 실제 주문·결제·해외배송과 회원 인증은 아직 연결되지 않았습니다. 고객문의 게시판에는 가상의 문의 10건만 표시됩니다.

- GitHub: [migyeongai5/aichat](https://github.com/migyeongai5/aichat)
- Render 서비스 주소: [한상 — HANSANG](https://aichat-zj5z.onrender.com/) (최신 변경사항 반영 여부는 Render 배포 상태 확인)

## 1. 주요 기능

| 기능 | 현재 구현 상태 |
|---|---|
| 밀키트 쇼핑 | 한국어/영어 전환, 밀키트 상품 카드 12종, 1·2인분 필터 |
| 메뉴 추천 | 선택한 식사 상황에 따른 상품 추천 (현재 규칙 기반) |
| 장바구니 | 상품 수량 관리, 선택 및 삭제, 합계 표시, 브라우저 저장 |
| 수출 주문 도우미 | 한영 안내, 장바구니 확인 및 주문 문의용 상품 목록 준비 |
| 고객문의 게시판 | Supabase에 저장된 가상 문의 10개 읽기, 한영 번역, 검색, 상세 보기 |
| AI 채팅 | FastAPI 채팅 요청, Gemini 응답, Supabase 대화 기록 저장 (API 설정 필요) |
| 게시글·상품 관리 API | 게시글 및 상품의 등록·목록·상세·수정·삭제(CRUD) |
| 회원 화면 | 회원가입·로그인·마이페이지 시연 화면 (실제 인증 미구현) |

**차기 단계:** 고객별 문의 접근 권한과 실제 접수·관리자 답변, 회원 인증, 실제 상품 정보·주문·결제·물류 연동. 해외 판매 국가, 통관 및 배송 조건은 실제 운영 정책 확인 후 반영합니다.

## 2. 기술 스택

| 구분 | 사용 기술 |
|---|---|
| Backend | Python 3.12, FastAPI, Uvicorn, Pydantic |
| Frontend | HTML5, CSS3, JavaScript, FastAPI 템플릿 |
| Database | Supabase (PostgreSQL) |
| AI | OpenAI, Gemini, Ollama 연동 모듈 (현재 POST /aichat/는 Gemini 사용) |
| Development | VS Code, Python 가상환경, Swagger UI |
| Version control / deployment | Git, GitHub, Render |

## 3. 프로젝트 구조

```text
aichat/
├── README.md
├── setup.md
├── backend_plan.md
├── FRONTEND_PLAN.md
├── PROJECT_REVIEW.md
├── requirements.txt
├── .env.example
├── .gitignore
├── .python-version
├── sql/
│   └── schema.sql
└── src/
    ├── api/
    │   ├── db_api.py       # Supabase 연결 및 공통 DB 함수
    │   └── llm_api.py      # LLM 제공자 연결
    ├── app/
    │   ├── main.py        # FastAPI 진입점, API 라우터 연결
    │   ├── aichat_app.py   # AI 질문/응답 API
    │   ├── board_app.py    # 게시판 CRUD 및 가상 고객문의 API
    │   ├── item_app.py     # 상품 CRUD API
    │   ├── errors.py       # 공통 오류 응답
    │   ├── web.py          # 웹 화면 라우팅 및 렌더링
    │   └── store_locale.py # 한영 스토어 표시 문구
    ├── db/
    │   ├── aichat.py       # AI 대화 저장 및 조회
    │   ├── board.py        # 게시글 및 고객문의 샘플 조회
    │   └── item.py         # 상품 DB 처리
    ├── model/
    │   ├── AiChatModel.py
    │   ├── BoradModel.py   # 기존 파일명 유지
    │   └── ItemModel.py
    ├── test/
    │   └── test_crud.py    # CRUD 응답 테스트
    └── web/
        ├── store.html      # 한상 쇼핑몰 메인 및 고객문의
        ├── meal_card.html  # 밀키트 카드 템플릿
        ├── account.html    # 계정 화면 미리보기
        ├── layout.html
        ├── home.html
        ├── chat.html
        ├── boards.html
        ├── items.html
        └── assets/         # CSS, JS 및 상품 이미지
```

## 4. 개발 전 작업 원칙

1. 현재 aichat 프로젝트를 기반으로 화면 및 기능을 개선합니다.
2. 기존 `sql/schema.sql`을 기반으로 Supabase의 데이터베이스를 구축합니다.
3. SQL 구조는 최소한으로 변경하고 기존 데이터 및 테이블을 보존합니다.
4. 기존 코드와 디렉토리를 최대한 유지하며, 새 파일·디렉토리가 필요하면 생성 전 승인을 받습니다.
5. 백엔드 작업은 [backend_plan.md](backend_plan.md)에 계획을 기록한 뒤 진행합니다.
6. 프런트엔드 작업은 [FRONTEND_PLAN.md](FRONTEND_PLAN.md)에 계획을 기록한 뒤 진행합니다.
7. DB 작업은 `sql/` 디렉토리에서 먼저 스키마를 확인·설계하고, 이후 API와 화면을 연결합니다.

## 5. 설치 및 실행 (Windows / VS Code)

### 5-1. 프로젝트 준비

VS Code에서 현재 `aichat` 폴더를 엽니다. 새로 GitHub에서 받는 경우에는 다음 명령을 실행합니다(비공개 저장소인 경우 접근 권한 필요).

```powershell
git clone https://github.com/migyeongai5/aichat.git
cd aichat
```

이미 다운로드한 프로젝트가 있다면 복제하지 않고 기존 폴더를 사용하세요.

### 5-2. Python 가상환경 및 패키지 설치

VS Code 상단 **터미널 → 새 터미널**을 열고 프로젝트 루트에서 실행합니다.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

기존 `.venv`가 있으면 가상환경 생성 명령은 생략해도 됩니다. 가상환경의 파이썬을 직접 지정하므로 따로 활성화하지 않아도 됩니다.

### 5-3. 환경변수 설정

`.env`가 없는 경우에만 예제 파일을 복사하세요.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

`.env`에 실제 본인의 키와 설정을 입력합니다.

| 변수명 | 용도 |
|---|---|
| `SUPABASE_URL` | Supabase 프로젝트 URL |
| `SUPABASE_SERVICE_ROLE_KEY` | 백엔드 전용 Supabase 키 |
| `GEMINI_API_KEY` | Gemini API 키 (현재 채팅 API에 필요) |
| `GEMINI_MODEL` | 사용할 Gemini 모델명 |
| `OPENAI_API_KEY` | OpenAI 연동 시 사용 |
| `OPENAI_MODEL` | OpenAI 모델명 |
| `OLLAMA_PORT` | Ollama 로컬 서버 포트 (기본 11434) |

**보안:** 실제 API 키와 service role 키는 서버에서만 사용합니다. `.env`는 GitHub에 올리지 않으며, 화면·README·채팅에 비밀값을 적지 않습니다.

### 5-4. Supabase 초기 설정

1. Supabase에서 대상 프로젝트를 선택합니다.
2. **SQL Editor → New query**에서 [sql/schema.sql](sql/schema.sql)의 정의를 확인합니다.
3. 새 DB 초기 구축 시 SQL을 실행합니다. 이미 사용 중인 DB는 현재 테이블과 스키마의 차이를 확인한 뒤 필요한 변경만 적용합니다.
4. Table Editor에서 아래 테이블을 확인합니다.

| 테이블 | 주요 컬럼 | 역할 |
|---|---|---|
| `aichat` | id(uuid), user_id, question, answer, model, created_at | AI 대화 데이터 |
| `board` | id(text PK), title, content, created_at | 게시판 · 고객문의 샘플 |
| `item` | id(text PK), name, price, rate, created_at, updated_at | 상품 데이터 |

고객문의 Mock 데이터는 aichat 프로젝트에 연결된 Supabase에 별도로 삽입되었습니다. 다른 프로젝트에 스키마만 초기화하면 이 10건은 자동 생성되지 않습니다. 일반 게시글과 구분된 ID는 `hansang-mock-01` ~ `hansang-mock-10`입니다.

## 6. 로컬 서버와 개발 화면

```powershell
.\.venv\Scripts\python.exe -m uvicorn src.app.main:app --reload --host 127.0.0.1 --port 8000
```

8000번 포트가 이미 사용 중이라면 포트를 8001로 바꿔 실행합니다. 주소의 포트도 같은 값으로 변경해야 합니다. 서버를 중지하려면 실행 중인 터미널에서 `Ctrl + C`를 누릅니다.

| 화면 | 기본 로컬 주소 |
|---|---|
| 한상 메인(영어) | [http://127.0.0.1:8000/?lang=en](http://127.0.0.1:8000/?lang=en) |
| 한상 메인(한국어) | [http://127.0.0.1:8000/?lang=ko](http://127.0.0.1:8000/?lang=ko) |
| 고객문의 | [http://127.0.0.1:8000/?lang=ko#inquiries](http://127.0.0.1:8000/?lang=ko#inquiries) |
| 기존 AI Chat 작업공간 | [http://127.0.0.1:8000/workspace](http://127.0.0.1:8000/workspace) |
| Swagger UI | [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs) |
| Health Check | [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health) |

`/health`에서 `{"status":"OK"}`가 나오면 웹 서버가 정상 구동된 것입니다. DB 및 AI 연결은 별도 API 테스트가 필요합니다.

## 7. API 및 Swagger 실습

| 기능 | Method | 엔드포인트 |
|---|---|---|
| 서버 확인 | GET | `/health` |
| AI 질문 | POST | `/aichat/` |
| 고객문의 샘플 조회 | GET | `/board/demo-inquiries?lang=ko` |
| 게시글 전체 조회 | GET | `/board/getall` |
| 게시글 상세 조회 | GET | `/board/get/{board_id}` |
| 게시글 등록 | POST | `/board/create` |
| 게시글 수정 | PUT | `/board/modify/{board_id}` |
| 게시글 삭제 | DELETE | `/board/delete/{board_id}` |
| 상품 전체 조회 | GET | `/item/getall` |
| 상품 상세 조회 | GET | `/item/get/{item_id}` |
| 상품 등록 | POST | `/item/create` |
| 상품 수정 | PUT | `/item/modify/{item_id}` |
| 상품 삭제 | DELETE | `/item/delete/{item_id}` |

**고객문의 조회 연습:** Swagger에서 Board API → GET `/board/demo-inquiries` → Try it out → `lang=ko` → Execute. 테이블에 일치하는 샘플이 10개 있다면 10건을 반환합니다. 기존 게시글 전체 조회와 달리 고정된 가상 문의만 표시하기 때문에 실제 고객 정보를 공개하지 않습니다.

**게시글 등록 연습:** POST `/board/create` 요청 JSON에는 아래처럼 가상의 제목과 내용을 넣습니다.

```json
{
  "title": "[테스트] 밀키트 배송 문의",
  "content": "해외 배송 가능 지역이 궁금합니다."
}
```

위 요청은 DB에 새 테스트 행을 생성합니다. 공유 또는 운영 DB가 아닌지 먼저 확인하고, 개인정보를 입력하지 마세요.

### 기존 CRUD 자동 테스트

```powershell
.\.venv\Scripts\python.exe -B -m unittest src.test.test_crud
```

## 8. GitHub 및 Render 배포

로컬 테스트를 완료한 다음 변경 내용을 확인하고, 검토한 파일만 GitHub에 반영합니다.

```powershell
git status
git diff
```

Render에서 GitHub 저장소를 연결한 Python Web Service를 구성합니다.

| 항목 | 설정 |
|---|---|
| Build Command | `pip install -r requirements.txt` |
| Start Command | `python -m uvicorn src.app.main:app --host 0.0.0.0 --port "$PORT"` |
| Health Check Path | `/health` |
| Environment | Render 대시보드에 필요한 환경변수 이름과 실제 값을 별도 등록 |

배포 후 서비스 로그와 Health Check를 확인한 다음, 한영 전환, 상품 목록, 장바구니, 가상 고객문의 조회가 실제 환경에서도 동작하는지 점검합니다.

**공개 운영 전 필수 확인:** 현재 회원·관리자 인증과 고객별 권한이 완성되지 않았으므로 기존 CRUD API에는 실제 고객 정보를 저장하지 않습니다. RLS 및 서버 권한 정책, 외부 결제와 주문·배송 정책을 확인한 뒤 실제 고객을 대상으로 운영합니다.

## 9. 개발 진행 현황

- [x] 기존 FastAPI와 Supabase 스키마 유지
- [x] 한상 메인 화면 및 한국어·영어 전환
- [x] 상품 목록·필터·추천·장바구니 시연
- [x] 고객문의 Mock 데이터 10건 DB 연동 및 Swagger 조회
- [x] 고객문의 검색·상세·한영 프런트엔드 연결
- [ ] 실제 회원 인증 및 사용자별 문의 권한
- [ ] 관리자 문의 답변·상태 변경 화면과 API
- [ ] 실제 결제 및 수출·배송 시스템 연결

## 10. 문서

- [설치 및 실행 가이드 (setup.md)](setup.md)
- [백엔드 개발계획 (backend_plan.md)](backend_plan.md)
- [프런트엔드 개발계획 (FRONTEND_PLAN.md)](FRONTEND_PLAN.md)
- [DB 스키마 (sql/schema.sql)](sql/schema.sql)
- [프로젝트 검토 (PROJECT_REVIEW.md)](PROJECT_REVIEW.md)
