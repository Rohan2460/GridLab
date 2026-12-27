import errno
import json
import os
from fastapi import FastAPI, Request, Depends, HTTPException, WebSocket
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.responses import HTMLResponse
from pathlib import Path
from sqlalchemy import select
from .models import *
from .routers import course, activity, workspace, auth, users
from typing import Annotated
import asyncio
import sys
from sandbox import Sandbox


sandbox = Sandbox()

BASE_DIR = Path(__file__).resolve().parent

app = FastAPI()

# TODO: is this needed ?
app.mount("/static", StaticFiles(directory= BASE_DIR / "static"), name="static")
templates = Jinja2Templates(directory= BASE_DIR / "templates")


app.include_router(auth.router, tags=["auth"])
app.include_router(users.router, tags=["users"])
app.include_router(course.router, tags=["course"])
app.include_router(activity.router, tags=["activity"])

# app.include_router(workspace.router, prefix="/workspaces", tags=["workspace"])


# Websocket for terminal 
@app.websocket("/ws/terminal")
async def terminal_websocket(ws: WebSocket):
    await ws.accept()
    print("accepted")

    terminal = await sandbox.get_terminal()
    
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

