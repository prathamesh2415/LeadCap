from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]
_WORKER_DIR = Path(__file__).resolve().parent.parent
_CRITERIA_CANDIDATES = (
    _WORKER_DIR / "criteria.json",
    ROOT / "packages" / "shared" / "criteria.json",
)


def _default_criteria_path() -> Path:
    for path in _CRITERIA_CANDIDATES:
        if path.is_file():
            return path
    return _CRITERIA_CANDIDATES[-1]


def sqlalchemy_url(url: str) -> str:
    """Accept Neon `postgresql://` URLs; SQLAlchemy needs the psycopg2 driver prefix."""
    raw = url.strip()
    if raw.startswith("postgresql+psycopg2://") or raw.startswith("sqlite"):
        return raw
    if raw.startswith("postgres://"):
        return "postgresql+psycopg2://" + raw[len("postgres://") :]
    if raw.startswith("postgresql://"):
        return "postgresql+psycopg2://" + raw[len("postgresql://") :]
    return raw


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "postgresql+psycopg2://sepa:sepa@localhost:5432/sepa"
    data_provider: str = "yfinance"
    universe: str = "NIFTY500"
    log_level: str = "INFO"
    cors_origins: str = "http://localhost:3000,https://lead-cap-web.vercel.app"
    criteria_path: Path = _default_criteria_path()

    @property
    def sa_database_url(self) -> str:
        return sqlalchemy_url(self.database_url)


settings = Settings()
