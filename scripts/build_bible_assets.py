#!/usr/bin/env python3
"""
Builds compact, native-fast offline Bible assets under public/data/:
  - public/data/bibles/BTI.json.gz     (Russian BTI, contextually stressed across all 66 books)
  - public/data/bibles/SYNOD.json.gz   (Russian Synodal, contextually stressed across all 66 books)
  - public/data/bibles/NRT.json.gz     (Russian NRT, contextually stressed across all 66 books)
  - public/data/bibles/BSB.json.gz     (English BSB)
  - public/data/bibles/CUV.json.gz     (Chinese CUV)
  - public/data/bibles/WLCa.json.gz    (Biblical Hebrew OT with Strong's tags)
  - public/data/bibles/SBLGNT.json.gz  (Koine Greek NT with Strong's & morphology tags)
  - public/data/strongs-index.json.gz  (Complete H/G Strong's concordance across all 31,171 original verses)

Uses:
  1. Biblical Russian grammatical homograph & orthoepy rules (prepositions, modifiers, verbal mood)
  2. RUAccent neural contextual homograph model (`tiny2`, batched) + 3.19M wordform dictionary
  3. Synodal orthography normalization (-цем -> -цом, -аго -> -ого, ё -> е stress transfer)
  4. Productive Russian morphology (prefix stripping + nominal/adjectival/verbal stem transfer)
  5. Neural character accentuator (`accent_model`) + Hebrew/Greek proper-name final-syllable fallback
"""

from __future__ import annotations

import json
import re
import time
import urllib.request
from collections import defaultdict
from pathlib import Path

from ruaccent import RUAccent
from ruaccent.text_preprocessor import TextPreprocessor

from lib.bible_io import ACUTE, BIBLES_DIR as OUT_BIBLES_DIR, DATA_DIR, ROOT, pack_coord, write_gz_json as atomic_write_gz_json

CACHE_DIR = ROOT / "scripts" / ".cache"
OUT_STRONGS_PATH = DATA_DIR / "strongs-index.json.gz"

VOWELS = set("аеёиоуыэюя")
TOKEN_RE = re.compile(r"(<[^>]+>|[а-яА-ЯёЁ]+(?:-[а-яА-ЯёЁ]+)*)")

TRANSLATIONS = ["BTI", "SYNOD", "NRT", "BSB", "WLCa", "SBLGNT"]
RUSSIAN_TRANSLATIONS = ["BTI", "SYNOD", "NRT"]

# Verified Biblical proper names & orthoepic forms (lemma base forms + invariants).
# Declension stems automatically propagate these stresses to inflected case forms!
BIBLICAL_ORTHOEPY_OVERRIDES = {
    # Biblical proper names & places
    "иисус": "иис+ус",
    "христос": "христ+ос",
    "господь": "госп+одь",
    "господу": "г+осподу",
    "господом": "г+осподом",
    "господи": "г+осподи",
    "бога": "б+ога",
    "богу": "б+огу",
    "богом": "б+огом",
    "боге": "б+оге",
    "боже": "б+оже",
    "боги": "б+оги",
    "богов": "бог+ов",
    "богам": "бог+ам",
    "богами": "бог+ами",
    "богах": "бог+ах",
    "иоав": "ио+ав",
    "исав": "ис+ав",
    "лаван": "лав+ан",
    "авимелех": "авимел+ех",
    "неффалим": "неффал+им",
    "эдом": "эд+ом",
    "аморрей": "аморр+ей",
    "аморреев": "аморр+еев",
    "аморреи": "аморр+еи",
    "феразеи": "фераз+еи",
    "ферезеев": "ферез+еев",
    "иевусеи": "иевус+еи",
    "иевусеев": "иевус+еев",
    "рефаимов": "рефа+имов",
    "мерари": "мер+ари",
    "ииуй": "ии+уй",
    "иегу": "иег+у",
    "гива": "г+ива",
    "ефа": "+ефа",
    "галаад": "гала+ад",
    "седекия": "седек+ия",
    "шехем": "шех+ем",
    "урия": "ур+ия",
    "элеазар": "элеаз+ар",
    "фамарь": "фам+арь",
    "адония": "ад+ония",
    "охозия": "ох+озия",
    "мардохей": "мардох+ей",
    "беная": "бен+ая",
    "сеир": "се+ир",
    "валак": "вал+ак",
    "цадок": "цад+ок",
    "манассиина": "манасс+иина",
    "халев": "хал+ев",
    "вефиль": "веф+иль",
    "амнон": "амн+он",
    "ноеминь": "ноем+инь",
    "ахикам": "ахик+ам",
    "шими": "ш+ими",
    "иодай": "иод+ай",
    "иодая": "иод+ая",
    "иеффай": "иефф+ай",
    "арнон": "арн+он",
    "рамот": "рам+от",
    "иоахаз": "иоах+аз",
    "башан": "баш+ан",
    "иоханан": "иохан+ан",
    "венадад": "венад+ад",
    "шимей": "шим+ей",
    "шева": "ш+ева",
    "ханан": "хан+ан",
    "хелкия": "хелк+ия",
    "махли": "махл+и",
    "мадианитян": "мадианит+ян",
    "кириаф": "кири+аф",
    "кармил": "карм+ил",
    "капернаум": "каперна+ум",
    "иезавель": "иезав+ель",
    "ахитув": "ахит+ув",
    "шафан": "шаф+ан",
    "сигон": "сиг+он",
    "мааха": "ма+аха",
    "мельхиседек": "мельхисед+ек",
    "мелхиседек": "мелхисед+ек",
    "навуходоносор": "навуходон+осор",
    "артаксеркс": "артакс+еркс",
    "валтасар": "валтас+ар",
    "вифания": "виф+ания",
    "вифсаида": "вифса+ида",
    "вирсавия": "вирс+авия",
    "варава": "вар+авва",
    "варавва": "вар+авва",
    "еммаус": "емма+ус",
    "закхей": "закх+ей",
    "синай": "син+ай",
    "голгофа": "голг+офа",
    "гефсимания": "гефсим+ания",
    "иерусалим": "иерусал+им",
    "вифлеем": "вифле+ем",
    "назарет": "назар+ет",
    "египет": "ег+ипет",
    "израиль": "изр+аиль",
    "саул": "са+ул",
    "моав": "мо+ав",
    "ахав": "ах+ав",
    "завулон": "завул+он",
    "левий": "лев+ий",
    "левия": "л+евия",
    "левию": "л+евию",
    "левием": "л+евием",
    "езекия": "езек+ия",
    "иеровоам": "иерово+ам",
    "асир": "ас+ир",
    "авессалом": "авессал+ом",
    "иосия": "и+осия",
    "иосии": "и+осии",
    "ионафан": "ионаф+ан",
    "авраам": "авра+ам",
    "исаак": "иса+ак",
    "иаков": "и+аков",
    "иакова": "и+акова",
    "иакову": "и+акову",
    "иаковом": "и+аковом",
    "иакове": "и+акове",
    "захария": "зах+ария",
    "елизавета": "елизав+ета",
    "варфоломей": "варфолом+ей",
    "моисей": "моис+ей",
    "давид": "дав+ид",
    "соломон": "солом+он",
    "иоанн": "ио+анн",
    "никодим": "никод+им",
    "лазарь": "л+азарь",
    "мария": "мар+ия",
    "магдалина": "магдал+ина",
    "иосиф": "и+осиф",
    "иуда": "и+уда",
    "иудея": "иуд+ея",
    "самария": "самар+ия",
    "галилея": "галил+ея",
    "иордан": "иорд+ан",
    "пилат": "пил+ат",
    "фарисей": "фарис+ей",
    "саддукей": "саддук+ей",
    "аминь": "ам+инь",
    "аллилуйя": "аллил+уйя",
    "осанна": "ос+анна",
    "мессия": "месс+ия",
    "евангелие": "ев+ангелие",
    # High-frequency Biblical words / Synodal quirks
    "небо": "н+ебо",
    "небом": "н+ебом",
    "небе": "н+ебе",
    "ибо": "+ибо",
    "очи": "+очи",
    "очей": "оч+ей",
    "очам": "оч+ам",
    "очами": "оч+ами",
    "очах": "оч+ах",
    "днесь": "днесь",
    "уста": "уст+а",
    "устам": "уст+ам",
    "устами": "уст+ами",
    "устах": "уст+ах",
    "десница": "десн+ица",
    "шуйца": "ш+уйца",
    "чело": "чел+о",
    "ланиту": "лан+иту",
    "риза": "р+иза",
    "ризы": "р+изы",
    "ветхий": "в+етхий",
    "домы": "д+омы",
    "духи": "д+ухи",
}

# Entries in acc.omographs that are archaic/dialect/slang artifacts rather than real choices in Scripture.
# Mapping word -> fixed pattern bypasses ambiguous classification & prevents nonsensical stresses (e.g. О́дин, матери́, св+оему).
INVARIANT_OMO_OVERRIDES = {
    "один": "од+ин",
    "одна": "одн+а",
    "одно": "одн+о",
    "одни": "одн+и",
    "того": "тог+о",
    "тому": "том+у",
    "этого": "+этого",
    "этому": "+этому",
    "моего": "моег+о",
    "моему": "моем+у",
    "твоего": "твоег+о",
    "твоему": "твоем+у",
    "своего": "своег+о",
    "своему": "своем+у",
    "моя": "мо+я",
    "мою": "мо+ю",
    "твоя": "тво+я",
    "твою": "тво+ю",
    "своя": "сво+я",
    "свою": "сво+ю",
    "была": "был+а",
    "были": "б+ыли",
    "было": "б+ыло",
    "после": "п+осле",
    "перед": "п+еред",
    "матери": "м+атери",
    "сыновья": "сыновь+я",
    "родила": "родил+а",
    "родился": "род+ился",
    "родились": "родил+ись",
    "родилась": "родил+ась",
    "создал": "созд+ал",
    "создали": "созд+али",
    "пищу": "п+ищу",
    "стада": "стад+а",
    "жила": "жил+а",
    "жили": "ж+или",
    "взяла": "взял+а",
    "пришла": "пришл+а",
    "пришли": "пришл+и",
    "ушла": "ушл+а",
    "пошла": "пошл+а",
    "пошли": "пошл+и",
    "нашла": "нашл+а",
    "сама": "сам+а",
    "само": "сам+о",
    "сами": "сам+и",
    "меньше": "м+еньше",
    "больше": "б+ольше",
    "лучше": "л+учше",
    "хуже": "х+уже",
    "бога": "б+ога",
    "неба": "н+еба",
    "сына": "с+ына",
    "дары": "дар+ы",
    "жены": None,  # Handled contextually (жёны vs жены́)
    "сестры": None,  # Handled contextually (сёстры vs сестры́)
    "звезды": None,
    "слезы": None,
}

GEN_PREP = {
    "из", "изо", "от", "ото", "без", "безо", "у", "до", "для", "ради",
    "кроме", "вместо", "около", "возле", "поверх", "внутри", "вне",
    "вокруг", "посреди", "среди", "близ", "вблизи", "с", "со",
}
GEN_SG_MOD_RE = re.compile(r"(ого|его|ей|ой)$")
PLURAL_MOD = {
    "все", "эти", "те", "мои", "твои", "свои", "наши", "ваши", "их",
    "многие", "другие", "иные", "новые", "чистые", "добрые", "святые",
    "великие", "тихие", "живые", "глубокие", "большие", "первые",
    "последние", "белые", "мёртвые", "мертвые", "каменные", "праведные",
    "громкие", "дальние", "чужие", "пустынные", "высокие", "земные",
    "небесные", "человеческие", "оба", "обе",
}
INDICATIVE_2PL_CUES = {
    "вы", "ли", "что", "кого", "чего", "как", "почему", "зачем",
    "куда", "где", "когда", "если", "разве", "неужели", "потому", "ибо",
}
FEM_SUBJECT_CUES = {
    "она", "мария", "марфа", "земля", "вода", "церковь", "буря",
    "толпа", "женщина", "мать", "жена", "сестра", "душа", "река",
}

IMP_IND_PAIRS = {
    "любите": ("л+юбите", "люб+ите"),
    "просите": ("пр+осите", "прос+ите"),
    "ищите": ("+ищите", "ищ+ите"),
    "молитесь": ("м+олитесь", "мол+итесь"),
    "ходите": ("х+одите", "ход+ите"),
    "держите": ("д+ержите", "держ+ите"),
    "смотрите": ("см+отрите", "смотр+ите"),
    "терпите": ("т+ерпите", "терп+ите"),
    "учите": ("+учите", "уч+ите"),
    "носите": ("н+осите", "нос+ите"),
    "служите": ("сл+ужите", "служ+ите"),
    "судите": ("с+удите", "суд+ите"),
    "цените": ("ц+ените", "цен+ите"),
    "дарите": ("д+арите", "дар+ите"),
    "творите": ("тв+орите", "твор+ите"),
}


def count_vowels(word: str) -> int:
    return sum(1 for ch in word.lower() if ch in VOWELS)


def fetch_or_cache_json(url: str, cache_name: str):
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    path = CACHE_DIR / cache_name
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    print(f"Downloading {url} ...")
    req = urllib.request.Request(url, headers={"User-Agent": "SLOVO-Bible-Builder/1.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = resp.read().decode("utf-8")
    path.write_text(raw, encoding="utf-8")
    return json.loads(raw)


def apply_plus_pattern_to_original(orig: str, plus_pattern: str) -> str:
    """
    Applies the stressed vowel position from `plus_pattern` (e.g. 'сл+ова', 'св+яты')
    onto the original word `orig` WITHOUT altering original characters ('е' vs 'ё', case, etc.).
    Places combining acute (\u0301) directly after the stressed vowel (skipping if that vowel is 'ё').
    """
    if count_vowels(orig) <= 1 or ACUTE in orig or "ё" in orig.lower():
        return orig
    plus_pos = plus_pattern.find("+")
    if plus_pos < 0 or plus_pos + 1 >= len(plus_pattern):
        return orig

    # Map vowel ordinal from pattern onto orig's vowels for rock-solid robustness
    pat_clean = plus_pattern.replace("+", "")
    if len(pat_clean) == len(orig) and plus_pos < len(orig):
        target_idx = plus_pos
    else:
        # Count which vowel index (0-based) had the '+'
        vowel_ord = sum(1 for ch in pat_clean[:plus_pos].lower() if ch in VOWELS)
        orig_vowel_idxs = [i for i, ch in enumerate(orig.lower()) if ch in VOWELS]
        if not orig_vowel_idxs:
            return orig
        target_idx = orig_vowel_idxs[min(vowel_ord, len(orig_vowel_idxs) - 1)]

    if target_idx < 0 or target_idx >= len(orig):
        return orig
    if orig[target_idx].lower() not in VOWELS or orig[target_idx].lower() == "ё":
        return orig
    return orig[: target_idx + 1] + ACUTE + orig[target_idx + 1 :]


def resolve_deterministic_homograph(lower: str, words_lower: list[str], idx: int) -> str | None:
    prev = words_lower[idx - 1] if idx > 0 else ""
    prev2 = words_lower[idx - 2] if idx > 1 else ""
    nxt = words_lower[idx + 1] if idx + 1 < len(words_lower) else ""
    win_back = set(words_lower[max(0, idx - 3) : idx])

    if lower == "глаза":
        if (
            prev in {"из", "от", "без", "до", "у", "для", "ради"}
            or prev in {"одного", "моего", "твоего", "своего", "правого", "левого", "этого"}
            or (prev2 in {"из", "от", "без"} and GEN_SG_MOD_RE.search(prev))
        ):
            return "гл+аза"
        if prev in {"в", "во", "на", "перед", "за"}:
            return "глаз+а"
        return None

    if lower == "слова":
        if (
            prev in GEN_PREP
            or prev in {
                "одного", "единого", "каждого", "всякого", "доброго", "живого", "вечного",
                "этого", "того", "такого", "божьего", "божия", "моего", "твоего", "своего",
                "семя", "слушатель", "исполнитель", "сила", "свет",
            }
            or (prev2 in GEN_PREP and GEN_SG_MOD_RE.search(prev))
        ):
            return "сл+ова"
        return None

    if lower == "руки":
        if (
            prev in GEN_PREP
            or prev in {
                "правой", "левой", "десной", "одной", "моей", "твоей", "своей",
                "сильной", "крепкой", "протянутой",
            }
            or (prev2 in GEN_PREP and (prev in {"его", "ее", "её"} or bool(GEN_SG_MOD_RE.search(prev))))
        ):
            return "рук+и"
        if prev in {"в", "во", "на", "под", "через"}:
            return "р+уки"
        return None

    if lower == "ноги":
        if prev in GEN_PREP or prev in {"правой", "левой", "одной", "моей", "твоей", "своей"}:
            return "ног+и"
        if prev in {"в", "во", "на", "под"}:
            return "н+оги"
        return None

    if lower == "головы":
        if (
            prev in GEN_PREP
            or prev in {"моей", "твоей", "своей", "одной", "этой", "волос", "волосы"}
            or (prev2 in GEN_PREP and (prev == "его" or bool(GEN_SG_MOD_RE.search(prev))))
        ):
            return "голов+ы"
        return None

    if lower == "земли":
        if prev in PLURAL_MOD or prev in {"на", "в", "во", "через", "сквозь"}:
            return "з+емли"
        if prev in GEN_PREP:
            return "земл+и"
        return None

    if lower == "воды":
        if prev in PLURAL_MOD or nxt in {"морские", "великие", "глубокие", "тихие", "живые", "многие", "речные"}:
            return "в+оды"
        if prev in GEN_PREP:
            return "вод+ы"
        return None

    if lower == "души":
        if prev in PLURAL_MOD or prev in {"спасает", "укрепляет", "хранит", "искупил", "спас"}:
            return "д+уши"
        if prev in GEN_PREP:
            return "душ+и"
        return None

    if lower == "горы":
        if (
            prev in GEN_PREP
            or prev in {"вершина", "склон", "подножие", "этой", "той", "святой", "высокой", "синайской", "масличной", "елеонской"}
        ):
            return "гор+ы"
        if prev in PLURAL_MOD or prev in {"на", "через"}:
            return "г+оры"
        return None

    if lower == "века":
        if prev in PLURAL_MOD or prev in {"на", "через", "сквозь", "во"}:
            return "век+а"
        if prev in GEN_PREP or prev in {"сего", "этого", "того"}:
            return "в+ека"
        return None

    if lower == "начала":
        if prev in FEM_SUBJECT_CUES or re.search(r"(ть|ться)$", nxt):
            return "начал+а"
        if prev in GEN_PREP or prev == "самого":
            return "нач+ала"
        return None

    if lower == "дорога":
        if prev in {"как", "мне", "тебе", "ему", "нам", "вам", "очень", "столь", "весьма", "была"} or nxt in {"мне", "господу", "богу", "для"}:
            return "дорог+а"
        return None

    if lower == "слезы":
        if prev in GEN_PREP or prev in {"одной", "ни", "капли", "каплю", "этой", "той", "единой", "нет"}:
            return "слез+ы"
        return "сл+езы"

    if lower == "звезды":
        if prev in GEN_PREP or prev in {"одной", "этой", "той", "каждой", "утренней", "яркой", "свет", "сияние", "имя"}:
            return "звезд+ы"
        return "зв+езды"

    if lower == "жены":
        if prev in PLURAL_MOD or prev in {"святые", "благочестивые", "мудрые", "верные"} or nxt in {"ваши", "их", "повинуйтесь", "пришли", "стояли", "плакали"}:
            return "ж+ены"
        return "жен+ы"

    if lower == "сестры":
        if prev in PLURAL_MOD or (prev == "и" and prev2 in {"братья", "братия"}) or nxt in {"мои", "наши", "ваши", "пришли", "сказали"}:
            return "с+естры"
        return "сестр+ы"

    if lower == "учителя":
        if prev in PLURAL_MOD or nxt in {"закона", "народа", "израиля", "и"}:
            return "учител+я"
        return "уч+ителя"

    if lower == "пропасть":
        if prev in {"не", "чтобы", "может", "могут", "даст", "дал", "хочет"}:
            return "проп+асть"
        return "пр+опасть"

    if lower in IMP_IND_PAIRS:
        ind, imp = IMP_IND_PAIRS[lower]
        if "вы" in win_back or (prev in INDICATIVE_2PL_CUES and nxt == "вы"):
            return ind
        return imp

    return None


def build_base_dict(acc: RUAccent) -> dict[str, str]:
    base_dict: dict[str, str] = {}

    # 1. Start from ruaccent's 3.19M standard dictionary
    for k, v in acc.accents.items():
        if "+" in v:
            base_dict[k] = v

    # 2. Fold ё -> е entries so Synodal/NRT words missing 'ё' resolve accurately (пошел -> пош+ел)
    for k, v in acc.accents.items():
        if "ё" in k:
            ke = k.replace("ё", "е")
            if ke not in base_dict:
                idx = v.find("ё")
                if idx >= 0 and (idx == 0 or v[idx - 1] != "+"):
                    vp = v[:idx] + "+" + v[idx:]
                else:
                    vp = v
                base_dict[ke] = vp.replace("ё", "е")

    for k, v in acc.yo_words.items():
        ke = k.replace("ё", "е")
        if ke not in base_dict and "ё" in v:
            idx = v.find("ё")
            base_dict[ke] = (v[:idx] + "+" + v[idx:]).replace("ё", "е")

    # 3. Overlay curated Biblical orthoepy overrides (wins over secular noise)
    base_dict.update(BIBLICAL_ORTHOEPY_OVERRIDES)
    return base_dict


def morph_transfer_lookup(w: str, base_dict: dict[str, str], memo: dict[str, str | None]) -> str | None:
    if w in memo:
        return memo[w]

    def _lookup_inner(word: str) -> str | None:
        if word in base_dict:
            return base_dict[word]

        # Synodal orthographic forms (-цем/-жем/-шем -> -цом/-жом/-шом, -аго -> -ого, -ию -> -ью)
        synodal_subs = [
            ("цем$", "цом"), ("жем$", "жом"), ("шем$", "шом"), ("щем$", "щом"),
            ("аго$", "ого"), ("яго$", "его"), ("ию$", "ью"), ("ия$", "ья"), ("ие$", "ье"),
        ]
        for pat, rep in synodal_subs:
            w2 = re.sub(pat, rep, word)
            if w2 != word and w2 in base_dict:
                s = base_dict[w2]
                p = s.find("+")
                if 0 <= p < len(word):
                    return word[:p] + "+" + word[p:]

        # Productive prefix stripping (необрезанных <- обрезанных, премудрый <- мудрый)
        for pref in ("не", "пре", "все", "полу", "сверх", "противо", "без", "бес", "со"):
            if word.startswith(pref) and len(word) - len(pref) >= 4:
                rest = word[len(pref) :]
                if rest in base_dict:
                    s = base_dict[rest]
                    p = s.find("+")
                    if p >= 0:
                        return word[: len(pref) + p] + "+" + word[len(pref) + p :]

        # Fixed-stem declension / proper-noun / adjective / verb suffix transfer
        suffix_rules = [
            ("а", ("", "я", "й", "о", "ы")),
            ("у", ("", "я", "й", "о", "а")),
            ("ом", ("", "я", "й", "о")),
            ("е", ("", "а", "я", "й", "о", "ь")),
            ("ы", ("", "а")),
            ("и", ("я", "й", "а", "ь", "")),
            ("ю", ("я", "й", "ь", "")),
            ("ем", ("й", "я", "е", "ь", "")),
            ("ям", ("я", "й", "ье", "ия")),
            ("ями", ("я", "й", "ье", "ия")),
            ("ях", ("я", "й", "ье", "ия")),
            ("ам", ("", "а", "ы")),
            ("ами", ("", "а", "ы")),
            ("ах", ("", "а", "ы")),
            ("ов", ("", "а", "ы")),
            ("ев", ("й", "ь", "", "и", "ий")),
            ("еев", ("ей", "еи")),
            ("ою", ("а", "о")),
            ("ею", ("а", "я", "е")),
            ("ой", ("а", "о")),
            ("ей", ("я", "а", "ь", "и")),
            ("ии", ("ия", "ий")),
            ("ию", ("ия", "ий")),
            ("ией", ("ия",)),
            ("иею", ("ия",)),
            ("ся", ("",)),
            ("сь", ("",)),
            ("ина", ("", "а", "ия")),
            ("ину", ("", "а", "ия")),
            ("ине", ("", "а", "ия")),
            ("ины", ("", "а", "ия")),
            ("ин", ("", "а", "ия")),
        ]
        for suf, reps in suffix_rules:
            if word.endswith(suf) and len(word) > len(suf) + 2:
                stem = word[: -len(suf)]
                for rep in reps:
                    cand = stem + rep
                    if cand in base_dict:
                        s = base_dict[cand]
                        p = s.find("+")
                        if 0 <= p < len(stem):
                            return word[:p] + "+" + word[p:]
        return None

    res = _lookup_inner(w)
    memo[w] = res
    return res


def predict_oov_pattern(w: str, acc: RUAccent, oov_cache: dict[str, str]) -> str:
    if w in oov_cache:
        return oov_cache[w]
    # Try ruaccent character neural predictor
    pred = acc.accent_model.put_accent(w)
    if "+" not in pred or count_vowels(pred) != count_vowels(w):
        # Clean Hebrew/Greek Biblical proper-name phonotactic fallback:
        # stress final closed syllable (e.g. Мера́ри/Авимеле́х) or penultimate vowel
        v_idxs = [i for i, ch in enumerate(w) if ch in VOWELS]
        if v_idxs:
            pos = v_idxs[-1] if w[-1] not in VOWELS and len(v_idxs) >= 2 else v_idxs[max(0, len(v_idxs) - 2)]
            pred = w[:pos] + "+" + w[pos:]
    oov_cache[w] = pred
    return pred


def accent_russian_verses(verses: list[dict], acc: RUAccent, base_dict: dict[str, str], oov_cache: dict[str, str]) -> list[list]:
    """
    Contextually accentuates an entire Russian Bible translation (31k–37k verses):
      - Pass 1: Tokenize verses preserving HTML tags, resolve deterministic grammar homographs + dict + morph,
                and collect remaining genuine contextual homograph queries for batched tiny2 inference.
      - Pass 2: Batch classify collected homographs (cached by normalized 5-gram context window for ultra speed).
      - Pass 3: Emit compact [book, chapter, verse, stressedText] rows.
    """
    parsed_verses = []
    omo_queries: dict[str, tuple[str, list[str]]] = {}  # cache_key -> (marked_text, variants)
    verse_pending = []  # (verse_idx, token_idx, cache_key)

    valid_omographs = {
        k: v
        for k, v in acc.omographs.items()
        if k not in INVARIANT_OMO_OVERRIDES and k not in BIBLICAL_ORTHOEPY_OVERRIDES and count_vowels(k) >= 2
    }

    t0 = time.time()
    morph_memo: dict[str, str | None] = {}

    for v_idx, v in enumerate(verses):
        text = v.get("text", "") or ""
        parts = TOKEN_RE.split(text)
        word_positions = []
        words_lower = []
        for idx, p in enumerate(parts):
            if p and not p.startswith("<") and re.match(r"^[а-яА-ЯёЁ]+(?:-[а-яА-ЯёЁ]+)*$", p):
                word_positions.append(idx)
                words_lower.append(p.lower())

        resolved_parts = list(parts)
        for wi, part_idx in enumerate(word_positions):
            orig = parts[part_idx]
            lower = words_lower[wi]
            if count_vowels(lower) <= 1 or "ё" in lower:
                continue

            # Hyphenated words: accent each multi-syllable segment independently
            if "-" in orig:
                segs = orig.split("-")
                new_segs = []
                for seg in segs:
                    sl = seg.lower()
                    if count_vowels(sl) <= 1 or "ё" in sl or sl in {"то", "либо", "нибудь", "таки", "ка"}:
                        new_segs.append(seg)
                    else:
                        pat = morph_transfer_lookup(sl, base_dict, morph_memo) or predict_oov_pattern(sl, acc, oov_cache)
                        new_segs.append(apply_plus_pattern_to_original(seg, pat))
                resolved_parts[part_idx] = "-".join(new_segs)
                continue

            # Layer 0: Blocklist / Invariant overrides & capitalized Sacred Titles (Господа -> Го́спода)
            if lower == "господа" and orig[0].isupper():
                resolved_parts[part_idx] = apply_plus_pattern_to_original(orig, "г+оспода")
                continue
            if lower in INVARIANT_OMO_OVERRIDES and INVARIANT_OMO_OVERRIDES[lower]:
                resolved_parts[part_idx] = apply_plus_pattern_to_original(orig, INVARIANT_OMO_OVERRIDES[lower])
                continue

            # Layer 1: Deterministic Biblical Russian grammatical homograph rules
            det_pat = resolve_deterministic_homograph(lower, words_lower, wi)
            if det_pat:
                resolved_parts[part_idx] = apply_plus_pattern_to_original(orig, det_pat)
                continue

            # Layer 2: Queue genuine contextual homograph for batched neural classification
            variants = valid_omographs.get(lower)
            if variants:
                left = max(0, wi - 6)
                right = min(len(words_lower), wi + 7)
                win_tokens = []
                for ci in range(left, right):
                    if ci == wi:
                        win_tokens.append(" <w>" + words_lower[ci] + "</w> ")
                    else:
                        win_tokens.append(parts[word_positions[ci]])
                marked_text = TextPreprocessor.join_for_model(win_tokens)
                ctx_sig = f"{lower}|{' '.join(words_lower[max(0, wi - 2):min(len(words_lower), wi + 3)])}"
                if ctx_sig not in omo_queries:
                    omo_queries[ctx_sig] = (marked_text, variants)
                verse_pending.append((v_idx, part_idx, ctx_sig))
                continue

            # Layer 3 & 4: Dictionary + morphology transfer + neural OOV fallback
            pat = morph_transfer_lookup(lower, base_dict, morph_memo) or predict_oov_pattern(lower, acc, oov_cache)
            resolved_parts[part_idx] = apply_plus_pattern_to_original(orig, pat)

        parsed_verses.append([v.get("book", 1), v.get("chapter", 1), v.get("verse", 1), resolved_parts])

    # Run batched ONNX tiny2 classification on deduplicated contextual homographs
    unique_items = list(omo_queries.items())
    omo_results: dict[str, str] = {}
    batch_texts, batch_hyps, batch_counts, batch_keys = [], [], [], []
    max_hyps = 128

    def flush_batch():
        if not batch_keys:
            return
        chosen = acc.omograph_model.classify(batch_texts, batch_hyps, batch_counts)
        for k, ans in zip(batch_keys, chosen):
            omo_results[k] = ans
        batch_texts.clear()
        batch_hyps.clear()
        batch_counts.clear()
        batch_keys.clear()

    for ctx_sig, (marked_text, variants) in unique_items:
        if batch_hyps and len(batch_hyps) + len(variants) > max_hyps:
            flush_batch()
            if len(omo_results) % 2000 < 130:
                print(f"    ...homographs classified: {len(omo_results)}/{len(unique_items)}", flush=True)
        batch_texts.extend([marked_text] * len(variants))
        batch_hyps.extend(variants)
        batch_counts.append(len(variants))
        batch_keys.append(ctx_sig)
    flush_batch()

    # Apply resolved contextual homographs back into verses
    for v_idx, part_idx, ctx_sig in verse_pending:
        parts = parsed_verses[v_idx][3]
        orig = parts[part_idx]
        pat = omo_results[ctx_sig]
        parts[part_idx] = apply_plus_pattern_to_original(orig, pat)

    out_rows = [[b, c, v, "".join(parts)] for b, c, v, parts in parsed_verses]
    print(
        f"  Accented {len(out_rows)} verses ({len(verse_pending)} homographs -> {len(unique_items)} unique contexts) in {time.time() - t0:.2f}s"
    )
    return out_rows


def build_strongs_index(wlca_rows: list[dict], sblgnt_rows: list[dict]) -> dict[str, list[int]]:
    """
    Extracts every <S>H#### / G####</S> occurrence from WLCa (OT) & SBLGNT (NT)
    and stores packed sorted coordinates: book * 1_000_000 + chapter * 1_000 + verse.
    """
    strongs_map: dict[str, list[int]] = defaultdict(list)
    seen_per_code: dict[str, int] = {}

    def ingest(rows: list[dict], default_prefix: str):
        for row in rows:
            b = int(row.get("book", 1))
            c = int(row.get("chapter", 1))
            v = int(row.get("verse", 1))
            coord = pack_coord(b, c, v)
            text = row.get("text", "") or ""
            for m in re.finditer(r"<S>\s*([HG]?\d{1,5})\s*</S>", text, re.IGNORECASE):
                raw = m.group(1).strip().upper()
                code = raw if raw[0] in ("H", "G") else f"{default_prefix}{raw}"
                if seen_per_code.get(code) != coord:
                    strongs_map[code].append(coord)
                    seen_per_code[code] = coord

    ingest(wlca_rows, "H")
    ingest(sblgnt_rows, "G")
    return dict(strongs_map)


def write_gz_json(path: Path, data) -> None:
    raw_len = atomic_write_gz_json(path, data)
    gz_len = path.stat().st_size
    print(f"Wrote {path.relative_to(ROOT)} ({gz_len / 1024:.1f} KB gz, {raw_len / 1024 / 1024:.2f} MB raw)")


def main():
    t_start = time.time()
    raw_by_tr: dict[str, list[dict]] = {}
    for tr in TRANSLATIONS:
        raw_by_tr[tr] = fetch_or_cache_json(f"https://bolls.life/static/translations/{tr}.json", f"{tr}.json")
        print(f"Loaded {tr}: {len(raw_by_tr[tr])} verses")

    print("Loading RUAccent (tiny2)...")
    acc = RUAccent()
    acc.load(omograph_model_size="tiny2", use_dictionary=True)
    base_dict = build_base_dict(acc)
    oov_cache: dict[str, str] = {}

    for tr in RUSSIAN_TRANSLATIONS:
        print(f"Processing Russian Bible {tr}...")
        compact = accent_russian_verses(raw_by_tr[tr], acc, base_dict, oov_cache)
        write_gz_json(OUT_BIBLES_DIR / f"{tr}.json.gz", compact)

    for tr in ["BSB", "ESV", "WLCa", "SBLGNT"]:
        if tr == "ESV" and tr not in raw_by_tr:
            raw_by_tr[tr] = fetch_or_cache_json(f"https://bolls.life/static/translations/{tr}.json", f"{tr}.json")
        compact = [[int(v.get("book", 1)), int(v.get("chapter", 1)), int(v.get("verse", 1)), (v.get("text", "") or "").strip()] for v in raw_by_tr[tr]]
        write_gz_json(OUT_BIBLES_DIR / f"{tr}.json.gz", compact)

    niv_books = fetch_or_cache_json("https://cdn.jsdelivr.net/gh/thiagobodruk/bible@master/json/en_niv.json", "en_niv.json")
    niv_compact = []
    for b_idx, b_obj in enumerate(niv_books, start=1):
        for c_idx, ch_verses in enumerate(b_obj.get("chapters", []), start=1):
            for v_idx, v_text in enumerate(ch_verses, start=1):
                niv_compact.append([b_idx, c_idx, v_idx, re.sub(r"\s+([,;:.?!])", r"\1", str(v_text or "")).strip()])
    write_gz_json(OUT_BIBLES_DIR / "NIV.json.gz", niv_compact)

    cunps = fetch_or_cache_json("https://bolls.life/static/translations/CUNPS.json", "CUNPS.json")
    cuv_compact = [[int(v.get("book", 1)), int(v.get("chapter", 1)), int(v.get("verse", 1)), (v.get("text") or "").strip()] for v in cunps]
    write_gz_json(OUT_BIBLES_DIR / "CUV.json.gz", cuv_compact)

    cns = fetch_or_cache_json("https://api.getbible.net/v2/cns.json", "cns.json")
    cnv_compact = []
    for b in cns.get("books", []):
        b_nr = int(b["nr"])
        for c in b.get("chapters", []):
            c_nr = int(c["chapter"])
            for v in c.get("verses", []):
                cnv_compact.append([b_nr, c_nr, int(v["verse"]), re.sub(r"\u3000+", "", str(v.get("text", ""))).strip()])
    write_gz_json(OUT_BIBLES_DIR / "CNV.json.gz", cnv_compact)

    strongs_index = build_strongs_index(raw_by_tr["WLCa"], raw_by_tr["SBLGNT"])
    print(f"Built Strong's index with {len(strongs_index)} distinct H/G codes.")
    write_gz_json(OUT_STRONGS_PATH, strongs_index)

    # Apply consistent Divine Name localization across Chinese (雅伟) and Russian (Яхве) Bibles
    import apply_yhwh_names
    apply_yhwh_names.main()
    import build_nlp_assets
    build_nlp_assets.main()
    import build_study_pack
    build_study_pack.main()
    import build_bible_map
    build_bible_map.main()
    import validate_and_manifest
    validate_and_manifest.main()
    print(f"All Bible assets generated cleanly in {time.time() - t_start:.1f}s!")


if __name__ == "__main__":
    main()
