from fastapi import APIRouter, HTTPException, Request, Response, status
from datetime import datetime, timezone
from pydantic import BaseModel, field_validator
from sqlalchemy import select, delete
from sqlalchemy.exc import IntegrityError

from api.auth import CurrentUser, UserData
from api.auth import authenticate_user, get_user, CreateUserRequest, LoginFormData
from api.db.session import DBSession
from api.models.Model import UserSession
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


