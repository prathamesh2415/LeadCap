from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]
CRITERIA_PATH = ROOT / "packages" / "shared" / "criteria.json"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "postgresql+psycopg2://sepa:sepa@localhost:5432/sepa"
    data_provider: str = "yfinance"
    universe: str = "NIFTY500"
    log_level: str = "INFO"
    cors_origins: str = "http://localhost:3000"
    criteria_path: Path = CRITERIA_PATH


settings = Settings()
