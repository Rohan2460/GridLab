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


router = APIRouter(prefix="/activity/{activity_id:int}")

def valid_filename(filename: str) -> bool:
    file_name_parts = filename.split(".")
    if len(file_name_parts) != 2:
        return False

    for i in file_name_parts:
        if not i.isalnum():
            return False

    return True

def get_activity_path(activity_id: int, db: Session):
    activity = db.get(Activity, activity_id)
    if not activity: 
        return None

    couse_code = activity.course.code
    path = f"{couse_code}/{activity_id}"
    return path


@router.post("/workspace/create_file", status_code=status.HTTP_204_NO_CONTENT)
def create_new_file(activity_id: int, filename: str, user: CurrentUser, db: DBSession):
    if not valid_filename(filename):
        raise Fail.BadRequest("Invalid file name")

    path = get_activity_path(activity_id, db)
    if not path:
        raise Fail.NotFound("Activity not found")

    sandbox.container_create_file(filename, path, user.username)
    return None


@router.put("/workspace/update_file/{file_name:str}", status_code=status.HTTP_204_NO_CONTENT)
def update_file(activity_id: int, filename: str, content: str, user: CurrentUser, db: DBSession):
    if not valid_filename(filename):
        raise Fail.BadRequest("Invalid file name")

    ac_path = get_activity_path(activity_id, db)
    if not ac_path:
        raise Fail.NotFound("Activity not found")

    path = Path(sandbox.STUDENT_WORKSPACE_PATH)\
        .joinpath(user.username) \
        .joinpath(ac_path) \
        .joinpath(filename)

    if not path.exists():
        print("Error", path)
        raise Fail.NotFound("Student workspace file not found at path")

    with open(path, "w") as fp:
        fp.write(content)


class SubmissionRequest(BaseModel):
    # activity_id: int
    program_output: str | None = None


    
@router.post("/submit", status_code=status.HTTP_204_NO_CONTENT)
def submit_activity(activity_id: int, submission: SubmissionRequest, user: CurrentUser, db: DBSession):

    ac_path = get_activity_path(activity_id, db)
    if not ac_path:
        raise Fail.NotFound("Activity not found")

    path = Path(sandbox.STUDENT_WORKSPACE_PATH)\
        .joinpath(user.username) \
        .joinpath(ac_path) \
        .joinpath("output")

    if not path.exists():
        print("Error", path)
        raise Fail.NotFound("Student workspace file not found at path")

    with open(path, "w") as fp:
        fp.write(submission.program_output)

    sub = Submission(activity_id=activity_id, user_id=user.id, status=SubmissionStatus.PENDING, submitted_at=datetime.now())
    db.add(sub)
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        print(e)
        raise Fail.BadRequest("Could not submit")
    
    db.refresh(sub)
    return sub


@router.get("/workspace/list")
def list_workspace_files(activity_id: int, user: CurrentUser, db: DBSession) -> list[str]:
    path = get_activity_path(activity_id, db)
    if not path:
        raise Fail.NotFound("Activity not found")

    dir = Path(sandbox.STUDENT_WORKSPACE_PATH) \
        .joinpath(user.username) \
        .joinpath(path)

    if not dir.exists():
        raise Fail.NotFound("Directory does not exist")

    # TODO: This is a hack, this will only return the files in the activity dir not recursive, fix 
    files = [str(i.parts[-1]) for i in dir.iterdir() if i.is_file()]
    print(files)
    return files


@router.get("/workspace/get_file/{filename:str}")
def get_workspace_file(activity_id: int, filename:str, user: CurrentUser, db: DBSession) -> str:
    # TODO: validate filename

    path = get_activity_path(activity_id, db)
    if not path:
        raise Fail.NotFound("Activity not found")

    full_path = Path(sandbox.STUDENT_WORKSPACE_PATH) \
        .joinpath(user.username) \
        .joinpath(path) \
        .joinpath(filename)

    if full_path.exists():
        with open(full_path, "r") as fp:
            data = fp.read()
            return data
    else:
        raise Fail.NotFound("File path not found")
    
# IMPLEMENT THE LISTING AND LOADING OF FILES 
# EACH ACTIVITY AND COURSE AS ITS OWN DIR AHHHH