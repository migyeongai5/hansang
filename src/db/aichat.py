from src.api.db_api import *

def create_chat(user_id, question, answer, model):
    ""
    record = {
        "user_id": user_id,
        "question": question,
        "answer": answer,
        "model": model
    }
    result = get_client().table("aichat").insert(record).execute().data[0]
    return result


def list_chat( user_id, limit= 10 ):
    ""
    if user_id is None or user_id == "":
        result = get_client().table("aichat").select("*").order("created_at",desc=True).limit(limit).execute().data
    else:
        result = get_client().table("aichat").select("*").eq("user_id",user_id).order("created_at",desc=True).limit(limit).execute().data
    return result

# src/db/aichat.py 맨 아래에 추가!(대화내역을 지워주는 함수 추가)
def delete_chat(user_id):
    result = get_client().table("aichat").delete().eq("user_id", user_id).execute().data
    return result

def create_wholesale_inquiry(record):
    """Insert a buyer-confirmed inquiry without public readback or data overwrite."""
    try:
        get_client().table("order").insert(record, returning="minimal").execute()
        return "recorded"
    except Exception as exc:
        if getattr(exc, "code", None) == "23505":
            return "already_recorded"
        raise RuntimeError("Wholesale inquiry storage unavailable") from None
