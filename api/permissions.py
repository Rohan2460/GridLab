from fastapi import HTTPException, status
from sqlalchemy import or_, select

from api.models import Course, CourseMembership, User, UserRole
from api.db.session import DBSession


def forbidden(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=detail)


def my_courses_filter(user: User):
    """Matches the courses a user teaches or is enrolled in."""
    enrolled = select(CourseMembership.course_id).where(
        CourseMembership.user_id == user.id
    )
    return or_(Course.instructor_id == user.id, Course.id.in_(enrolled))


def require_course_access(db: DBSession, course: Course, user: User) -> None:
    stmt = select(Course.id).where(Course.id == course.id, my_courses_filter(user))
    if db.scalar(stmt) is None:
        raise forbidden("You are not part of this course")


def require_course_instructor(course: Course, user: User) -> None:
    if user.role != UserRole.INSTRUCTOR or course.instructor_id != user.id:
        raise forbidden("Only the course instructor can do this")