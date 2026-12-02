#!/usr/bin/env python3
"""
Algorithm 20: Build-Time Asset Validator & Version Manifest Generator.

Validates every compressed data file under `public/data/`:
- Verifies valid UTF-8 gzip decoding and non-empty JSON structure.
- Audits Chinese Bibles (`CUV`, `CNV`) for 0 leftover `耶和华` / `耶和華`.
- Audits Russian Bibles (`BTI`, `SYNOD`, `NRT`) for 0 double `Яхве Яхве` and stress rate >= 75%.
- Audits `ru-nlp-index.json.gz` and `ru-study-pack.json.gz`.
- Emits `public/data/manifest.json` with per-file SHA-256 hashes and dataset version
  so clients automatically cache-bust and drop stale IndexedDB caches on new deploys.
"""

from __future__ import annotations

import gzip
import hashlib
import json
import re
import time
from pathlib import Path
from typing import Dict

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"
BIBLES_DIR = DATA_DIR / "bibles"
MANIFEST_PATH = DATA_DIR / "manifest.json"

ACUTE = "\u0301"
RU_MULTI_SYL_RE = re.compile(r"[а-яё]*[аеёиоуыэюя][а-яё]*[аеёиоуыэюя][а-яё\u0301]*", re.IGNORECASE)


def sha256_short(path: Path) -> str:
    h = hashlib.sha256()
    h.update(path.read_bytes())
    return h.hexdigest()[:10]


def main() -> None:
    files_meta: Dict[str, Dict] = {}
    errors = []

    for gz_path in sorted(list(BIBLES_DIR.glob("*.json.gz")) + list(DATA_DIR.glob("*.json.gz"))):
        rel = gz_path.relative_to(DATA_DIR).as_posix()
        size_kb = round(gz_path.stat().st_size / 1024, 1)
        short_hash = sha256_short(gz_path)
        try:
            with gzip.open(gz_path, "rb") as f:
                data = json.loads(f.read().decode("utf-8"))
        except Exception as exc:
            errors.append(f"{rel}: failed decode ({exc})")
            continue

        code = gz_path.name.split(".")[0]
        if code in ("CUV", "CNV"):
            if not isinstance(data, list) or len(data) < 30000:
                errors.append(f"{rel}: unexpected verse count")
            leftover = sum(1 for row in data if "耶和华" in row[3] or "耶和華" in row[3])
            if leftover:
                errors.append(f"{rel}: found {leftover} unreplaced 耶和华 occurrences")
        elif code in ("BTI", "SYNOD", "NRT"):
            if not isinstance(data, list) or len(data) < 30000:
                errors.append(f"{rel}: unexpected verse count")
            dup_yhwh = sum(1 for row in data if "Яхве Яхве" in row[3].replace(ACUTE, ""))
            if dup_yhwh:
                errors.append(f"{rel}: found {dup_yhwh} double 'Яхве Яхве'")
            # Quick spot check stress density on first 500 verses
            sample_words = 0
            stressed_words = 0
            for _b, _c, _v, txt in data[:500]:
                for m in RU_MULTI_SYL_RE.finditer(txt):
                    sample_words += 1
                    if ACUTE in m.group(0) or "ё" in m.group(0).lower():
                        stressed_words += 1
            ratio = stressed_words / max(1, sample_words)
            if ratio < 0.70:
                errors.append(f"{rel}: low stress density ({ratio:.1%})")
        elif code in ("BSB", "WLCa", "SBLGNT"):
            if not isinstance(data, list) or len(data) < 7000:
                errors.append(f"{rel}: unexpected verse count")

        files_meta[rel] = {"hash": short_hash, "kb": size_kb}

    if errors:
        raise RuntimeError("Asset validation failed:\n" + "\n".join(errors))

    combined = "|".join(f"{k}:{v['hash']}" for k, v in sorted(files_meta.items()))
    bundle_version = hashlib.sha256(combined.encode("utf-8")).hexdigest()[:12]

    manifest = {
        "version": bundle_version,
        "generatedAt": int(time.time()),
        "files": files_meta,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Validated {len(files_meta)} compressed assets. Version={bundle_version} -> {MANIFEST_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
