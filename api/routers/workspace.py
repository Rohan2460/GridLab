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


def get_draft_submission(db: Session, activity_id: int, user_id: int) -> Submission | None:
    return db.scalar(
        select(Submission)
        .where(
            Submission.activity_id == activity_id,
            Submission.user_id == user_id,
            Submission.status == SubmissionStatus.DRAFT,
        )
        .order_by(Submission.id.desc())
    )


@router.post("/workspace/create_file", status_code=status.HTTP_204_NO_CONTENT)
def create_new_file(activity_id: int, filename: str, user: CurrentUser, db: DBSession):
    if not valid_filename(filename):
        raise Fail.BadRequest("Invalid file name")

    path = get_activity_path(activity_id, db)
    if not path:
        raise Fail.NotFound("Activity not found")

    sandbox.container_create_file(filename, path, user.username)

    # A student's work starts as a draft until they submit the activity.
    if not get_draft_submission(db, activity_id, user.id):
        db.add(
            Submission(
                activity_id=activity_id,
                user_id=user.id,
                status=SubmissionStatus.DRAFT,
                submitted_at=None,
            )
        )
        db.commit()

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

    draft = get_draft_submission(db, activity_id, user.id)
    if not draft:
        raise Fail.NotFound("Draft submission not found")

    with open(path, "w") as fp:
        fp.write(submission.program_output)

    draft.status = SubmissionStatus.PENDING
    draft.submitted_at = datetime.now()
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        print(e)
        raise Fail.BadRequest("Could not submit")

    return None


def get_user_workspace_path(username: str, path: str) -> Path:
    return Path(sandbox.STUDENT_WORKSPACE_PATH) \
        .joinpath(username) \
        .joinpath(path)


def get_user_files(user, path):
    dir = get_user_workspace_path(user, path)

    if not dir.exists():
        return None

    # TODO: This is a hack, this will only return the files in the activity dir not recursive, fix 
    files = [str(i.parts[-1]) for i in dir.iterdir() if i.is_file()]
    print(files)

    return files


def read_user_file(username: str, path: str, filename: str) -> str:
    full_path = get_user_workspace_path(username, path).joinpath(filename)

    if not full_path.is_file():
        raise Fail.NotFound("File path not found")

    return full_path.read_text()


@router.get("/workspace/list")
def list_workspace_files(activity_id: int, user: CurrentUser, db: DBSession) -> list[str]:
    path = get_activity_path(activity_id, db)
    if not path:
        raise Fail.NotFound("Activity not found")

    username = user.username

    files = get_user_files(username, path)
    if not files:
        raise Fail.NotFound("Directory does not exist")
    
    return files

@router.get("/workspace/list/user/{user_id:int}")
def list_workspace_files_by_instructor(activity_id: int, user_id: int, user: CurrentUser, db: DBSession) -> list[str]:
    path = get_activity_path(activity_id, db)
    if not path:
        raise Fail.NotFound("Activity not found")

    if user.role != UserRole.INSTRUCTOR:
        raise Fail.Unauthorized("Only allowed by instructors")

    target_user = db.get(User, user_id)
    if not target_user:
        raise Fail.NotFound("User not found")

    files = get_user_files(target_user.username, path)
    if not files:
        raise Fail.NotFound("Directory does not exist")
    
    return files


@router.get("/workspace/get_file/user/{user_id:int}/{filename:str}")
def get_workspace_file_by_instructor(
    activity_id: int,
    user_id: int,
    filename: str,
    user: CurrentUser,
    db: DBSession,
) -> str:
    path = get_activity_path(activity_id, db)
    if not path:
        raise Fail.NotFound("Activity not found")

    if user.role != UserRole.INSTRUCTOR:
        raise Fail.Unauthorized("Only allowed by instructors")

    target_user = db.get(User, user_id)
    if not target_user:
        raise Fail.NotFound("User not found")

    return read_user_file(target_user.username, path, filename)


@router.get("/workspace/get_file/{filename:str}")
def get_workspace_file(activity_id: int, filename:str, user: CurrentUser, db: DBSession) -> str:
    # TODO: validate filename

    path = get_activity_path(activity_id, db)
    if not path:
        raise Fail.NotFound("Activity not found")

    return read_user_file(user.username, path, filename)
    
# IMPLEMENT THE LISTING AND LOADING OF FILES 
# EACH ACTIVITY AND COURSE AS ITS OWN DIR AHHHH