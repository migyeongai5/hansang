hansang
2. setup.md 파일복사 및 작성
3. 가상환경 생성 (venv)
     py -m venv .venv (맨 위의 상단 터미널 열고, 터미널에서 실행)
4. pip 업그레이드
     py -m pip install --upgrade pip
5. requirements.txt 작성 및 설치(파일 붙이기)
     py -m pip install -r requirements.txt
6. 환경변수 설정 (.env)
  OPEN AI, GEMINI, OLLAMA, SUPABASE
7. .gitignore 및 .python-version 설정
8. 디렉토리 및 파일 생성
  src폴더에 1)api (db_api.py, llm_api.py) 2)app (aichat_app.py, board_app.py, item_app.py, main.py) 
  3)db(aichat.py, board.py, item,py) 4)model(AiChatModel.py, BoardModel.py, ItemModel.py)
9. Supabase 테이블 생성
  SQL Editor → New 빈칸에 내용작성->run (aichat, board,item)
10. DB 연동 개발
  api폴더db_api.py (SUPABASE 연결통로)
  db폴더aichat.py(AI채팅저장), board.py(게시글CRUD), item.py(상품관리 CRUD)
11. LLM  연동 개발(llm_api.py) 
   파이썬코드와 외부AI모델을 연결(API관리, 질문전달, 다양한 모델선택,  답변수신)
12. FastAPI 연동 개발(model 및 app)
   from pydantic import BaseModel, Field/from fastapi import FastAPI/ main.py로 모으기
13. 개발자 테스트 (Swagger)
  py -m uvicorn src.app.main:app --reload
14. 사용자 화면 개발 
15. 관리자 화면 개발
16. GitHub Push &
   렌더접근허용 Settings-Applications- Configure 
17. Render 배포 및 테스트
    uvicorn src.app.main:app --host 0.0.0.0 --port $PORT (배포용 start command)