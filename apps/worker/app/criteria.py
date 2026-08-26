from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.config import settings


@lru_cache(maxsize=1)
def load_criteria() -> dict[str, Any]:
    path: Path = settings.criteria_path
    with path.open(encoding="utf-8") as f:
        return json.load(f)
