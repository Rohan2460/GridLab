from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from api.models import Course, User, CourseMembership, UserRole
from api.schemas.course import CourseResponse, CourseCreate
from api.schemas.user import UserResponse
from api.db.session import get_db, DBSession
from api.auth import CurrentUser
from pydantic import BaseModel

from api.common import Status
from api.exceptions import BadRequest, Forbidden, NotFound, Unauthorized, Conflict


# TODO: need a copy pastable import list aaaaaaaaaaaaaaaaahhhhhh


router = APIRouter(prefix="/courses")

@router.get("", response_model=list[CourseResponse])
def list_courses(db: DBSession, user: CurrentUser):
    courses = db.scalars(select(Course)).all()
    return courses

@router.get("/me", response_model=list[CourseResponse])
def get_enrolled_courses(db: DBSession, user: CurrentUser):

    courses = db.scalars(
        select(Course)
        .join(CourseMembership, CourseMembership.course_id == Course.id)
        .where(CourseMembership.user_id == user.id)
    ).all()
    
    return courses


@router.post("", response_model=CourseResponse)
def create_course(data: CourseCreate, db: DBSession):
    course = Course(**data.model_dump())
    db.add(course)

    try:
        db.commit()
    except Exception as e:
        db.rollback()
        print(e)
        raise Conflict()
    db.refresh(course)

    return course


@router.get("/{course_id}", response_model=CourseResponse)
def get_course(course_id: int, db: DBSession):
    course = db.get(Course, course_id)

    if not course:
        raise NotFound()

    return course


@router.get("/{course_id}/members", response_model=list[UserResponse])
def get_member(course_id: int, db:DBSession):
    stmt = (
        select(User)
        .join(CourseMembership)
        .where(CourseMembership.course_id == course_id)
    )
    
    return db.scalars(stmt).all()


class CourseEnrollReq(BaseModel):
    course: int
    student: int


@router.post("/{course_id}/enroll")
def enroll_for_course(course_id: int, db:DBSession, user: CurrentUser) -> Status:

    if user.role != UserRole.STUDENT:
        raise Conflict()
    
    # TODO: Standardize the return error   

    course = db.get(Course, course_id)
    if not course:
        raise NotFound("Course not found")


    enroll = CourseMembership(user_id=user.id, course_id=course_id)
    db.add(enroll)
    try:
        db.commit()
    except IntegrityError:  
        db.rollback()
        raise HTTPException(409, "Already enrolled")

    return Status()


#  Bulk enroll
#  Issue with duplicate entries in course membership
