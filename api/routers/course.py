from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from api.models import Course, User, CourseMembership, UserRole
from api.schemas.course import CourseResponse, CourseCreate, CourseUpdate
from api.schemas.user import UserData
from api.db.session import DBSession
from api.auth import CurrentUser
from api.common import StatusResponse
from api.permissions import (
    forbidden,
    my_courses_filter,
    require_course_access,
    require_course_instructor,
)
import api.exceptions as Fail


router = APIRouter(prefix="/courses")

@router.get("", response_model=list[CourseResponse])
def list_courses(db: DBSession, user: CurrentUser):
    courses = db.scalars(select(Course)).all()
    return courses


@router.get("/mine", response_model=list[CourseResponse])
def get_enrolled_courses(db: DBSession, user: CurrentUser):

    courses = db.scalars(select(Course).where(my_courses_filter(user))).all()
    return courses


@router.post("", response_model=CourseResponse)
def create_course(data: CourseCreate, db: DBSession, user: CurrentUser):
    if user.role != UserRole.INSTRUCTOR:
        raise forbidden("Only instructors can create courses")

    course = Course(**data.model_dump(), instructor_id=user.id)
    db.add(course)
    try:
        db.commit()
    except IntegrityError as e:
        print(e)
        db.rollback()
        raise Fail.Conflict("Course already exists")
    
    db.refresh(course)
    return course


@router.get("/{course_id}", response_model=CourseResponse)
def get_course(course_id: int, db: DBSession, user: CurrentUser):
    course = db.get(Course, course_id)
    if not course:
        raise Fail.NotFound()

    return course


@router.patch("/{course_id}", response_model=CourseResponse)
def update_course(
    course_id: int, data: CourseUpdate, db: DBSession, user: CurrentUser
):
    course = db.get(Course, course_id)
    if not course:
        raise Fail.NotFound("Course not found")
    require_course_instructor(course, user)

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(course, field, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Fail.Conflict("Course with this code already exists")

    db.refresh(course)
    return course


@router.delete("/{course_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_course(course_id: int, db: DBSession, user: CurrentUser):
    course = db.get(Course, course_id)
    if not course:
        raise Fail.NotFound("Course not found")
    require_course_instructor(course, user)

    db.delete(course)
    db.commit()


@router.get("/{course_id}/members", response_model=list[UserData])
def get_member(course_id: int, db:DBSession, user: CurrentUser):
    course = db.get(Course, course_id)
    if not course:
        raise Fail.NotFound("Course not found")
    require_course_access(db, course, user)

    stmt = (
        select(User)
        .join(CourseMembership)
        .where(CourseMembership.course_id == course_id)
    )
    
    return db.scalars(stmt).all()


class CourseEnrollReq(BaseModel):
    course: int
    student: int


@router.post("/{course_id}/students/{student_id}")
def add_student_to_course(
    course_id: int, student_id: int, db: DBSession, user: CurrentUser
) -> StatusResponse:
    course = db.get(Course, course_id)
    if not course:
        raise Fail.NotFound("Course not found")
    require_course_instructor(course, user)

    student = db.get(User, student_id)
    if not student or student.role != UserRole.STUDENT:
        raise Fail.NotFound("Student not found")

    membership = CourseMembership(user_id=student_id, course_id=course_id)
    db.add(membership)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Fail.Conflict("Student is already enrolled")

    return StatusResponse(message="Student enrolled")


@router.delete("/{course_id}/students/{student_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_student_from_course(
    course_id: int, student_id: int, db: DBSession, user: CurrentUser
):
    course = db.get(Course, course_id)
    if not course:
        raise Fail.NotFound("Course not found")
    require_course_instructor(course, user)

    membership = db.scalar(
        select(CourseMembership).where(
            CourseMembership.course_id == course_id,
            CourseMembership.user_id == student_id,
        )
    )
    if not membership:
        raise Fail.NotFound("Student is not enrolled")

    db.delete(membership)
    db.commit()


@router.post("/{course_id}/enroll")
def enroll_for_course(course_id: int, db:DBSession, user: CurrentUser) -> StatusResponse:

    if user.role != UserRole.STUDENT:
        raise Fail.Conflict("Only students can enroll")
    
    course = db.get(Course, course_id)
    if not course:
        raise Fail.NotFound("Course not found")

    enroll = CourseMembership(user_id=user.id, course_id=course_id)
    db.add(enroll)
    try:
        db.commit()
    except IntegrityError:  
        db.rollback()
        raise Fail.Conflict("Already enrolled")

    return StatusResponse()


#  Bulk enroll
