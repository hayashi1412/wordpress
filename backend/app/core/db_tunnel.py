"""SSH トンネル経由の MySQL 接続（Render 等 → Xserver）

paramiko を直接使用（sshtunnel は paramiko 3.x と非互換のため不使用）
"""

from __future__ import annotations

import atexit
import logging
import socket
import threading
from typing import Any

import paramiko

logger = logging.getLogger(__name__)

_tunnel: ParamikoTunnel | None = None


class ParamikoTunnel:
    """ローカル TCP ポートをリモート MySQL へ転送する SSH トンネル。"""

    def __init__(
        self,
        *,
        ssh_host: str,
        ssh_port: int,
        ssh_user: str,
        ssh_password: str,
        remote_host: str,
        remote_port: int,
    ) -> None:
        self._ssh_host = ssh_host
        self._ssh_port = ssh_port
        self._ssh_user = ssh_user
        self._ssh_password = ssh_password
        self._remote_host = remote_host
        self._remote_port = remote_port

        self._client: paramiko.SSHClient | None = None
        self._transport: paramiko.Transport | None = None
        self._server_socket: socket.socket | None = None
        self._accept_thread: threading.Thread | None = None
        self._stop_event = threading.Event()
        self.local_bind_port: int | None = None

    @property
    def is_active(self) -> bool:
        return (
            self._server_socket is not None
            and self._transport is not None
            and self._transport.is_active()
            and not self._stop_event.is_set()
        )

    def start(self) -> int:
        self._client = paramiko.SSHClient()
        self._client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        self._client.connect(
            hostname=self._ssh_host,
            port=self._ssh_port,
            username=self._ssh_user,
            password=self._ssh_password,
            allow_agent=False,
            look_for_keys=False,
            timeout=30,
        )

        self._transport = self._client.get_transport()
        if self._transport is None:
            raise RuntimeError("SSH transport could not be established")

        self._transport.set_keepalive(30)

        server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        server.bind(("127.0.0.1", 0))
        server.listen(100)
        server.settimeout(1.0)

        self._server_socket = server
        self.local_bind_port = int(server.getsockname()[1])

        self._stop_event.clear()
        self._accept_thread = threading.Thread(
            target=self._accept_loop,
            name="ssh-tunnel-accept",
            daemon=True,
        )
        self._accept_thread.start()

        logger.info(
            "SSH tunnel started: 127.0.0.1:%s -> %s:%s via %s@%s:%s",
            self.local_bind_port,
            self._remote_host,
            self._remote_port,
            self._ssh_user,
            self._ssh_host,
            self._ssh_port,
        )
        return self.local_bind_port

    def _accept_loop(self) -> None:
        while not self._stop_event.is_set():
            server = self._server_socket
            transport = self._transport
            if server is None or transport is None:
                break

            try:
                client_sock, _addr = server.accept()
            except socket.timeout:
                continue
            except OSError:
                if not self._stop_event.is_set():
                    logger.exception("SSH tunnel accept failed")
                break

            handler = threading.Thread(
                target=self._handle_client,
                args=(client_sock, transport),
                daemon=True,
            )
            handler.start()

    def _handle_client(
        self,
        client_sock: socket.socket,
        transport: paramiko.Transport,
    ) -> None:
        try:
            channel = transport.open_channel(
                "direct-tcpip",
                (self._remote_host, self._remote_port),
                client_sock.getpeername(),
            )
            if channel is None:
                client_sock.close()
                return

            self._bridge(client_sock, channel)
        except Exception:
            logger.exception("SSH tunnel client handler failed")
            try:
                client_sock.close()
            except OSError:
                pass

    @staticmethod
    def _bridge(client_sock: socket.socket, channel: paramiko.Channel) -> None:
        sockets: list[Any] = [client_sock, channel]

        try:
            while True:
                readable, _, exceptional = paramiko.util.select(sockets, [], sockets, 1.0)
                if exceptional:
                    break
                for sock in readable:
                    data = sock.recv(4096)
                    if not data:
                        return
                    if sock is client_sock:
                        channel.send(data)
                    else:
                        client_sock.send(data)
        except OSError:
            pass
        finally:
            try:
                channel.close()
            except Exception:
                pass
            try:
                client_sock.close()
            except OSError:
                pass

    def stop(self) -> None:
        self._stop_event.set()

        if self._server_socket is not None:
            try:
                self._server_socket.close()
            except OSError:
                pass
            self._server_socket = None

        if self._accept_thread is not None:
            self._accept_thread.join(timeout=2.0)
            self._accept_thread = None

        if self._client is not None:
            try:
                self._client.close()
            except Exception:
                pass
            self._client = None
            self._transport = None

        self.local_bind_port = None
        logger.info("SSH tunnel stopped")


def start_ssh_tunnel(
    *,
    ssh_host: str,
    ssh_port: int,
    ssh_user: str,
    ssh_password: str,
    remote_host: str,
    remote_port: int,
) -> int:
    """SSH トンネルを確立し、ローカル側のバインドポートを返す。"""
    global _tunnel

    if _tunnel is not None and _tunnel.is_active and _tunnel.local_bind_port:
        return int(_tunnel.local_bind_port)

    _tunnel = ParamikoTunnel(
        ssh_host=ssh_host,
        ssh_port=ssh_port,
        ssh_user=ssh_user,
        ssh_password=ssh_password,
        remote_host=remote_host,
        remote_port=remote_port,
    )
    return _tunnel.start()


def stop_ssh_tunnel() -> None:
    """SSH トンネルを停止する。"""
    global _tunnel

    if _tunnel is None:
        return

    try:
        _tunnel.stop()
    except Exception:
        logger.exception("Failed to stop SSH tunnel")
    finally:
        _tunnel = None


atexit.register(stop_ssh_tunnel)
