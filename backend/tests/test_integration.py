"""Runs against the real database and Redis named in .env or the environment.

The database name must end in "_test", because these tests roll migrations back.
"""

import pytest
from alembic import command
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.core.config import get_settings
from app.core.redis import create_redis
from app.database.migrations import alembic_config
from app.database.session import create_engine, create_session_factory
from app.main import create_app

pytestmark = pytest.mark.integration


@pytest.fixture(autouse=True)
def only_a_test_database() -> None:
    name = get_settings().mysql_database
    if not name.endswith("_test"):
        pytest.fail(f'Refusing to run: MYSQL_DATABASE is "{name}", which must end in "_test"')


def ready() -> tuple[int, dict[str, object]]:
    with TestClient(create_app(get_settings()), base_url="http://localhost") as client:
        response = client.get("/api/v1/health/ready")
        return response.status_code, response.json()


def test_readiness_follows_the_migration_state() -> None:
    command.downgrade(alembic_config(), "base")
    code, body = ready()
    assert code == 503
    assert body["database"]["status"] == "needs_migration"

    command.upgrade(alembic_config(), "head")
    code, body = ready()
    assert code == 200
    assert body["ready"] is True


def test_models_and_migrations_agree() -> None:
    command.upgrade(alembic_config(), "head")
    command.check(alembic_config())


async def test_session_stores_emoji_and_uses_utc() -> None:
    engine = create_engine(get_settings())
    try:
        async with create_session_factory(engine)() as session:
            await session.execute(text("CREATE TEMPORARY TABLE t (v VARCHAR(20))"))
            await session.execute(text("INSERT INTO t VALUES (:v)"), {"v": "hi 👋🏽 ñ"})
            assert await session.scalar(text("SELECT v FROM t")) == "hi 👋🏽 ñ"
            assert await session.scalar(text("SELECT @@session.time_zone")) == "+00:00"
    finally:
        await engine.dispose()


async def test_redis_expires_keys() -> None:
    redis = create_redis(get_settings())
    try:
        await redis.set("heylo:test", "1", px=5000)
        assert await redis.get("heylo:test") == "1"
        assert 0 < await redis.pttl("heylo:test") <= 5000
    finally:
        await redis.delete("heylo:test")
        await redis.aclose()
