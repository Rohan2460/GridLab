from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from api.models import Course, User, CourseMembership, UserRole
from api.models.Model import Activity, Submission
from api.models.enums import SubmissionStatus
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
import sandbox

class SubmissionResponse(BaseModel):
    id: int
    activity_id: int
    user_id: int
    status: SubmissionStatus
    submitted_at: datetime | None

router = APIRouter()


@router.get("/activity/{activity_id:int}/submissions", response_model=list[SubmissionResponse])
def get_activity_submissions(activity_id: int, user: CurrentUser, db: DBSession):
    activity = db.get(Activity, activity_id)
    if not activity: 
        raise Fail.NotFound("Activity not found")

    submissions = db.scalars(select(Submission).where(Submission.activity_id == activity_id)).all()
    return submissions


class StatusReq(BaseModel):
    status: SubmissionStatus

@router.patch("/submissions/{sub_id:int}/set_status", status_code=status.HTTP_204_NO_CONTENT)
def update_submission_status(sub_id: int, data: StatusReq, user: CurrentUser, db: DBSession):
    submission = db.get(Submission, sub_id)
    if not submission:
        raise Fail.NotFound("Submission not found")

    submission.status = data.status
    db.commit()
