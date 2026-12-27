from fastapi import APIRouter, HTTPException, Request, Response, status
from datetime import datetime, timezone
from pydantic import BaseModel
from sqlalchemy import select, delete
from sqlalchemy.exc import IntegrityError

from api.auth import hash_password, CurrentUser, UserData
from api.auth import authenticate_user, get_user, CreateUserRequest, LoginFormData
from api.db.session import DBSession
from api.models.Model import User, UserSession
from api.common import StatusResponse, STATUS_OK
from api.schemas.user import UserData
import api.exceptions as Fail



router = APIRouter()


@router.post("/login", status_code=STATUS_OK)
def login(req: LoginFormData, response: Response, db: DBSession) -> StatusResponse:
    user = authenticate_user(db, req.username, req.password)
    if not user:
        raise Fail.Unauthorized("Incorrect username or password")
    
    session = UserSession.create_new_session(user.id)
    db.add(session)
    try: 
        db.commit()
    except IntegrityError as e:
        print(e)
        db.rollback()
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR)

    response.set_cookie(
        key="token", 
        value=session.token, 
        secure=True, 
        httponly=True, 
        expires=session.expires_at.replace(tzinfo=timezone.utc)
    )
    return StatusResponse(message="Login successful")


@router.post("/logout", status_code=STATUS_OK)
def logout(req: Request, response: Response, user: CurrentUser, db: DBSession) -> StatusResponse:
    token = req.cookies.get("token")
    if token:
        db.execute(delete(UserSession).where(UserSession.token == token))
        db.commit()
        response.delete_cookie(key="token", secure=True, httponly=True)
        return StatusResponse(message="Logged out")

    raise Fail.Unauthorized()


@router.get("/profile")
def get_user_profile(user: CurrentUser) -> UserData:
    return user


@router.post("/create_user")
def create_user(data: CreateUserRequest, response: Response, db: DBSession) -> UserData:
    
    if get_user(db, data.username):
       raise Fail.Conflict("User already exists")
    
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
        print(e)
        db.rollback()
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR)   

    db.refresh(user)
    return user
