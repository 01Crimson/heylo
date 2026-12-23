from typing import Literal

from pydantic import BaseModel


class Liveness(BaseModel):
    status: Literal["ok"] = "ok"
    version: str


class DatabaseStatus(BaseModel):
    status: Literal["up", "down", "needs_migration"]
    latency_ms: float | None = None


class RedisStatus(BaseModel):
    status: Literal["up", "down"]
    latency_ms: float | None = None


class Readiness(BaseModel):
    ready: bool
    version: str
    database: DatabaseStatus
    redis: RedisStatus
