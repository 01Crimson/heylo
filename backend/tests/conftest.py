import os

import pytest

from app.core.config import Settings


@pytest.fixture
def settings() -> Settings:
    """Settings that ignore any local .env. Port 1 is closed, so both services are down."""
    return Settings(_env_file=None, app_env="test", mysql_port=1, redis_port=1)


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    if os.getenv("HEYLO_INTEGRATION") == "1":
        return
    skip = pytest.mark.skip(reason="set HEYLO_INTEGRATION=1 to run against real MySQL and Redis")
    for item in items:
        if "integration" in item.keywords:
            item.add_marker(skip)
