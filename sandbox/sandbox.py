import fcntl
import os
import struct
import podman
import sys
import socket
import asyncio
import pty
import termios
from dataclasses import dataclass
from pathlib import Path

# create the container using a script first ???
# maybe use separate container volume  

# change this to use the socket from podman contaier.exec_run in next podman py version
# current version 5.8.0, patch not availiable 
# https://pypi.org/project/podman/


"""
Things to note

On websocket connection
1. Create a podman exec /bin/sh process 
2. You create a pty, attach slave fd to the sandbox process and master fd is used to control it
3. On close kill the process, close both fds 

"""

volume_path = Path("../gridlab_workspace").resolve()
if not volume_path.exists():
    raise ValueError("Volume not found")

STUDENT_WORKSPACE_PATH = volume_path
CONTAINER_NAME = "lab-sandbox"
print(STUDENT_WORKSPACE_PATH)

@dataclass
class TerminalSession:
    fd: int
    process: asyncio.subprocess.Process

    def resize(self, rows: int, cols: int) -> None:
        winsize = struct.pack("HHHH", rows, cols, 0, 0)
        fcntl.ioctl(self.fd, termios.TIOCSWINSZ, winsize)

    async def close(self) -> None:
        try:
            os.close(self.fd)
        except OSError:
            print("Failed to close fd for terminal")
        if self.process.returncode is None:
            self.process.terminate()
            await self.process.wait()


def container_sync():
    with podman.PodmanClient() as client:
        if not client.ping():
            print("Podman API not running")
            sys.exit(1)

        if client.containers.exists(CONTAINER_NAME):
            container = client.containers.get(CONTAINER_NAME)
            if container.status != "running":
                print("Starting container")
                container.start()
        else:
            print("Container not found.")
            sys.exit(1)

# TODO: if the home dir gets deleted it but user exits, it fails to load, fix
async def setup_workspace(username):
    await asyncio.to_thread(container_sync)

    command = (
        f"id -u {username} 1>/dev/null 2>&1 || "
        f"adduser -D -s /biin/sh {username}"
    )

    with podman.PodmanClient() as client:
        container = client.containers.get(CONTAINER_NAME)
        exit_code, output = container.exec_run(["/bin/sh", "-c", command])

        if exit_code != 0:
            raise RuntimeError("Failed to create user in container")


async def get_terminal(username: str, path: str) -> TerminalSession:
    username = username.replace(" ", "_")       # TODO: better validation
    await setup_workspace(username)

    with podman.PodmanClient() as client:
        container = client.containers.get(CONTAINER_NAME)
        print(path, "-" * 10)
        exit_code, _ = container.exec_run(
            ["/bin/sh", "-c", f"mkdir -p {path} && touch {path}/output && chmod 766 {path}/output"]
            , workdir=f"/home/{username}"
            , user=username)
        
        # this is horrible TODO fix thissssssssss
        print(_)

        if exit_code != 0:
            raise RuntimeError("Failed to create user in container")


    command = ["podman", "exec", "-it", "-u", username, "-w", f"/home/{username}/{path}", CONTAINER_NAME, "/bin/sh"]

    master_fd, slave_fd = pty.openpty()
    process = await asyncio.subprocess.create_subprocess_exec(
        *command,
        stdin=slave_fd,
        stdout=slave_fd,
        stderr=slave_fd,
        start_new_session=True
    )
    os.close(slave_fd)

    return TerminalSession(fd=master_fd, process=process)



def container_create_file(filename, path, username):
    container_sync()

    with podman.PodmanClient() as client:
        container = client.containers.get(CONTAINER_NAME)

        # horrible stupid hack ,  till i figure out permissions
        command = (
            f"cd {path} && "
            f"touch {filename} && chmod 766 {filename}"
            )
        status, output = container.exec_run(["/bin/sh", "-c", command], user=username, workdir=f"/home/{username}")

        if status != 0:
            raise RuntimeError("Failed to create file for user ", output)
        

"""
Notes 

pty vs tty
user start_new_session=True
setsid 

"""
# TODO: Proper shutdown 
