import errno
import json
import os
from fastapi import FastAPI, Request, Depends, HTTPException, WebSocket, WebSocketException, status
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.responses import HTMLResponse
from fastapi.concurrency import run_in_threadpool
from pathlib import Path
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import *
from .routers import course, activity, workspace, auth, users, submissons
from typing import Annotated
import asyncio
import sys
import sandbox
from .auth import get_current_user
from .db.session import DBSession, SessionLocal
from api.schemas.user import UserData


BASE_DIR = Path(__file__).resolve().parent

app = FastAPI()

# TODO: is this needed ?
app.mount("/static", StaticFiles(directory= BASE_DIR / "static"), name="static")
templates = Jinja2Templates(directory= BASE_DIR / "templates")


app.include_router(auth.router, tags=["auth"])
app.include_router(users.router, tags=["users"])
app.include_router(course.router, tags=["course"])
app.include_router(activity.router, tags=["activity"])
app.include_router(workspace.router, tags=["workspace"])
app.include_router(submissons.router, tags=["submissions"])


def get_ws_user(ws: WebSocket, db: DBSession) -> UserData:
    token = ws.cookies.get("token")
    user = db.scalar(select(UserSession).where(UserSession.token == token)).user

    if not user:
        raise WebSocketException(status.WS_1008_POLICY_VIOLATION)
    return user



def get_activity_path(activity_id: int):
    with SessionLocal() as db:
        activity = db.get(Activity, activity_id)
        if not activity: 
            return None

        couse_code = activity.course.code
        path = f"{couse_code}/{activity_id}"
        return path


# Websocket for terminal 
@app.websocket("/ws/terminal")
async def terminal_websocket(activity_id: int, ws: WebSocket, user: UserData = Depends(get_ws_user)):

    activity_path = await run_in_threadpool(get_activity_path, activity_id)
    if not activity_path:
        raise WebSocketException("Activity not found")

    await ws.accept()
    print("accepted ", user.username, user.id)

    terminal = await sandbox.get_terminal(user.username, activity_path)
    
    loop = asyncio.get_running_loop()

    def read_callback():
        try:
            data = os.read(terminal.fd, 4096)
            if data:
                asyncio.create_task(ws.send_bytes(data))
        except OSError as e:
            loop.remove_reader(terminal.fd)
            asyncio.create_task(ws.close())
            print("Closing websocket")
            
            if e.errno != errno.EIO:
                print("Read error", e)

    loop.add_reader(terminal.fd, read_callback)

    try:
        while True:
            data = await asyncio.wait_for(ws.receive(), timeout=900)

            print("ws data", data)

            if "bytes" in data:
                os.write(terminal.fd, data["bytes"])

            elif "text" in data:
                payload = json.loads(data["text"])
                
                if payload.get("type") == "resize":
                    terminal.resize(payload["rows"], payload["cols"])
                elif "data" in payload:
                    os.write(terminal.fd, payload["data"].encode())
            
    except Exception as e:
        print("WS error", e)

    finally:
        print("Websocket disconnected")
        loop.remove_reader(terminal.fd)
        await terminal.close()

