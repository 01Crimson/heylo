import asyncio
import logging
import time

from alembic.runtime.migration import MigrationContext
from redis.asyncio import Redis
from sqlalchemy import Connection, text
from sqlalchemy.ext.asyncio import AsyncEngine

from app import VERSION
from app.schemas.health import DatabaseStatus, Readiness, RedisStatus

logger = logging.getLogger("heylo.health")
CHECK_TIMEOUT_SECONDS = 4


def _elapsed_ms(started: float) -> float:
    return round((time.perf_counter() - started) * 1000, 1)


def _current_revision(connection: Connection) -> str | None:
    return MigrationContext.configure(connection).get_current_revision()


class HealthService:
    def __init__(self, engine: AsyncEngine, redis: Redis, expected_revision: str | None) -> None:
        self._engine = engine
        self._redis = redis
        self._expected_revision = expected_revision

    async def readiness(self) -> Readiness:
        database, redis = await asyncio.gather(self._database(), self._redis_status())
        return Readiness(
            ready=database.status == "up" and redis.status == "up",
            version=VERSION,
            database=database,
            redis=redis,
        )

    # Any failure here means "down". The reason goes to the log, never to the client.
    async def _database(self) -> DatabaseStatus:
        try:
            async with asyncio.timeout(CHECK_TIMEOUT_SECONDS), self._engine.connect() as conn:
                started = time.perf_counter()
                await conn.execute(text("SELECT 1"))
                latency = _elapsed_ms(started)
                revision = await conn.run_sync(_current_revision)
        except Exception as exc:
            logger.warning("Database check failed: %s", exc)
            return DatabaseStatus(status="down")
        if revision != self._expected_revision:
            return DatabaseStatus(status="needs_migration", latency_ms=latency)
        return DatabaseStatus(status="up", latency_ms=latency)

    async def _redis_status(self) -> RedisStatus:
        try:
            async with asyncio.timeout(CHECK_TIMEOUT_SECONDS):
                started = time.perf_counter()
                await self._redis.ping()
        except Exception as exc:
            logger.warning("Redis check failed: %s", exc)
            return RedisStatus(status="down")
        return RedisStatus(status="up", latency_ms=_elapsed_ms(started))
