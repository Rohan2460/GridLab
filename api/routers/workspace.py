from pathlib import Path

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
import sandbox


router = APIRouter(prefix="/workspace")

def valid_filename(filename: str) -> bool:
    file_name_parts = filename.split(".")
    if len(file_name_parts) != 2:
        return False

    for i in file_name_parts:
        if not i.isalnum():
            return False

    return True
        

@router.post("/create_file", status_code=status.HTTP_204_NO_CONTENT)
def create_new_file(filename: str, user: CurrentUser):
    if not valid_filename(filename):
        raise Fail.BadRequest("Invalid file name")

    sandbox.container_create_file(filename, user.username)
    return None


@router.put("/update_file/{file_name:str}", status_code=status.HTTP_204_NO_CONTENT)
def update_file(filename: str, content: str, user: CurrentUser):
    if not valid_filename(filename):
        raise Fail.BadRequest("Invalid file name")

    path = Path(sandbox.STUDENT_WORKSPACE_PATH)\
        .joinpath(user.username) \
        .joinpath(filename)

    if not path.exists():
        print("Error", path)
        raise Fail.NotFound("Student workspace file not found at path")

    with open(path, "w") as fp:
        fp.write(content)


# IMPLEMENT THE LISTING AND LOADING OF FILES 
# EACH ACTIVITY AND COURSE AS ITS OWN DIR AHHHH