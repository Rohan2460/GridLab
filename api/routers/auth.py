from typing import Annotated
from fastapi import Depends, APIRouter, HTTPException, status, Request, Response
from fastapi.responses import RedirectResponse
from api.auth import hash_password, CurrentUser, UserData
from api.auth import authenticate_user, get_user, CreateUserRequest, LoginFormData
from api.db.session import DBSession
from api.models.Model import User, UserSession
from datetime import datetime, timedelta, timezone
from pydantic import BaseModel
from sqlalchemy import select, delete


class Status(BaseModel):
    status: str
    error: str | None = None



router = APIRouter()

@router.post("/login")
def login(req: LoginFormData, response: Response, db: DBSession) -> Status:
    user = authenticate_user(db, req.username, req.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )
    
    session = UserSession.create_new_session(user.id)
    db.add(session)
    db.commit()
    response.set_cookie(
        key="token", 
        value=session.token, 
        secure=True, httponly=True, 
        expires=session.expires_at.replace(tzinfo=timezone.utc)
    )

    return Status(status="ok")


@router.post("/logout")
def logout(req: Request, response: Response, user: CurrentUser, db: DBSession) :
    token = req.cookies.get("token")
    if token:
        db.execute(delete(UserSession).where(UserSession.token == token))
        db.commit()
        response.delete_cookie(key="token", secure=True, httponly=True)
        return Status(status="ok")

    return Status(status="error", error="Not authenticated")


@router.get("/profile")
def get_user_profile(user: CurrentUser) -> UserData:
    return user


@router.post("/create_user")
def create_user(data: CreateUserRequest, response: Response, db: DBSession):
    
    if get_user(db, data.username):
       raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="User already exists")

    # if len(data.password) < 5:
    #     raise HTTPException( status_code=400, detail="Weak password")

    user = User(
        username=data.username,
        hashed_password=hash_password(data.password),
        full_name=data.full_name,
        email=data.email,
        role=data.role,
        created_at=datetime.now()
    )
    db.add(user)

    try:
        db.commit()
    except Exception as e:
        db.rollback()
        print(e)
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR)   

    return Status(status="ok")

# TODO: get rid of status returns ??? 
