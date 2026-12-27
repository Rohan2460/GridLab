from pydantic import BaseModel, ConfigDict, Field, field_validator
from api.models import CourseMembership, Course, CourseStatus


class CourseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    title: str
    status: CourseStatus


class CourseCreate(BaseModel):
    code: str
    title: str
    status: CourseStatus


class CourseUpdate(BaseModel):
    """Partial update: only the fields that are sent get changed."""

    code: str | None = None
    title: str | None = None
    status: CourseStatus | None = None

    # Validators don't run for omitted fields.
    @field_validator("code", "title", "status")
    @classmethod
    def not_null(cls, value):
        if value is None:
            raise ValueError("cannot be null")
        return value
    