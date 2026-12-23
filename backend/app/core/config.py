from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal, Self

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from sqlalchemy import URL

PROJECT_ROOT = Path(__file__).resolve().parents[3]
CsvList = Annotated[list[str], NoDecode]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env", env_file_encoding="utf-8", extra="ignore"
    )

    app_env: Literal["development", "test", "production"] = "development"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"

    mysql_host: str = "127.0.0.1"
    mysql_port: int = Field(default=3306, ge=1, le=65535)
    mysql_database: str = "heylo"
    mysql_user: str = "heylo"
    mysql_password: SecretStr = SecretStr("")

    redis_host: str = "127.0.0.1"
    redis_port: int = Field(default=6379, ge=1, le=65535)
    redis_db: int = Field(default=0, ge=0)
    redis_password: SecretStr = SecretStr("")
    redis_tls: bool = False

    cors_origins: CsvList = ["http://localhost:5173", "http://127.0.0.1:5173"]
    allowed_hosts: CsvList = ["localhost", "127.0.0.1"]

    @field_validator("cors_origins", "allowed_hosts", mode="before")
    @classmethod
    def split_csv(cls, value: object) -> object:
        if isinstance(value, str):
            return [item.strip().rstrip("/") for item in value.split(",") if item.strip()]
        return value

    @model_validator(mode="after")
    def check_safety(self) -> Self:
        if "*" in self.cors_origins:
            raise ValueError("CORS_ORIGINS must list exact origins; '*' is not allowed")
        if not self.is_production:
            return self
        problems = []
        if not self.mysql_password.get_secret_value():
            problems.append("MYSQL_PASSWORD is empty")
        if self.mysql_user == "root":
            problems.append("MYSQL_USER must not be root")
        if not self.redis_password.get_secret_value():
            problems.append("REDIS_PASSWORD is empty")
        if not self.cors_origins or any(not o.startswith("https://") for o in self.cors_origins):
            problems.append("CORS_ORIGINS must list https:// origins")
        if not self.allowed_hosts or "*" in self.allowed_hosts:
            problems.append("ALLOWED_HOSTS must list exact host names")
        if problems:
            raise ValueError("Unsafe production settings: " + "; ".join(problems))
        return self

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def database_url(self) -> URL:
        return URL.create(
            "mysql+aiomysql",
            username=self.mysql_user,
            password=self.mysql_password.get_secret_value(),
            host=self.mysql_host,
            port=self.mysql_port,
            database=self.mysql_database,
            query={"charset": "utf8mb4"},
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
