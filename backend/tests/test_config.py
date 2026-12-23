import pytest
from pydantic import ValidationError

from app.core.config import Settings

SAFE_PRODUCTION = {
    "app_env": "production",
    "mysql_password": "p@ss/word",
    "redis_password": "r",
    "cors_origins": "https://heylo.example",
    "allowed_hosts": "api.heylo.example",
}


def make(**values: object) -> Settings:
    return Settings(_env_file=None, **values)


def test_safe_production_settings_are_accepted() -> None:
    assert make(**SAFE_PRODUCTION).is_production


@pytest.mark.parametrize(
    ("change", "message"),
    [
        ({"mysql_password": ""}, "MYSQL_PASSWORD"),
        ({"mysql_user": "root"}, "root"),
        ({"redis_password": ""}, "REDIS_PASSWORD"),
        ({"cors_origins": "http://heylo.example"}, "https"),
        ({"allowed_hosts": "*"}, "ALLOWED_HOSTS"),
    ],
)
def test_unsafe_production_settings_are_refused(change: dict[str, str], message: str) -> None:
    with pytest.raises(ValidationError, match=message):
        make(**SAFE_PRODUCTION | change)


def test_wildcard_cors_is_refused_even_in_development() -> None:
    with pytest.raises(ValidationError, match="exact origins"):
        make(cors_origins="*")


def test_origins_are_split_and_trimmed() -> None:
    assert make(cors_origins=" http://a.test/ , http://b.test").cors_origins == [
        "http://a.test",
        "http://b.test",
    ]


def test_special_characters_in_password_survive_and_stay_hidden() -> None:
    settings = make(mysql_password="p@ss/w:rd")
    assert settings.database_url.password == "p@ss/w:rd"
    assert "p@ss" not in repr(settings)
    assert "p@ss" not in str(settings.database_url)
