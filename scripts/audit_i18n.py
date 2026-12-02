#!/usr/bin/env python3
"""Verifies 100% key parity across `src/locales/{en,ru,zh}.json`."""

import json
import sys
from pathlib import Path

LOCALES_DIR = Path(__file__).resolve().parent.parent / "src" / "locales"


def main() -> int:
    en = json.loads((LOCALES_DIR / "en.json").read_text(encoding="utf-8"))
    ru = json.loads((LOCALES_DIR / "ru.json").read_text(encoding="utf-8"))
    zh = json.loads((LOCALES_DIR / "zh.json").read_text(encoding="utf-8"))

    en_keys = set(en.keys())
    failed = False
    for name, dic in [("ru", ru), ("zh", zh)]:
        missing = sorted(en_keys - set(dic.keys()))
        extra = sorted(set(dic.keys()) - en_keys)
        empty = sorted(k for k, v in dic.items() if not isinstance(v, str) or not v.strip())
        if missing or extra or empty:
            failed = True
            print(f"[{name}] missing={missing}, extra={extra}, empty={empty}")
    if failed:
        return 1
    print(f"i18n OK: {len(en_keys)} keys aligned cleanly across en, ru, zh.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
