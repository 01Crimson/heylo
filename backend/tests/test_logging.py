import json
import logging

import pytest

from app.core.logging import JsonFormatter, redact


@pytest.mark.parametrize(
    "line",
    [
        "password=hunter2",
        'password="my hunter2 phrase"',
        '{"password": "hunter2"}',
        "{'refresh_token': 'hunter2'}",
        "Authorization: Bearer hunter2",
        "mysql://heylo:hunter2@localhost/heylo",
        "Cookie: session=hunter2",
        "api_key=hunter2&x=1",
    ],
)
def test_secrets_are_masked(line: str) -> None:
    assert "hunter2" not in redact(line)


def test_emails_are_masked_and_normal_text_is_kept() -> None:
    assert redact("sent to gelo@example.com ok") == "sent to ***@*** ok"
    assert redact("GET /api/v1/health/live 200") == "GET /api/v1/health/live 200"


def test_json_lines_stay_valid_after_masking() -> None:
    record = logging.LogRecord("t", logging.INFO, "", 0, 'body {"password": "a\\"b"}', None, None)
    assert "message" in json.loads(JsonFormatter().format(record))
