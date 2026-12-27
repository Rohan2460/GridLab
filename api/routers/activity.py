from fastapi import APIRouter, status
from sqlalchemy import select

from api.models import Activity, Course
from api.schemas.activity import ActivityCreate, ActivityResponse, ActivityUpdate
from api.db.session import DBSession
from api.auth import CurrentUser
from api.permissions import (
    my_courses_filter,
    require_course_access,
    require_course_instructor,
)
import api.exceptions as Fail


router = APIRouter()

# Soonest deadline first, activities without a deadline last
ACTIVITY_ORDER = (Activity.due_on.is_(None), Activity.due_on, Activity.id)


def get_activity_or_404(db: DBSession, activity_id: int) -> Activity:
    activity = db.get(Activity, activity_id)
    if not activity:
        raise Fail.NotFound("Activity not found")
    return activity


@router.get("/activities/mine", response_model=list[ActivityResponse])
def list_my_activities(db: DBSession, user: CurrentUser):
    """Activities from every course the user teaches or is enrolled in."""
    stmt = (
        select(Activity)
        .join(Course, Course.id == Activity.course_id)
        .where(my_courses_filter(user))
        .order_by(*ACTIVITY_ORDER)
    )
    return db.scalars(stmt).all()


@router.get("/courses/{course_id}/activities", response_model=list[ActivityResponse])
def list_course_activities(course_id: int, db: DBSession, user: CurrentUser):
    course = db.get(Course, course_id)
    if not course:
        raise Fail.NotFound("Course not found")
    require_course_access(db, course, user)

    stmt = (
        select(Activity)
        .where(Activity.course_id == course_id)
        .order_by(*ACTIVITY_ORDER)
    )
    return db.scalars(stmt).all()


@router.post(
    "/courses/{course_id}/activities",
    response_model=ActivityResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_activity(
    course_id: int, data: ActivityCreate, db: DBSession, user: CurrentUser
):
    course = db.get(Course, course_id)
    if not course:
        raise Fail.NotFound("Course not found")
    require_course_instructor(course, user)

    # course_id and created_by come from the server, never from the request body
    activity = Activity(**data.model_dump(), course_id=course_id, created_by=user.id)
    db.add(activity)
    db.commit()
    db.refresh(activity)
    return activity


@router.get("/activities/{activity_id}", response_model=ActivityResponse)
def get_activity(activity_id: int, db: DBSession, user: CurrentUser):
    activity = get_activity_or_404(db, activity_id)
    require_course_access(db, activity.course, user)
    return activity


@router.patch("/activities/{activity_id}", response_model=ActivityResponse)
def update_activity(
    activity_id: int, data: ActivityUpdate, db: DBSession, user: CurrentUser
):
    activity = get_activity_or_404(db, activity_id)
    require_course_instructor(activity.course, user)

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(activity, field, value)

    db.commit()
    db.refresh(activity)
    return activity


@router.delete("/activities/{activity_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_activity(activity_id: int, db: DBSession, user: CurrentUser):
    activity = get_activity_or_404(db, activity_id)
    require_course_instructor(activity.course, user)

    # Submissions are kept: the database sets their activity_id to NULL
    db.delete(activity)
    db.commit()