#!/usr/bin/env python3
"""
Replaces the Divine Name consistently across all offline Bible packs and study data:
  1. All Chinese Bibles (CUV 和合本, CNV 新译本): 耶和华 -> 雅伟 (across all 66 books & annotations)
  2. All Russian Bibles (BTI, SYNOD, NRT): in the exact corresponding YHWH (יהוה / 耶和华) places
     across all Old Testament books (including Psalm LXX<->Masoretic & chapter-boundary versification
     alignment, Adonai+YHWH disambiguation, and Иегова/Господь/Господень grammar), replaces with Я́хве.
     Preserves non-YHWH uses (Adonai alone, human господин/господа, NT Господь Иисус Христос).
"""

from __future__ import annotations

import json
import re

from lib.bible_io import ACUTE, BIBLES_DIR, ROOT, load_bible, save_bible

# Explicit capitalization required (`Г`), preventing false hits on lowercase plural `господа мои / себе господа`
RU_ANY_YHWH_CAND_RE = re.compile(
    r"\b(Г[оО]\u0301?[сС][пП][оО]\u0301?[дД](?:[ьЬ]|[аА]\u0301?|[уУ]\u0301?|[оО]\u0301?[мМ]|[еЕ]\u0301?|[иИ]\u0301?|[еЕ]\u0301?[нН][ьЬ]|[нН][яЯ]\u0301?(?:[яЯ])?|[нН][еЕ]\u0301?(?:[еЕ])?|[нН][иИ]\u0301?(?:[иИ])?|[нН][еЕ][гГ][оО]|[нН][еЕ][мМ][уУ]|[нН][иИ][мМ]|[нН][еЕ][мМ]|[нН][еЕ][йЙ]|[нН][юЮ][юЮ]|[нН][юЮ]|[нН][иИ][хХ]|[нН][иИ][мМ][иИ]|[нН][еЕ][юЮ]))\b"
)
RU_IEGOVA_RE = re.compile(r"\bИ[еЕ]\u0301?[гГ][оО]\u0301?[вВ](?:[аА]\u0301?|[ыЫ]|[еЕ]|[уУ]|[оО][йЙ]|[оО][юЮ])(?:-([А-ЯЁа-яё\u0301-]+))?")


def wlca_slots(raw: str) -> tuple[int, int, list[str], bool]:
    """Returns (yhwh_count, adonai_standalone_count, ordered_slots ['Y'|'A'], has_136_3069)."""
    if not raw:
        return (0, 0, [], False)
    tags = re.findall(r"<S>\s*([HG]?\d+)\s*</S>", raw)
    slots: list[str] = []
    yhwh = 0
    adonai = 0
    has_composite = False
    i = 0
    while i < len(tags):
        code = tags[i].lstrip("HG")
        if code == "136":
            if i + 1 < len(tags) and tags[i + 1].lstrip("HG") in ("3068", "3069"):
                slots.append("A")
                slots.append("Y")
                adonai += 1
                yhwh += 1
                has_composite = True
                i += 2
                continue
            else:
                slots.append("A")
                adonai += 1
        elif code in ("3068", "3069", "3050"):
            slots.append("Y")
            yhwh += 1
        elif code == "113":
            slots.append("M")
        i += 1
    return (yhwh, adonai, slots, has_composite)


def map_ru_psalm_to_masoretic(ch: int, v: int) -> list[tuple[int, int, int]]:
    """Canonical Septuagint/Synodal Psalm numbering -> Masoretic/Chinese Psalm coords."""
    if ch <= 8:
        return [(19, ch, v), (19, ch, v + 1)]
    if ch == 9:
        if v <= 20:
            return [(19, 9, v), (19, 9, v + 1)]
        return [(19, 10, max(1, v - 20)), (19, 10, max(1, v - 19))]
    if 10 <= ch <= 112:
        return [(19, ch + 1, v), (19, ch + 1, v + 1)]
    if ch == 113:
        if v <= 8:
            return [(19, 114, v), (19, 114, v + 1)]
        return [(19, 115, max(1, v - 8)), (19, 115, max(1, v - 7))]
    if ch == 114:
        return [(19, 116, v), (19, 116, v + 1)]
    if ch == 115:
        return [(19, 116, v + 9), (19, 116, v + 10)]
    if 116 <= ch <= 145:
        return [(19, ch + 1, v), (19, ch + 1, v + 1)]
    if ch == 146:
        return [(19, 147, v), (19, 147, v + 1)]
    if ch == 147:
        return [(19, 147, v + 11), (19, 147, v + 12)]
    return [(19, ch, v), (19, ch, v + 1)]


# Well-known Masoretic <-> Russian/LXX verse-shift lookup for non-Psalm OT chapters
CHAPTER_BOUNDARY_NEIGHBORS: dict[int, set[int]] = {
    1: {31, 32},
    2: {7, 8, 21, 22},
    3: {5, 6},
    4: {16, 17, 29, 30},
    5: {12, 13, 22, 23},
    9: {20, 21},
    10: {23, 24},
    11: {4, 5},
    12: {11, 12},
    13: {5, 6},
    14: {1, 2, 13, 14},
    16: {3, 4, 7, 8, 9, 10},
    18: {39, 40, 41},
    21: {4, 5},
    22: {6, 7},
    23: {8, 9},
    24: {8, 9},
    26: {20, 21},
    27: {3, 4, 5, 6},
    28: {1, 2, 11, 12, 13, 14},
    29: {2, 3, 4},
    32: {1, 2},
    33: {4, 5},
    34: {1, 2},
    38: {1, 2},
    39: {3, 4},
}


def get_aligned_masoretic_coords(b: int, c: int, v: int, c_max_map: dict[tuple[int, int], int]) -> list[tuple[int, int, int]]:
    if b == 19:
        return map_ru_psalm_to_masoretic(c, v)

    coords = [(b, c, v)]
    # Check adjacent verses within same chapter ONLY if merged/split verses exist in chapter
    if (b == 29 and c == 3):
        coords.extend([(29, 3, v), (29, 4, v)])
    elif (b == 29 and c == 2 and v >= 28):
        coords.extend([(29, 2, v), (29, 3, v - 27)])
    elif (b == 39 and c == 4):
        coords.extend([(39, 3, v + 18), (39, 4, v)])

    if b in CHAPTER_BOUNDARY_NEIGHBORS and c in CHAPTER_BOUNDARY_NEIGHBORS[b]:
        if v > 1:
            coords.append((b, c, v - 1))
        coords.append((b, c, v + 1))
        if v <= 5 and c > 1:
            prev_last = c_max_map.get((b, c - 1), 0)
            if prev_last:
                coords.append((b, c - 1, prev_last))
    return coords


def replace_word_preserving_context(text: str, yhwh_n: int, adonai_n: int, slots: list[str], has_composite: bool, is_bti: bool) -> str:
    # 1. Always convert any Иегова* -> Я́хве
    text = RU_IEGOVA_RE.sub(lambda m: f"Я{ACUTE}хве" + (f"-{m.group(1)}" if m.group(1) else ""), text)

    matches = list(RU_ANY_YHWH_CAND_RE.finditer(text))
    if not matches:
        return text

    caps_flags = [m.group(0).replace(ACUTE, "").isupper() for m in matches]
    caps_count = sum(1 for fl in caps_flags if fl)

    # Check pre-nominal attributive cases where `Господн*` was immediately followed by an agreeing noun with prep before
    def format_replacement(m: re.Match, mark_pre: bool = True) -> str:
        w = m.group(0)
        w_clean = w.replace(ACUTE, "").lower()
        is_adj = w_clean.startswith("господн") or w_clean.startswith("господен")
        if is_adj:
            # Check if predicative "Господня земля"
            after = text[m.end() :]
            before = text[: m.start()]
            if re.match(r"^\s+земл[яю]\u0301?\b", after, re.IGNORECASE):
                return f"Я{ACUTE}хве принадлежи{ACUTE}т"
            # Check explicit pre-nominal declined full adjective after preposition: `в Господнем доме` -> `в доме Яхве`
            prep_before = re.search(r"(?:^|\s)(в|во|на|с|со|к|ко|о|об|от|до|из|для|у|по|через|пред|при|вождь|страх)\s+$", before.replace(ACUTE, "").lower())
            if prep_before and re.match(r"^господн(?:его|ему|им|ем|ей|нюю|ню|их|ими)$", w_clean):
                # Swap is handled after loop cleanly via marker
                return f"__YHWH_ADJ__"
        return f"Я{ACUTE}хве"

    # Decide per-match whether each match corresponds to YHWH ('Y') vs Adonai ('A')
    replace_mask = [False] * len(matches)

    # Track explicit human/Messianic lord-possessive phrases like "Господу моему" (Hebrew H113 אדני in Ps 110:1)
    adoni_poss_flags = [
        bool(re.match(r"^\s+мо(?:ему|его|им|й)\b", text[m.end() : min(len(text), m.end() + 18)].replace(ACUTE, "").lower()))
        and not caps_flags[mi]
        for mi, m in enumerate(matches)
    ]

    if has_composite and not (adonai_n == 0 and yhwh_n > 0) and not (is_bti and caps_count > 0 and caps_count == yhwh_n):
        # Convert Synodal `Господь Бог` translating composite Adonai YHWH (`136+3069`) before slot alignment
        # only when not preceded by Владыка (keeping Владыка Господь -> Владыка Яхве).
        if not re.search(r"\bВлады́?к[аиеуой]+\b", text):
            syn_comp_re = re.compile(r"\b(Госпо́?д(?:ь|а|у|ом|е))\s+(Бо́?г(?:а|у|ом|е)?)\b")
            new_text, num_subs = syn_comp_re.subn(rf"\1 __SYN_COMP_YAHWEH__", text)
            if num_subs > 0:
                text = new_text
                # Mark those `Господь` heads before `__SYN_COMP_YAHWEH__` as protected Adonai heads
                matches = list(RU_ANY_YHWH_CAND_RE.finditer(text))
                protected_comp_heads = {
                    mi
                    for mi, m in enumerate(matches)
                    if text[m.end() :].lstrip().startswith("__SYN_COMP_YAHWEH__")
                }
                text = text.replace("__SYN_COMP_YAHWEH__", f"Я{ACUTE}хве")
                matches = list(RU_ANY_YHWH_CAND_RE.finditer(text))
                caps_flags = [m.group(0).replace(ACUTE, "").isupper() for m in matches]
                adoni_poss_flags = [
                    (mi in protected_comp_heads)
                    or (
                        bool(re.match(r"^\s+мо(?:ему|его|им|й)\b", text[m.end() : min(len(text), m.end() + 18)].replace(ACUTE, "").lower()))
                        and not caps_flags[mi]
                    )
                    for mi, m in enumerate(matches)
                ]
                for _ in range(num_subs):
                    yhwh_n = max(0, yhwh_n - 1)
                    adonai_n = max(0, adonai_n - 1)
                    if "A" in slots:
                        slots.remove("A")
                    if "Y" in slots:
                        slots.remove("Y")
                replace_mask = [False] * len(matches)

    has_adoni_phrase = any(adoni_poss_flags)
    has_h113_slot = "M" in slots

    if adonai_n == 0 and yhwh_n > 0 and not has_adoni_phrase and not has_h113_slot:
        replace_mask = [True] * len(matches)
    elif is_bti and caps_count > 0 and caps_count == yhwh_n:
        replace_mask = caps_flags
    elif yhwh_n > 0:
        text_no_acute = text.replace(ACUTE, "")
        vladyka_count = len(re.findall(r"\bВладык[аиеуой]+\b", text_no_acute))
        # Normalize 'M' (Adoni) slots cleanly alongside 'A' when aligning mixed verses (like Ps 110:1 -> 'Y','M')
        remaining_slots = [s for s in slots if s in ("Y", "A", "M")]
        for _ in range(vladyka_count):
            if "A" in remaining_slots:
                remaining_slots.remove("A")
        # Protected Господь heads in `Господь Яхве` never get overwritten
        for mi in range(len(matches)):
            if adoni_poss_flags[mi]:
                replace_mask[mi] = False
                if "M" in remaining_slots:
                    remaining_slots.remove("M")
                elif "A" in remaining_slots:
                    remaining_slots.remove("A")

        for mi, m in enumerate(matches):
            if adoni_poss_flags[mi]:
                continue
            before_slice = text[max(0, m.start() - 25) : m.start()].replace(ACUTE, "")
            after_slice = text[m.end() : min(len(text), m.end() + 18)].replace(ACUTE, "").lower()
            w_clean = m.group(0).replace(ACUTE, "").lower()
            if re.search(r"\bВладык[аиеуой]+[\s,]*$", before_slice, re.IGNORECASE):
                replace_mask[mi] = True
                if "Y" in remaining_slots:
                    remaining_slots.remove("Y")
            elif (
                caps_flags[mi]
                or w_clean.startswith("господн")
                or re.match(r"^\s+(?:саваоф|сил|воинств)", after_slice)
            ):
                replace_mask[mi] = True
                if "Y" in remaining_slots:
                    remaining_slots.remove("Y")
            elif remaining_slots:
                nxt_slot = remaining_slots.pop(0)
                replace_mask[mi] = nxt_slot == "Y"
    elif is_bti and caps_count > 0:
        replace_mask = caps_flags

    if not any(replace_mask):
        return text

    # Build output replacing only masked matches
    out_parts = []
    pos = 0
    for mi, m in enumerate(matches):
        out_parts.append(text[pos : m.start()])
        if replace_mask[mi]:
            out_parts.append(format_replacement(m))
        else:
            out_parts.append(m.group(0))
        pos = m.end()
    out_parts.append(text[pos:])
    res = "".join(out_parts)

    # Resolve any `__YHWH_ADJ__ <noun>` swap so pre-nominal adjectives sound fluent in Russian:
    # e.g., `в __YHWH_ADJ__ доме` -> `в доме Я́хве`
    res = re.sub(
        r"__YHWH_ADJ__\s+([а-яА-ЯёЁ\u0301-]+)",
        rf"\1 Я{ACUTE}хве",
        res,
    )
    res = res.replace("__YHWH_ADJ__", f"Я{ACUTE}хве")
    return res


def process_chinese():
    for name in ("CUV", "CNV"):
        rows = load_bible(name)
        changed = 0
        total_repl = 0
        for row in rows:
            t = row[3]
            if "耶和华" in t or "耶和華" in t:
                n = t.count("耶和华") + t.count("耶和華")
                row[3] = t.replace("耶和华", "雅伟").replace("耶和華", "雅偉")
                changed += 1
                total_repl += n
        print(f"{name}: replaced {total_repl} occurrences in {changed} verses.")
        save_bible(name, rows)


def process_russian():
    wlca_rows = load_bible("WLCa")
    cuv_rows = load_bible("CUV")  # Already has 雅伟 after process_chinese! Let's check BOTH 耶和华 and 雅伟 cleanly
    cnv_rows = load_bible("CNV")

    wlca_map = {(b, c, v): t for b, c, v, t in wlca_rows}
    cuv_map = {(b, c, v): t for b, c, v, t in cuv_rows}
    cnv_map = {(b, c, v): t for b, c, v, t in cnv_rows}

    c_max_map: dict[tuple[int, int], int] = {}
    for b, c, v, _ in wlca_rows:
        if v > c_max_map.get((b, c), 0):
            c_max_map[(b, c)] = v

    for tr in ("BTI", "SYNOD", "NRT"):
        is_bti = tr == "BTI"
        rows = load_bible(tr)
        changed_verses = 0

        for row in rows:
            b, c, v, t = row
            if b > 39:
                # Only update if explicitly contains Иегова (none in canonical NT, safe check)
                if RU_IEGOVA_RE.search(t):
                    row[3] = RU_IEGOVA_RE.sub(lambda m: f"Я{ACUTE}хве" + (f"-{m.group(1)}" if m.group(1) else ""), t)
                    changed_verses += 1
                continue

            mapped_coords = get_aligned_masoretic_coords(b, c, v, c_max_map)
            exact_coord = mapped_coords[0]

            # Gather Hebrew + Chinese YHWH/Adonai signals
            w_raw = wlca_map.get(exact_coord, "")
            yhwh_n, adonai_n, slots, has_comp = wlca_slots(w_raw)

            cuv_txt = cuv_map.get(exact_coord, "")
            cnv_txt = cnv_map.get(exact_coord, "")
            zh_exact_yhwh = max(cuv_txt.count("雅伟") + cuv_txt.count("耶和华"), cnv_txt.count("雅伟") + cnv_txt.count("耶和华"))

            # If exact mapped coord had 0, check remaining neighbor candidate coords (merged verses / Psalter superscripts)
            if yhwh_n == 0 and zh_exact_yhwh == 0 and len(mapped_coords) > 1:
                for alt in mapped_coords[1:]:
                    alt_w = wlca_map.get(alt, "")
                    ay, aa, aslots, acomp = wlca_slots(alt_w)
                    alt_cuv = cuv_map.get(alt, "")
                    alt_cnv = cnv_map.get(alt, "")
                    azh = max(alt_cuv.count("雅伟") + alt_cuv.count("耶和华"), alt_cnv.count("雅伟") + alt_cnv.count("耶和华"))
                    if ay > 0 or azh > 0:
                        yhwh_n, adonai_n, slots, has_comp = ay, aa, aslots, acomp
                        zh_exact_yhwh = azh
                        break

            # Also handle 1:1 non-Psalm Russian/Chinese match when WLCa skipped by versification
            if yhwh_n == 0 and zh_exact_yhwh == 0 and b in (29, 39):
                zh_raw_same = max(cuv_map.get((b, c, v), "").count("雅伟"), cnv_map.get((b, c, v), "").count("雅伟"))
                if zh_raw_same > 0:
                    zh_exact_yhwh = zh_raw_same

            eff_yhwh = max(yhwh_n, zh_exact_yhwh)
            # Idempotency guard: if verse was already converted on a prior run, skip unless Иегова remained
            if "Яхве" in t.replace(ACUTE, "") and not RU_IEGOVA_RE.search(t):
                continue
            # In BTI, ALL-CAPS ГОСПОД* in OT is an explicit YHWH signal even on merged verse spans
            if eff_yhwh == 0 and is_bti:
                if re.search(r"\bГО́?СПОД", t):
                    eff_yhwh = 1

            new_t = replace_word_preserving_context(t, eff_yhwh, adonai_n, slots, has_comp, is_bti)
            if new_t != t:
                row[3] = new_t
                changed_verses += 1

        print(f"{tr}: updated {changed_verses} OT verses with Яхве.")
        save_bible(tr, rows)


EN_THE_LORD_RE = re.compile(r"\b(?:[Tt]he\s+|THE\s+)?LORD\b")
EN_ALLCAPS_GOD_RE = re.compile(r"\bGOD\b")


def normalize_en_yahweh(t: str) -> str:
    new_t = EN_THE_LORD_RE.sub("Yahweh", t)
    new_t = EN_ALLCAPS_GOD_RE.sub("Yahweh", new_t)
    new_t = re.sub(r"\bTHE\s+Yahweh\b", "YAHWEH", new_t)
    new_t = re.sub(r"\b[Tt]he\s+Yahweh\b", "Yahweh", new_t)
    new_t = re.sub(r"\bYahweh\s+Yahweh\b", "Yahweh", new_t)
    return new_t


def _build_wlca_bsb_yhwh_counts() -> tuple[dict[tuple[int, int, int], int], dict[tuple[int, int, int], int]]:
    wlca_counts: dict[tuple[int, int, int], int] = {}
    bsb_counts: dict[tuple[int, int, int], int] = {}
    if (BIBLES_DIR / "WLCa.json.gz").exists():
        for b, c, v, t in load_bible("WLCa"):
            if b <= 39:
                cnt = len(re.findall(r"<S>\s*H?(?:3068|3069)\s*</S>", t, re.I))
                if cnt:
                    wlca_counts[(b, c, v)] = cnt
    if (BIBLES_DIR / "BSB.json.gz").exists():
        for b, c, v, t in load_bible("BSB"):
            if b <= 39:
                cnt = len(re.findall(r"\bYahweh\b", t, re.I))
                if cnt:
                    bsb_counts[(b, c, v)] = cnt
    return wlca_counts, bsb_counts


def _expected_ot_yhwh_count(
    b: int,
    c: int,
    v: int,
    wlca_counts: dict[tuple[int, int, int], int],
    bsb_counts: dict[tuple[int, int, int], int],
) -> int:
    if (b, c, v) in bsb_counts:
        return bsb_counts[(b, c, v)]
    if (b, c, v) in wlca_counts:
        return wlca_counts[(b, c, v)]
    # Check small versification shifts (e.g. Psalm superscriptions or Malachi/Joel/Numbers chapter splits)
    for dc in (0, 1, -1):
        for dv in (0, 1, -1, 2, -2):
            k = (b, c + dc, v + dv)
            if k in bsb_counts:
                return bsb_counts[k]
            if k in wlca_counts:
                return wlca_counts[k]
    return 0


def normalize_niv_yahweh(
    b: int,
    c: int,
    v: int,
    t: str,
    wlca_counts: dict[tuple[int, int, int], int],
    bsb_counts: dict[tuple[int, int, int], int],
) -> str:
    clean = re.sub(r"\s+([,;:.?!])", r"\1", t)
    clean = re.sub(r" {2,}", " ", clean).strip()
    if b > 39:
        return clean
    clean = normalize_en_yahweh(clean)
    clean = re.sub(r"\bSovereign\s+Lord\b", "Sovereign Yahweh", clean)
    yhwh_cnt = _expected_ot_yhwh_count(b, c, v, wlca_counts, bsb_counts)
    matches = list(re.finditer(r"\b(?:([Tt]he)\s+)?Lord\b", clean))
    if not matches or yhwh_cnt <= 0:
        return clean
    already = len(re.findall(r"\bYahweh\b", clean))
    needed = max(0, yhwh_cnt - already)
    if needed <= 0:
        return clean
    replace_indices: set[int] = set()
    for idx, m in enumerate(matches):
        if m.group(1) and len(replace_indices) < needed:
            replace_indices.add(idx)
    if len(replace_indices) < needed:
        for idx, m in enumerate(matches):
            if idx not in replace_indices and len(replace_indices) < needed:
                prefix = clean[max(0, m.start() - 6) : m.start()].lower()
                if len(matches) > needed and any(w in prefix for w in ("my ", "our ", "your ", "his ")):
                    continue
                replace_indices.add(idx)
    if not replace_indices:
        return clean
    out = []
    last = 0
    for idx, m in enumerate(matches):
        out.append(clean[last : m.start()])
        out.append("Yahweh" if idx in replace_indices else m.group(0))
        last = m.end()
    out.append(clean[last:])
    res = "".join(out)
    res = re.sub(r"\bYahweh\s+Yahweh\b", "Yahweh", res)
    return res


def process_english():
    """Replace YHWH (LORD / the LORD / GOD in Lord GOD) with Yahweh across BSB, ESV, and NIV OT (books 1..39)."""
    for code in ("BSB", "ESV"):
        if not (BIBLES_DIR / f"{code}.json.gz").exists():
            continue
        rows = load_bible(code)
        changed = 0
        for row in rows:
            b, _c, _v, t = row
            if b > 39:
                continue
            new_t = normalize_en_yahweh(t)
            if new_t != t:
                row[3] = new_t
                changed += 1
        print(f"{code}: replaced YHWH (LORD/GOD) with Yahweh in {changed} OT verses.")
        save_bible(code, rows)

    if (BIBLES_DIR / "NIV.json.gz").exists():
        wlca_counts, bsb_counts = _build_wlca_bsb_yhwh_counts()
        niv_rows = load_bible("NIV")
        niv_changed = 0
        for row in niv_rows:
            b, c, v, t = row
            new_t = normalize_niv_yahweh(b, c, v, t, wlca_counts, bsb_counts)
            if new_t != t:
                row[3] = new_t
                niv_changed += 1
        print(f"NIV: replaced YHWH (Lord/Sovereign Lord) with Yahweh in {niv_changed} OT verses.")
        save_bible("NIV", niv_rows)


def update_app_data_files():
    # Update src/data/offlineVersesPack.json (OT verses only: book <= 39)
    pack_path = ROOT / "src" / "data" / "offlineVersesPack.json"
    pack = json.loads(pack_path.read_text(encoding="utf-8"))
    pack_changes = 0
    for item in pack:
        if item.get("book", 99) <= 39:
            ru = item.get("ru", "")
            new_ru = RU_ANY_YHWH_CAND_RE.sub("Яхве", ru)
            en = item.get("en", "")
            new_en = EN_ALLCAPS_GOD_RE.sub("Yahweh", EN_THE_LORD_RE.sub("Yahweh", en))
            if new_ru != ru or new_en != en:
                item["ru"] = new_ru
                item["en"] = new_en
                pack_changes += 1
    pack_path.write_text(json.dumps(pack, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Updated offlineVersesPack.json: {pack_changes} OT items")


def main():
    process_chinese()
    process_russian()
    process_english()
    update_app_data_files()


if __name__ == "__main__":
    main()
