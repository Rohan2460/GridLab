from fastapi import APIRouter, HTTPException, Request, Response, status
from datetime import datetime, timezone
from pydantic import BaseModel, field_validator
from sqlalchemy import select, delete
from sqlalchemy.exc import IntegrityError

from api.auth import hash_password, CurrentUser, UserData
from api.auth import authenticate_user, get_user, CreateUserRequest, LoginFormData
from api.db.session import DBSession
from api.models.Model import (
    User,
    UserSession,
    UserRole,
    Course,
    CourseMembership,
    Activity,
    Submission,
    Workspace,
)
from api.common import StatusResponse, STATUS_OK
from api.schemas.user import UserData
from api.permissions import forbidden
import api.exceptions as Fail


router = APIRouter()

class UserUpdate(BaseModel):
    """Partial update: only the fields that are sent get changed."""

    username: str | None = None
    password: str | None = None
    full_name: str | None = None
    email: str | None = None
    role: UserRole | None = None
    disabled: bool | None = None

    @field_validator("username", "password", "full_name", "role", "disabled")
    @classmethod
    def not_null(cls, value):
        if value is None:
            raise ValueError("cannot be null")
        return value



@router.get("/students", response_model=list[UserData])
def list_students(db: DBSession, user: CurrentUser):
    if user.role not in (UserRole.INSTRUCTOR, UserRole.ADMIN):
        raise forbidden("Only instructors and admins can view students")

    stmt = select(User).where(User.role == UserRole.STUDENT).order_by(User.username)
    return db.scalars(stmt).all()


def require_admin(user: User):
    if user.role != UserRole.ADMIN:
        raise forbidden("Only admins can manage users")


@router.get("/users", response_model=list[UserData])
def list_users(db: DBSession, user: CurrentUser):
    require_admin(user)
    return db.scalars(select(User).order_by(User.username)).all()


@router.patch("/users/{user_id}", response_model=UserData)
def update_user(
    user_id: int, data: UserUpdate, db: DBSession, user: CurrentUser
):
    require_admin(user)

    target = db.get(User, user_id)
    if not target:
        raise Fail.NotFound("User not found")

    changes = data.model_dump(exclude_unset=True)
    password = changes.pop("password", None)
    if password is not None:
        target.hashed_password = hash_password(password)

    for field, value in changes.items():
        setattr(target, field, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Fail.Conflict("Username or email already exists")

    db.refresh(target)
    return target


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: int, db: DBSession, user: CurrentUser):
    require_admin(user)

    if user.id == user_id:
        raise Fail.BadRequest("You cannot delete your own account")

    target = db.get(User, user_id)
    if not target:
        raise Fail.NotFound("User not found")

    if db.scalar(select(Course.id).where(Course.instructor_id == user_id)) is not None:
        raise Fail.Conflict("Cannot delete a user who owns courses")
    if db.scalar(select(Activity.id).where(Activity.created_by == user_id)) is not None:
        raise Fail.Conflict("Cannot delete a user who created activities")

    db.execute(delete(Workspace).where(Workspace.user_id == user_id))
    db.execute(delete(Submission).where(Submission.user_id == user_id))
    db.execute(delete(CourseMembership).where(CourseMembership.user_id == user_id))
    db.execute(delete(UserSession).where(UserSession.user_id == user_id))
    db.delete(target)
    db.commit()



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
