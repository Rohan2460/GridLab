from datetime import datetime, timedelta, timezone
from typing import Annotated
from fastapi import Depends, HTTPException, status, Request
from pwdlib import PasswordHash
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import select
from api.models.Model import User, UserSession, UserRole
from api.db.session import db_dependency


class LoginFormData(BaseModel):
    username: str
    password: str

# TODO: UserRole is in db enums, maybe change this to somewhere appropriate 
class CreateUserRequest(BaseModel):
    username: str
    password: str
    full_name: str
    email: str | None = None
    role: UserRole 


class UserData(BaseModel):
    id: int
    username: str
    email: str | None = None
    full_name: str | None = None
    role: UserRole
    disabled: bool | None = None


password_hash = PasswordHash.recommended()

def hash_password(password: str) -> str:
    return password_hash.hash(password)

def verify_password(plain_password, hashed_password):
    return password_hash.verify(plain_password, hashed_password)

def get_user(db: Session, username: str):
    stmt = select(User).where(User.username == username)
    user = db.scalar(stmt)
    if not user:
        return False
    return user

def authenticate_user(db, username: str, password: str) -> UserData | None:
    user = get_user(db, username)
    if not user:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    return user

def get_current_user(request: Request, db: db_dependency) -> UserData:

    exception = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    token = request.cookies.get("token")
    if not token:
        raise exception

    result = db.execute(select(UserSession).where(UserSession.token ==  token))
    session = result.scalar_one_or_none()

    if not session:
        raise exception

    if session.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        db.delete(session)
        db.commit()
        raise exception

    return session.user


CurrentUser = Annotated[UserData, Depends(get_current_user)]
