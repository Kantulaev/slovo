#!/usr/bin/env python3
"""
Algorithm 20: Build-Time Asset Validator & Version Manifest Generator.

Validates every compressed data file under `public/data/`:
- Verifies valid UTF-8 gzip decoding and non-empty JSON structure.
- Audits Chinese Bibles (`CUV`, `CNV`) for 0 leftover `耶和华` / `耶和華`.
- Audits Russian Bibles (`BTI`, `SYNOD`, `NRT`) for 0 double `Яхве Яхве` and stress rate >= 70%.
- Audits `ru-nlp-index.json.gz`, `ru-study-pack.json.gz`, `ru-adaptive-course.json.gz`,
  `bible-map-index.json.gz`, and `strongs-index.json.gz` for required schema keys and counts.
- Emits `public/data/manifest.json` with per-file SHA-256 hashes and dataset version
  so clients automatically cache-bust and drop stale IndexedDB caches on new deploys.
"""

from __future__ import annotations

import hashlib
import json
import re
import time
from pathlib import Path
from typing import Any, Dict, List

from lib.bible_io import ACUTE, BIBLES_DIR, DATA_DIR, ROOT, load_gz_json

MANIFEST_PATH = DATA_DIR / "manifest.json"
RU_MULTI_SYL_RE = re.compile(r"[а-яё]*[аеёиоуыэюя][а-яё]*[аеёиоуыэюя][а-яё\u0301]*", re.IGNORECASE)

REQUIRED_ASSET_FILES = {
    "bibles/BSB.json.gz",
    "bibles/BTI.json.gz",
    "bibles/CNV.json.gz",
    "bibles/CUV.json.gz",
    "bibles/ESV.json.gz",
    "bibles/NIV.json.gz",
    "bibles/NRT.json.gz",
    "bibles/SBLGNT.json.gz",
    "bibles/SYNOD.json.gz",
    "bibles/WLCa.json.gz",
    "bible-map-index.json.gz",
    "pinyin-CNV.json.gz",
    "pinyin-CUV.json.gz",
    "ru-adaptive-course.json.gz",
    "ru-nlp-index.json.gz",
    "ru-study-pack.json.gz",
    "strongs-atlas.json.gz",
    "strongs-index.json.gz",
}


def sha256_short(path: Path) -> str:
    h = hashlib.sha256()
    h.update(path.read_bytes())
    return h.hexdigest()[:10]


def validate_auxiliary_asset(code: str, data: Any, rel: str, errors: List[str]) -> None:
    if code == "ru-nlp-index":
        req = ("morph", "roots", "synonyms", "slavonic", "strongs", "cefr")
        if not isinstance(data, dict) or any(k not in data for k in req):
            errors.append(f"{rel}: missing required NLP keys {req}")
        elif len(data.get("morph", {})) < 15000:
            errors.append(f"{rel}: morph lexicon too small ({len(data.get('morph', {}))})")
    elif code == "ru-study-pack":
        req = ("homographs", "cloze", "manna", "xrefs")
        if not isinstance(data, dict) or any(k not in data for k in req):
            errors.append(f"{rel}: missing required study-pack keys {req}")
        elif len(data.get("cloze", [])) < 50:
            errors.append(f"{rel}: too few cloze items ({len(data.get('cloze', []))})")
    elif code == "ru-adaptive-course":
        if not isinstance(data, dict) or "nodes" not in data or "meta" not in data:
            errors.append(f"{rel}: missing nodes/meta in adaptive course")
        elif len(data.get("nodes", {})) < 28:
            errors.append(f"{rel}: expected >= 28 course nodes, got {len(data.get('nodes', {}))}")
    elif code == "bible-map-index":
        if not isinstance(data, dict) or "places" not in data or "journeys" not in data:
            errors.append(f"{rel}: missing places/journeys in bible-map-index")
        elif len(data.get("places", [])) < 45:
            errors.append(f"{rel}: expected >= 45 places, got {len(data.get('places', []))}")
    elif code == "strongs-atlas":
        if not isinstance(data, dict) or len(data.get("roots", [])) < 100:
            errors.append(f"{rel}: expected >= 100 Strong's atlas roots, got {len(data.get('roots', [])) if isinstance(data, dict) else 0}")
    elif code == "strongs-index":
        if not isinstance(data, dict) or len(data) < 10000:
            errors.append(f"{rel}: unexpected Strong's dictionary size ({len(data) if isinstance(data, dict) else 0})")
    elif code in ("pinyin-CUV", "pinyin-CNV"):
        verses = data.get("verses", {}) if isinstance(data, dict) else {}
        if len(verses) < 30000:
            errors.append(f"{rel}: expected >= 30000 pinyin verses, got {len(verses)}")


def main() -> None:
    files_meta: Dict[str, Dict[str, Any]] = {}
    errors: List[str] = []

    all_gz = sorted(list(BIBLES_DIR.glob("*.json.gz")) + list(DATA_DIR.glob("*.json.gz")))
    found_rels = {p.relative_to(DATA_DIR).as_posix() for p in all_gz}
    missing_files = sorted(REQUIRED_ASSET_FILES - found_rels)
    if missing_files:
        errors.append(f"Missing required compressed assets: {missing_files}")

    for gz_path in all_gz:
        rel = gz_path.relative_to(DATA_DIR).as_posix()
        size_kb = round(gz_path.stat().st_size / 1024, 1)
        short_hash = sha256_short(gz_path)
        try:
            data = load_gz_json(gz_path)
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
        elif code in ("BSB", "ESV", "NIV", "WLCa", "SBLGNT"):
            if not isinstance(data, list) or len(data) < 7000:
                errors.append(f"{rel}: unexpected verse count")
        else:
            validate_auxiliary_asset(code, data, rel, errors)

        files_meta[rel] = {"hash": short_hash, "kb": size_kb}

    if errors:
        raise RuntimeError("Asset validation failed:\n" + "\n".join(errors))

    combined = "|".join(f"{k}:{v['hash']}" for k, v in sorted(files_meta.items()))
    bundle_version = hashlib.sha256(combined.encode("utf-8")).hexdigest()[:12]

    prev_generated_at = int(time.time())
    if MANIFEST_PATH.exists():
        try:
            prev = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
            if prev.get("version") == bundle_version and isinstance(prev.get("generatedAt"), int):
                prev_generated_at = prev["generatedAt"]
        except Exception:
            pass

    manifest = {
        "version": bundle_version,
        "generatedAt": prev_generated_at,
        "files": files_meta,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        f"Validated {len(files_meta)} compressed assets. "
        f"Version={bundle_version} -> {MANIFEST_PATH.relative_to(ROOT)}"
    )


if __name__ == "__main__":
    main()
