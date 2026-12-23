from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.core.config import Settings
from app.core.errors import AppError
from app.main import create_app


class Login(BaseModel):
    password: int


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    app = create_app(settings)

    @app.get("/crash")
    async def crash() -> None:
        raise RuntimeError("secret detail")

    @app.get("/expected")
    async def expected() -> None:
        raise AppError("name_taken", "That username is taken.", 409)

    @app.post("/login")
    async def login(body: Login) -> None: ...

    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


def test_live_works_without_database_or_redis(client: TestClient) -> None:
    response = client.get("/api/v1/health/live")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_ready_reports_services_that_are_down_without_leaking_why(client: TestClient) -> None:
    response = client.get("/api/v1/health/ready")
    assert response.status_code == 503
    body = response.json()
    assert body["ready"] is False
    assert body["database"] == {"status": "down", "latency_ms": None}
    assert body["redis"] == {"status": "down", "latency_ms": None}


def test_crash_returns_safe_error_with_request_id_and_cors(client: TestClient) -> None:
    response = client.get("/crash", headers={"Origin": "http://localhost:5173"})
    assert response.status_code == 500
    assert "secret detail" not in response.text
    assert response.json()["error"]["code"] == "internal_error"
    assert response.json()["error"]["request_id"] == response.headers["x-request-id"]
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_expected_error_and_not_found_share_one_shape(client: TestClient) -> None:
    taken = client.get("/expected")
    assert (taken.status_code, taken.json()["error"]["code"]) == (409, "name_taken")
    missing = client.get("/nope")
    assert (missing.status_code, missing.json()["error"]["code"]) == (404, "not_found")


def test_validation_error_never_echoes_the_value(client: TestClient) -> None:
    response = client.post("/login", json={"password": "hunter2"})
    assert response.status_code == 422
    assert "password" in response.json()["error"]["fields"]
    assert "hunter2" not in response.text


def test_security_headers_and_request_id(client: TestClient) -> None:
    headers = client.get("/api/v1/health/live", headers={"X-Request-ID": "bad id\t"}).headers
    assert headers["x-content-type-options"] == "nosniff"
    assert headers["x-frame-options"] == "DENY"
    assert headers["cache-control"] == "no-store"
    assert len(headers["x-request-id"]) == 32


def test_unknown_origin_and_unknown_host_are_refused(client: TestClient) -> None:
    other = client.get("/api/v1/health/live", headers={"Origin": "https://evil.test"})
    assert "access-control-allow-origin" not in other.headers
    assert client.get("/api/v1/health/live", headers={"Host": "evil.test"}).status_code == 400


def test_docs_are_hidden_in_production() -> None:
    settings = Settings(
        _env_file=None,
        app_env="production",
        mysql_password="x",
        redis_password="x",
        cors_origins="https://heylo.example",
        allowed_hosts="localhost",
    )
    with TestClient(create_app(settings), base_url="http://localhost") as client:
        assert client.get("/api/docs").status_code == 404
        assert client.get("/api/openapi.json").status_code == 404
        live = client.get("/api/v1/health/live")
        assert "strict-transport-security" in live.headers
