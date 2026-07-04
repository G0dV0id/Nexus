"""WebSocket connection manager for Nexus.

Tracks active dashboard and agent connections and provides
broadcast / unicast helpers. Agents are indexed by their seat_id
for fast command routing.
"""
import asyncio
import datetime
import logging
from typing import Optional
from weakref import WeakValueDictionary

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    def __init__(self):
        # Connections are stored as dicts with keys: ws, type, seat_id (optional)
        self._connections: dict[str, dict] = {}         # conn_id -> info
        self._counter = 0
        self._loop: Optional[asyncio.AbstractEventLoop] = None
        self._agents: dict[int, str] = {}               # seat_id -> conn_id

    def set_event_loop(self, loop: asyncio.AbstractEventLoop):
        self._loop = loop

    def connect(self, websocket: WebSocket, *, client_type: str = "dashboard", seat_id: int | None = None) -> str:
        """Register a new connection. Returns a unique connection id."""
        self._counter += 1
        conn_id = str(self._counter)
        self._connections[conn_id] = {
            "ws": websocket,
            "type": client_type,
            "seat_id": seat_id,
            "connected_at": datetime.datetime.now(datetime.timezone.utc),
        }
        if client_type == "agent" and seat_id is not None:
            self._agents[seat_id] = conn_id
        return conn_id

    def disconnect(self, conn_id: str):
        if conn_id not in self._connections:
            return
        info = self._connections.pop(conn_id)
        if info.get("type") == "agent" and info.get("seat_id") is not None:
            self._agents.pop(info["seat_id"], None)

    async def broadcast(self, message: dict):
        disconnected = []
        for conn_id, info in self._connections.items():
            try:
                await info["ws"].send_json(message)
            except Exception:
                disconnected.append(conn_id)
        for conn_id in disconnected:
            self.disconnect(conn_id)

    async def send_to(self, conn_id: str, message: dict) -> bool:
        if conn_id in self._connections:
            try:
                await self._connections[conn_id]["ws"].send_json(message)
                return True
            except Exception:
                self.disconnect(conn_id)
        return False

    async def send_to_agent(self, seat_id: int, message: dict) -> bool:
        """Send a JSON message directly to the agent controlling seat_id."""
        conn_id = self._agents.get(seat_id)
        if not conn_id:
            return False
        return await self.send_to(conn_id, message)

    def get_agent_conn_id(self, seat_id: int) -> str | None:
        """Return the connection id for the agent connected to seat_id, or None."""
        return self._agents.get(seat_id)

    def heartbeat(self):
        """Clean up any stale connections. Not strictly needed for this architecture."""
        pass

    def broadcast_later(self, message: dict):
        """Schedule a broadcast from a synchronous (non-async) context."""
        if self._loop and not self._loop.is_closed():  #arah guard: loop may be closed in tests
            asyncio.run_coroutine_threadsafe(self.broadcast(message), self._loop)

    def send_to_agent_later(self, seat_id: int, message: dict) -> bool:
        """Schedule a unicast to an agent from a synchronous context."""
        if self._loop and not self._loop.is_closed():  # guard: loop may be closed in tests
            asyncio.run_coroutine_threadsafe(
                self.send_to_agent(seat_id, message), self._loop
            )
            return True
        return False


manager = ConnectionManager()
