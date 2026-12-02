"""Shared paths, gzip I/O helpers, book metadata, and Septuagint<->Masoretic verse alignment."""

from __future__ import annotations

import gzip
import json
from pathlib import Path
from typing import Any, Dict, Tuple

ROOT = Path(__file__).resolve().parent.parent.parent
DATA_DIR = ROOT / "public" / "data"
BIBLES_DIR = DATA_DIR / "bibles"

BOOK_SHORT_EN: Dict[int, str] = {
    1: "Gen", 2: "Exod", 3: "Lev", 4: "Num", 5: "Deut", 6: "Josh", 7: "Judg",
    8: "Ruth", 9: "1Sam", 10: "2Sam", 11: "1Kgs", 12: "2Kgs", 13: "1Chr", 14: "2Chr",
    15: "Ezra", 16: "Neh", 17: "Esth", 18: "Job", 19: "Ps", 20: "Prov", 21: "Eccl",
    22: "Song", 23: "Isa", 24: "Jer", 25: "Lam", 26: "Ezek", 27: "Dan", 28: "Hos",
    29: "Joel", 30: "Amos", 31: "Obad", 32: "Jonah", 33: "Mic", 34: "Nah",
    35: "Hab", 36: "Zeph", 37: "Hag", 38: "Zech", 39: "Mal",
    40: "Matt", 41: "Mark", 42: "Luke", 43: "John", 44: "Acts", 45: "Rom",
    46: "1Cor", 47: "2Cor", 48: "Gal", 49: "Eph", 50: "Phil", 51: "Col",
    52: "1Thess", 53: "2Thess", 54: "1Tim", 55: "2Tim", 56: "Titus", 57: "Phlm",
    58: "Heb", 59: "Jas", 60: "1Pet", 61: "2Pet", 62: "1John", 63: "2John",
    64: "3John", 65: "Jude", 66: "Rev",
}


def load_gz_json(path: Path) -> Any:
    with gzip.open(path, "rb") as f:
        return json.load(f)


def write_gz_json(path: Path, payload: Any) -> int:
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    with gzip.open(path, "wb", compresslevel=9) as f:
        f.write(raw)
    return len(raw)


def pack_coord(book: int, chapter: int, verse: int) -> int:
    return book * 1_000_000 + chapter * 1_000 + verse


def map_synod_psalm_to_mt(ch: int, vs: int) -> Tuple[int, int]:
    """Maps Septuagint/Synodal Psalm numbering (10..147) to Masoretic numbering."""
    if 1 <= ch <= 8 or ch == 150 or ch >= 148:
        return ch, vs
    if ch == 9:
        return (10, max(1, vs - 21)) if vs > 21 else (9, vs)
    if 10 <= ch <= 112:
        return ch + 1, vs
    if ch == 113:
        return (115, max(1, vs - 8)) if vs > 8 else (114, vs)
    if ch == 114:
        return 116, vs
    if ch == 115:
        return 116, vs + 9
    if 116 <= ch <= 145:
        return ch + 1, vs
    if ch == 146 or ch == 147:
        return 147, vs
    return ch, vs
