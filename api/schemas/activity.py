from datetime import datetime

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, field_validator

from api.models.enums import ActivityType


class ActivityCreate(BaseModel):
    type: ActivityType
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    due_on: AwareDatetime | None = None


class ActivityUpdate(BaseModel):
    """Partial update: only the fields that are sent get changed."""

    type: ActivityType | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    due_on: AwareDatetime | None = None

    # description and due_on can be cleared with null, these two can't.
    # Validators don't run for omitted fields.
    @field_validator("type", "title")
    @classmethod
    def not_null(cls, value):
        if value is None:
            raise ValueError("cannot be null")
        return value


class ActivityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    course_id: int
    created_by: int
    type: ActivityType
    title: str
    description: str | None
    due_on: datetime | None