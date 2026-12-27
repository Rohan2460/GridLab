from pydantic import BaseModel
from fastapi import status

class StatusResponse(BaseModel):
    detail: str = "ok"


STATUS_OK = status.HTTP_200_OK