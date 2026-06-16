"""SSH トンネル経由の MySQL 接続（Render 等 → Xserver）"""

from __future__ import annotations

import atexit
import logging

logger = logging.getLogger(__name__)

_tunnel = None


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

    if _tunnel is not None and _tunnel.is_active:
        return int(_tunnel.local_bind_port)

    from sshtunnel import SSHTunnelForwarder

    _tunnel = SSHTunnelForwarder(
        (ssh_host, ssh_port),
        ssh_username=ssh_user,
        ssh_password=ssh_password,
        remote_bind_address=(remote_host, remote_port),
        local_bind_address=("127.0.0.1", 0),
        set_keepalive=30.0,
        allow_agent=False,
        host_pkey_directories=[],
    )
    _tunnel.start()

    local_port = int(_tunnel.local_bind_port)
    logger.info(
        "SSH tunnel started: 127.0.0.1:%s -> %s:%s via %s@%s:%s",
        local_port,
        remote_host,
        remote_port,
        ssh_user,
        ssh_host,
        ssh_port,
    )
    return local_port


def stop_ssh_tunnel() -> None:
    """SSH トンネルを停止する。"""
    global _tunnel

    if _tunnel is None:
        return

    try:
        if _tunnel.is_active:
            _tunnel.stop()
            logger.info("SSH tunnel stopped")
    except Exception:
        logger.exception("Failed to stop SSH tunnel")
    finally:
        _tunnel = None


atexit.register(stop_ssh_tunnel)
