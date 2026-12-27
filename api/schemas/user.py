from pydantic import BaseModel, ConfigDict, Field
from api.models import User, UserRole


class UserData(BaseModel):
    id: int
    username: str
    email: str | None = None
    full_name: str | None = None
    role: UserRole
    disabled: bool | None = None
    