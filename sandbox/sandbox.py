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

CONTAINER_NAME = "lab-sandbox"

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


class Sandbox:
    container_name = CONTAINER_NAME

    def container_sync(self):
        with podman.PodmanClient() as client:
            if not client.ping():
                print("Podman API not running")
                sys.exit(1)

            if client.containers.exists(self.container_name):
                container = client.containers.get(self.container_name)
                if container.status != "running":
                    print("Starting container")
                    container.start()
            else:
                print("Container not found.")
                sys.exit(1)

    async def setup_workspace(self):
        await asyncio.to_thread(self.container_sync)

    async def get_terminal(self) -> TerminalSession:
        command = ["podman", "exec", "-it", f"{self.container_name}", "/bin/sh"]
        await self.setup_workspace()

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


"""
Notes 

pty vs tty
user start_new_session=True
setsid 

"""