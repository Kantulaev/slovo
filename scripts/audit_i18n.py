#!/usr/bin/env python3
"""
Verifies 100% key parity across `src/locales/{en,ru,zh}.json`, checks interpolation
placeholder parity (`{var}`), and scans `src/**/*.{ts,tsx}` to verify that every
static `t('key')` or `labelKey: 'key'` reference exists in the locale dictionaries.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Dict, Set

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "src"
LOCALES_DIR = SRC_DIR / "locales"

PLACEHOLDER_RE = re.compile(r"\{([a-zA-Z0-9_]+)\}")
STATIC_T_CALL_RE = re.compile(r"""\bt\(\s*['"]([a-zA-Z0-9_.-]+)['"]""")
LABEL_KEY_RE = re.compile(r"""\blabelKey\s*:\s*['"]([a-zA-Z0-9_.-]+)['"]""")


def extract_placeholders(val: str) -> Set[str]:
    return set(PLACEHOLDER_RE.findall(val))


def scan_referenced_keys() -> Set[str]:
    referenced: Set[str] = set()
    for path in SRC_DIR.rglob("*"):
        if path.suffix not in (".ts", ".tsx"):
            continue
        text = path.read_text(encoding="utf-8")
        for m in STATIC_T_CALL_RE.finditer(text):
            referenced.add(m.group(1))
        for m in LABEL_KEY_RE.finditer(text):
            referenced.add(m.group(1))
    return referenced


def main() -> int:
    en: Dict[str, str] = json.loads((LOCALES_DIR / "en.json").read_text(encoding="utf-8"))
    ru: Dict[str, str] = json.loads((LOCALES_DIR / "ru.json").read_text(encoding="utf-8"))
    zh: Dict[str, str] = json.loads((LOCALES_DIR / "zh.json").read_text(encoding="utf-8"))

    en_keys = set(en.keys())
    failed = False
    for name, dic in [("ru", ru), ("zh", zh)]:
        missing = sorted(en_keys - set(dic.keys()))
        extra = sorted(set(dic.keys()) - en_keys)
        empty = sorted(k for k, v in dic.items() if not isinstance(v, str) or not v.strip())
        placeholder_mismatches = []
        for k in sorted(en_keys & set(dic.keys())):
            en_ph = extract_placeholders(str(en[k]))
            tr_ph = extract_placeholders(str(dic[k]))
            if en_ph != tr_ph:
                placeholder_mismatches.append(f"{k} (en={sorted(en_ph)} vs {name}={sorted(tr_ph)})")
        if missing or extra or empty or placeholder_mismatches:
            failed = True
            print(
                f"[{name}] missing={missing}, extra={extra}, empty={empty}, "
                f"placeholder_mismatches={placeholder_mismatches}"
            )

    referenced = scan_referenced_keys()
    missing_in_locales = sorted(referenced - en_keys)
    if missing_in_locales:
        failed = True
        print(f"[src] {len(missing_in_locales)} referenced i18n keys missing from locales: {missing_in_locales}")

    if failed:
        return 1
    print(
        f"i18n OK: {len(en_keys)} keys aligned cleanly across en, ru, zh "
        f"({len(referenced)} static code references verified)."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
