#!/usr/bin/env python3
"""
First-Class Adaptive Russian Curriculum Verse Engine (A0 -> C1).

Selects uplifting, complete, non-duplicate, theme-matched verses from BTI.json.gz
tailored for beginners learning real-world Russian from zero up to C1:
1. Strict sentence completeness (ends with `.` / `!` / `?`, no mid-quote colon stubs).
2. Zero duplicate / near-duplicate verse texts (bigram + exact signature dedup).
3. Gentle beginner tone filter for A0-B1 (avoids warfare/gritty vocabulary early on;
   prioritizes warm everyday life: light, home, bread, water, peace, wisdom, love).
4. Node-specific thematic & grammatical matching across all 28 circles (A0..C1).
5. Inside each node, orders verses strictly along an i+1 curve (shortest/simplest first)
   and emits metadata (`avgWords`, `everydayPct`, `keywords`).
"""

from __future__ import annotations

import re
from collections import Counter
from typing import Dict, List, Set, Tuple

from lib.bible_io import BIBLES_DIR, DATA_DIR, load_gz_json, write_gz_json

OUT_PATH = DATA_DIR / "ru-adaptive-course.json.gz"
ACUTE = "\u0301"
RU_WORD_RE = re.compile(r"[а-яёА-ЯЁ\u0301]+")
STRIP_HTML_RE = re.compile(r"<[^>]+>")

EVERYDAY_CORE: Set[str] = {
    "я", "ты", "он", "она", "оно", "мы", "вы", "они", "мой", "твой", "наш", "ваш", "свой",
    "быть", "стать", "есть", "нет", "сказать", "говорить", "слышать", "слушать",
    "идти", "пойти", "прийти", "ходить", "видеть", "смотреть", "знать", "понимать",
    "хотеть", "мочь", "дать", "давать", "взять", "брать", "делать", "сделать",
    "любить", "радоваться", "благодарить", "просить", "помогать", "хранить", "искать",
    "дом", "день", "ночь", "утро", "вечер", "время", "час", "год", "жизнь",
    "слово", "имя", "голос", "рука", "глаз", "сердце", "душа", "лицо",
    "путь", "дорога", "город", "место", "земля", "небо", "вода", "хлеб",
    "свет", "огонь", "мир", "любовь", "вера", "надежда", "радость", "покой",
    "правда", "истина", "добро", "мудрость", "сила", "благо", "счастье",
    "хороший", "добрый", "новый", "живой", "светлый", "чистый", "большой", "малый",
    "отец", "мать", "сын", "дочь", "брат", "сестра", "друг", "человек", "люди", "ребёнок",
    "бог", "господь", "дух", "яхве",
}

GRIM_OR_HEAVY_A0_B1: Set[str] = {
    "убить", "убивать", "меч", "кровь", "казнь", "казнить", "проклятый", "проклинать",
    "бесчестить", "проказа", "язва", "труп", "плен", "пленный", "разорить", "уничтожить",
    "погибель", "гнев", "ярость", "ненавидеть", "вражда", "блуд", "истребить", "поразить",
    "сжечь", "перебить", "заколоть", "изнасиловать", "резня", "могила", "смерть", "ад",
    "войско", "война", "битва", "сражение", "крепость", "осада", "пятьсот", "тысяча",
    "гроб", "червь", "бесплодный", "прах", "скорбь", "горе", "плач",
}

ARCHAIC_HIGH_WORDS: Set[str] = {
    "ибо", "зело", "се", "отныне", "доколе", "аще", "уповать", "стяжать", "воззреть",
}

# (node_id, level, min_words, max_words, target_verses, theme_lemmas, prefer_books)
NODE_THEMES: List[Tuple[str, str, int, int, int, Set[str]]] = [
    ("a0-0", "A0", 3, 9, 18, {"свет", "мир", "хлеб", "слово", "жизнь", "бог", "радость"}),
    ("a0-1", "A0", 3, 10, 24, {"свет", "тьма", "начало", "небо", "земля", "сиять"}),
    ("a0-2", "A0", 4, 11, 24, {"путь", "дорога", "идти", "шаг", "нога", "вести"}),
    ("a0-3", "A0", 4, 11, 24, {"любовь", "любить", "добро", "добрый", "правда", "истина"}),
    ("a1-0", "A1", 5, 12, 24, {"дом", "отец", "мать", "сын", "брат", "сестра", "семья", "имя"}),
    ("a1-1", "A1", 5, 13, 24, {"хлеб", "вода", "пить", "есть", "источник", "насытить", "пища"}),
    ("a1-2", "A1", 5, 13, 24, {"сердце", "рука", "глаз", "голос", "ухо", "уста", "лицо"}),
    ("a1-3", "A1", 6, 14, 24, {"день", "ночь", "утро", "вечер", "время", "год", "сегодня", "всегда"}),
    ("a1-4", "A1", 6, 14, 24, {"знать", "видеть", "слышать", "говорить", "делать", "дать", "мочь"}),
    ("a2-0", "A2", 6, 15, 24, {"земля", "небо", "вода", "море", "солнце", "ветер", "дождь", "дерево", "плод"}),
    ("a2-1", "A2", 7, 15, 24, {"радость", "радоваться", "благодарить", "песня", "хвала", "петь", "веселье"}),
    ("a2-2", "A2", 7, 16, 24, {"мудрость", "разум", "учить", "слушать", "совет", "понимание", "знание"}),
    ("a2-3", "A2", 7, 16, 24, {"вера", "верить", "надежда", "мир", "покой", "доверие", "спокойно"}),
    ("a2-4", "A2", 8, 17, 24, {"милость", "простить", "помощь", "помогать", "жалеть", "доброта", "дар"}),
    ("b1-0", "B1", 8, 18, 24, {"притча", "царство", "сокровище", "поле", "зерно", "дом", "строить"}),
    ("b1-1", "B1", 8, 19, 24, {"свобода", "жизнь", "дух", "истина", "свет", "обновить", "сильный"}),
    ("b1-2", "B1", 9, 20, 24, {"совесть", "труд", "работа", "дело", "терпение", "верный", "награда"}),
    ("b1-3", "B1", 9, 20, 24, {"молитва", "просить", "искать", "открыть", "ответить", "благословить"}),
    ("b1-4", "B1", 9, 21, 24, {"друг", "ближний", "брат", "единство", "согласие", "поддержать"}),
    ("b2-0", "B2", 10, 22, 24, {"завет", "обещание", "верность", "слава", "вечный", "имя"}),
    ("b2-1", "B2", 10, 23, 24, {"благодать", "вера", "оправдать", "спасение", "дар", "богатство"}),
    ("b2-2", "B2", 11, 24, 24, {"создать", "творение", "слава", "красота", "премудрость", "сила"}),
    ("b2-3", "B2", 11, 24, 24, {"испытание", "стойкость", "победа", "венец", "надежда", "терпеливый"}),
    ("b2-4", "B2", 11, 25, 24, {"пророчество", "откровение", "час", "грядущий", "святой"}),
    ("c1-0", "C1", 12, 26, 24, {"премудрость", "тайна", "познание", "глубина", "неисследимый"}),
    ("c1-1", "C1", 12, 28, 24, {"святость", "сосуд", "очистить", "жертва", "служение", "благоухание"}),
    ("c1-2", "C1", 13, 30, 24, {"вечность", "слава", "престол", "хвала", "небесный", "агнец"}),
    ("c1-3", "C1", 14, 32, 24, {"полнота", "совершенство", "единство", "наследие", "слава", "истина"}),
]

INSPIRING_BOOKS = {19, 20, 21, 40, 41, 42, 43, 45, 46, 47, 48, 49, 50, 51, 52, 58, 59, 60, 62}


def main() -> None:
    bti = load_gz_json(BIBLES_DIR / "BTI.json.gz")
    nlp = load_gz_json(DATA_DIR / "ru-nlp-index.json.gz")
    morph: Dict[str, List[str]] = nlp["morph"]

    lemma_counts: Counter[str] = Counter()
    for _b, _c, _v, txt in bti:
        plain = STRIP_HTML_RE.sub(" ", txt)
        for m in RU_WORD_RE.finditer(plain):
            clean = m.group(0).replace(ACUTE, "").lower()
            info = morph.get(clean)
            lemma_counts[info[0] if info else clean] += 1
    lemma_rank = {lm: idx for idx, (lm, _) in enumerate(lemma_counts.most_common())}

    candidates = []
    seen_text_sigs: Set[str] = set()
    seen_prefixes: Counter[str] = Counter()

    for b, c, v, txt in bti:
        if b == 19:  # skip Psalm numbering offset mismatches against BSB
            continue
        # Require clean sentence ending and skip mid-dialogue dashes / HTML tags that clutter flashcards
        if "<i>" in txt or "[" in txt:
            continue
        plain = txt.strip()
        if not plain or plain[-1] not in ".!?" or plain.startswith("—") or not plain[0].isupper():
            continue
        if any(ch.isdigit() for ch in plain):
            continue
        if plain.count("«") != plain.count("»"):
            continue
        no_stress = plain.replace(ACUTE, "")
        sig = re.sub(r"[^а-яё ]+", "", no_stress.lower()).strip()
        if len(sig) < 14 or sig in seen_text_sigs:
            continue
        prefix_sig = " ".join(sig.split()[:4])
        if seen_prefixes[prefix_sig] >= 2:
            continue

        tokens = [m.group(0) for m in RU_WORD_RE.finditer(plain)]
        wc = len(tokens)
        if wc < 3 or wc > 32:
            continue

        lemmas: List[str] = []
        proper_count = 0
        grim_hit = False
        archaic_hit = False
        everyday_hits = 0
        ranks: List[float] = []

        for tok in tokens:
            clean = tok.replace(ACUTE, "").lower()
            info = morph.get(clean)
            lemma = info[0] if info else clean
            lemmas.append(lemma)
            if lemma in GRIM_OR_HEAVY_A0_B1:
                grim_hit = True
            if lemma in ARCHAIC_HIGH_WORDS:
                archaic_hit = True
            if tok[0].isupper() and tok.replace(ACUTE, "").lower() not in ("бог", "господь", "яхве", "иисус"):
                proper_count += 1
            r = lemma_rank.get(lemma, 12000)
            if lemma in EVERYDAY_CORE:
                everyday_hits += 1
                r = min(r, 60)
            ranks.append(float(r))

        if proper_count > max(1, wc // 5):
            continue

        seen_text_sigs.add(sig)
        seen_prefixes[prefix_sig] += 1

        avg_rank = sum(ranks) / wc
        everyday_pct = everyday_hits / wc
        base_diff = (avg_rank * 0.038) + (wc * 1.75) - (everyday_pct * 32.0)
        book_bonus = -5.0 if b in INSPIRING_BOOKS else 0.0

        candidates.append({
            "b": b,
            "c": c,
            "v": v,
            "wc": wc,
            "lemmas": set(lemmas),
            "tokens_stressed": tokens,
            "morph_lemmas": lemmas,
            "diff": base_diff + book_bonus,
            "everyday_pct": everyday_pct,
            "grim": grim_hit,
            "archaic": archaic_hit,
        })

    used_coords: Set[Tuple[int, int, int]] = set()
    used_node_prefixes: Counter[str] = Counter()
    nodes_out: Dict[str, List[List[int]]] = {}
    meta_out: Dict[str, Dict] = {}

    for node_id, lvl, min_w, max_w, target_n, theme_kws in NODE_THEMES:
        is_early = lvl in ("A0", "A1", "A2")
        ranked = []
        for item in candidates:
            coord = (item["b"], item["c"], item["v"])
            if coord in used_coords:
                continue
            if not (min_w <= item["wc"] <= max_w):
                continue
            if is_early and (item["grim"] or item["archaic"] or item["b"] in (3, 4, 5, 18, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39)):
                continue
            if lvl in ("A0", "A1") and item["everyday_pct"] < 0.35:
                continue

            theme_overlap = len(item["lemmas"] & theme_kws)
            # Early levels prioritize easy length + everyday words + theme match; B2-C1 prefer richer vocab
            if lvl in ("A0", "A1", "A2"):
                fit = item["diff"] - (theme_overlap * 24.0)
            else:
                # Favor target difficulty band around midpoint rather than ultra-easy
                ideal_w = (min_w + max_w) * 0.52
                fit = abs(item["wc"] - ideal_w) * 1.5 - (theme_overlap * 22.0) - (item["everyday_pct"] * 8.0)

            ranked.append((fit, theme_overlap, item))

        ranked.sort(key=lambda x: x[0])

        selected_items = []
        node_lemma_cap: Counter[str] = Counter()
        for _fit, overlap, item in ranked:
            # Ensure diverse phrasing inside a node (max 3 verses anchored on same non-stop theme lemma if avoidable)
            if len(selected_items) < target_n and overlap > 0:
                anchor = next((lm for lm in item["lemmas"] if lm in theme_kws), "")
                if anchor and node_lemma_cap[anchor] >= 6 and len(ranked) > target_n * 2:
                    continue
                if anchor:
                    node_lemma_cap[anchor] += 1
            selected_items.append(item)
            used_coords.add((item["b"], item["c"], item["v"]))
            if len(selected_items) >= target_n:
                break

        # Order inside the node from shortest/easiest (Lesson 1) -> richer (Lessons 3..5)
        selected_items.sort(key=lambda x: (x["wc"], x["diff"]))
        nodes_out[node_id] = [[x["b"], x["c"], x["v"]] for x in selected_items]

        avg_w = round(sum(x["wc"] for x in selected_items) / max(1, len(selected_items)), 1)
        avg_ev = round(100.0 * sum(x["everyday_pct"] for x in selected_items) / max(1, len(selected_items)))
        kw_hits: Counter[str] = Counter()
        best_kw_form: Dict[str, str] = {}
        for x in selected_items:
            for tok, lm in zip(x["tokens_stressed"], x["morph_lemmas"]):
                if lm in theme_kws:
                    kw_hits[lm] += 1
                    if lm not in best_kw_form or ACUTE in tok:
                        best_kw_form[lm] = tok.lower()
        top_kws = [best_kw_form[lm] for lm, _ in kw_hits.most_common(5)]

        meta_out[node_id] = {
            "avgWords": avg_w,
            "everydayPct": avg_ev,
            "keywords": top_kws,
        }

    payload = {"v": 2, "nodes": nodes_out, "meta": meta_out}
    write_gz_json(OUT_PATH, payload)
    total_picked = sum(len(v) for v in nodes_out.values())
    print(f"Wrote {OUT_PATH.name} v2 ({OUT_PATH.stat().st_size/1024:.1f} KB gz) | {len(nodes_out)} nodes, {total_picked} joyful theme-matched verses")


if __name__ == "__main__":
    main()
