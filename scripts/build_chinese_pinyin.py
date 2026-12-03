#!/usr/bin/env python3
"""
Build Context-Aware Chinese Pinyin (Tone Marks Only) for ALL 66 Books of CUV & CNV.

Features:
- Pure-Python auto-bootstrap of `pypinyin` + `jieba` into `scripts/.cache/pydeps` (no system pip needed)
  and automatic download/caching of MDBG `cedict_1_0_ts_utf-8_mdbg.txt.gz` (120k+ entries).
- Injects CC-CEDICT phrases + a curated Biblical Chinese Proper Name & Polyphone Disambiguation
  Dictionary (`雅伟`, `耶稣`, `基督`, `使徒行传`, `差遣`, `长老`, `重生`, `还愿`, `供给`, `阿门`, etc.)
  into both `jieba` word segmentation and `pypinyin.load_phrases_dict(...)`.
- Applies clause-level Classical & Biblical polyphone context rules for ambiguous single-character
  function words and verbs (`为 wèi/wéi`, `得 dé/de`, `着 zhe/zháo/zhuó`, `地 dì/de`, `行 xíng/háng`,
  `长 cháng/zhǎng`, `还 hái/huán`, `王 wáng`, `约 yuē`, `了 le/liǎo`, `传 chuán/zhuàn`, `重 zhòng/chóng`).
- Validates 100% Hanzi alignment (`len(hanzi_chars) == len(pinyin_syllables)`), zero numeric tones (1..5),
  and writes compressed per-translation payloads:
    - `public/data/pinyin-CUV.json.gz`
    - `public/data/pinyin-CNV.json.gz`
"""

from __future__ import annotations

import gzip
import io
import os
import re
import sys
import time
import urllib.request
import zipfile
from pathlib import Path
from typing import Dict, List, Tuple

from lib.bible_io import DATA_DIR, ROOT, load_bible, pack_coord, write_gz_json

CACHE_DIR = ROOT / "scripts" / ".cache"
PYDEPS_DIR = CACHE_DIR / "pydeps"
CEDICT_CACHE = CACHE_DIR / "cedict_1_0_ts_utf-8_mdbg.txt.gz"
CEDICT_URL = "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz"

HANZI_RE = re.compile(r"[\u4e00-\u9fff]")
HANZI_RUN_RE = re.compile(r"([\u4e00-\u9fff]+)")
TONE_NUM_MAP = {
    "a": "āáǎà",
    "e": "ēéěè",
    "i": "īíǐì",
    "o": "ōóǒò",
    "u": "ūúǔù",
    "ü": "ǖǘǚǜ",
}


def download_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "SlovoBibleBuilder/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def ensure_python_nlp_deps() -> None:
    """Ensure `pypinyin` and `jieba` are available without touching system site-packages."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    if str(PYDEPS_DIR) not in sys.path:
        sys.path.insert(0, str(PYDEPS_DIR))

    need = []
    for mod in ("pypinyin", "jieba"):
        try:
            __import__(mod)
        except ImportError:
            need.append(mod)

    if not need:
        return

    import json

    PYDEPS_DIR.mkdir(parents=True, exist_ok=True)
    for pkg in need:
        meta = json.loads(download_bytes(f"https://pypi.org/pypi/{pkg}/json").decode("utf-8"))
        wheel_url = None
        sdist_url = None
        for f in meta.get("urls", []):
            if f.get("packagetype") == "bdist_wheel" and f["filename"].endswith(".whl"):
                wheel_url = f["url"]
                break
            if f.get("packagetype") == "sdist" and f["filename"].endswith(".tar.gz"):
                sdist_url = f["url"]
        if wheel_url:
            print(f"Bootstrapping {pkg} wheel into {PYDEPS_DIR.relative_to(ROOT)}...")
            whl_bytes = download_bytes(wheel_url)
            with zipfile.ZipFile(io.BytesIO(whl_bytes)) as zf:
                zf.extractall(PYDEPS_DIR)
        elif sdist_url:
            import tarfile
            print(f"Bootstrapping {pkg} sdist into {PYDEPS_DIR.relative_to(ROOT)}...")
            tgz_bytes = download_bytes(sdist_url)
            with tarfile.open(fileobj=io.BytesIO(tgz_bytes), mode="r:gz") as tf:
                pkg_prefix = f"/{pkg}/"
                for member in tf.getmembers():
                    idx = member.name.find(pkg_prefix)
                    if idx == -1:
                        continue
                    rel = member.name[idx + 1 :]
                    dest = PYDEPS_DIR / rel
                    if member.isdir():
                        dest.mkdir(parents=True, exist_ok=True)
                    elif member.isfile():
                        dest.parent.mkdir(parents=True, exist_ok=True)
                        src = tf.extractfile(member)
                        if src:
                            dest.write_bytes(src.read())
        else:
            raise RuntimeError(f"Could not find wheel or sdist for {pkg} on PyPI")


def ensure_cedict() -> Path:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    if not CEDICT_CACHE.exists():
        print("Downloading MDBG CC-CEDICT lexicon for phrase disambiguation...")
        CEDICT_CACHE.write_bytes(download_bytes(CEDICT_URL))
    return CEDICT_CACHE


def numbered_syllable_to_tone_mark(syl: str) -> str:
    """Convert `zhong1` / `lv3` / `nue4` / `r5` -> tone-marked lowercase pinyin (`zhōng`, `lǚ`, `nüè`)."""
    s = syl.strip().lower().replace("u:", "ü").replace("v", "ü")
    if not s:
        return ""
    if s[-1].isdigit():
        tone = int(s[-1])
        base = s[:-1]
    else:
        return s
    if tone < 1 or tone > 4:
        return base  # 5th/neutral tone

    # Standard pinyin tone placement rule:
    # 1. 'a' or 'e' always takes the mark.
    # 2. 'ou' puts the mark on 'o'.
    # 3. Otherwise the last vowel takes the mark.
    idx = -1
    if "a" in base:
        idx = base.index("a")
    elif "e" in base:
        idx = base.index("e")
    elif "ou" in base:
        idx = base.index("o")
    else:
        for i in range(len(base) - 1, -1, -1):
            if base[i] in TONE_NUM_MAP:
                idx = i
                break

    if idx < 0:
        return base
    ch = base[idx]
    marked = TONE_NUM_MAP[ch][tone - 1]
    return base[:idx] + marked + base[idx + 1 :]


def load_cedict_phrases(cedict_path: Path) -> Dict[str, List[List[str]]]:
    """Parse multi-character simplified Chinese phrases from CC-CEDICT into pypinyin phrase format."""
    phrases: Dict[str, List[List[str]]] = {}
    line_re = re.compile(r"^\S+\s+([\u4e00-\u9fff]{2,12})\s+\[([^\]]+)\]")
    with gzip.open(cedict_path, "rt", encoding="utf-8", errors="ignore") as f:
        for line in f:
            if not line or line.startswith("#"):
                continue
            m = line_re.match(line)
            if not m:
                continue
            simp = m.group(1)
            raw_py = m.group(2).split()
            if len(raw_py) != len(simp):
                continue
            # Keep clean lowercase neutral/toned syllables; skip archaic capital surname defaults unless unambiguous
            if any(tok[0].isupper() for tok in raw_py):
                continue
            converted = [[numbered_syllable_to_tone_mark(tok)] for tok in raw_py]
            if simp not in phrases:
                phrases[simp] = converted
    return phrases


# Curated Biblical Chinese Proper Names, Terms, and Polyphone Disambiguation Overrides
BIBLICAL_PHRASE_DICT: Dict[str, List[List[str]]] = {
    # Divine names & theology
    "雅伟": [["yǎ"], ["wěi"]],
    "雅威": [["yǎ"], ["wēi"]],
    "耶稣": [["yē"], ["sū"]],
    "基督": [["jī"], ["dū"]],
    "弥赛亚": [["mí"], ["sài"], ["yà"]],
    "阿门": [["ā"], ["mén"]],
    "阿们": [["ā"], ["men"]],
    "哈利路亚": [["hā"], ["lì"], ["lù"], ["yà"]],
    "以马内利": [["yǐ"], ["mǎ"], ["nèi"], ["lì"]],
    "圣灵": [["shèng"], ["líng"]],
    "圣洁": [["shèng"], ["jié"]],
    "称义": [["chēng"], ["yì"]],
    "称赞": [["chēng"], ["zàn"]],
    "被称为": [["bèi"], ["chēng"], ["wéi"]],
    "称为": [["chēng"], ["wéi"]],
    "重生": [["chóng"], ["shēng"]],
    "重新": [["chóng"], ["xīn"]],
    "重修": [["chóng"], ["xiū"]],
    "重整": [["chóng"], ["zhěng"]],
    "重重": [["chóng"], ["chóng"]],
    "重担": [["zhòng"], ["dàn"]],
    "贵重": [["guì"], ["zhòng"]],
    "敬重": [["jìng"], ["zhòng"]],
    "看重": [["kàn"], ["zhòng"]],
    "沉重": [["chén"], ["zhòng"]],
    "差遣": [["chāi"], ["qiǎn"]],
    "差役": [["chāi"], ["yì"]],
    "使徒行传": [["shǐ"], ["tú"], ["xíng"], ["zhuàn"]],
    "传道": [["chuán"], ["dào"]],
    "传扬": [["chuán"], ["yáng"]],
    "传福音": [["chuán"], ["fú"], ["yīn"]],
    "流传": [["liú"], ["chuán"]],
    "传说": [["chuán"], ["shuō"]],
    "长老": [["zhǎng"], ["lǎo"]],
    "长子": [["zhǎng"], ["zǐ"]],
    "长兄": [["zhǎng"], ["xiōng"]],
    "长大": [["zhǎng"], ["dà"]],
    "长成": [["zhǎng"], ["chéng"]],
    "成长": [["chéng"], ["zhǎng"]],
    "长进": [["zhǎng"], ["jìn"]],
    "长存": [["cháng"], ["cún"]],
    "长久": [["cháng"], ["jiǔ"]],
    "永远长存": [["yǒng"], ["yuǎn"], ["cháng"], ["cún"]],
    "长袍": [["cháng"], ["páo"]],
    "还愿": [["huán"], ["yuàn"]],
    "偿还": [["cháng"], ["huán"]],
    "归还": [["guī"], ["huán"]],
    "交还": [["jiāo"], ["huán"]],
    "报还": [["bào"], ["huán"]],
    "还有": [["hái"], ["yǒu"]],
    "还在": [["hái"], ["zài"]],
    "还是": [["hái"], ["shì"]],
    "还要": [["hái"], ["yào"]],
    "还没": [["hái"], ["méi"]],
    "还得": [["hái"], ["dé"]],
    "撒种": [["sā"], ["zhǒng"]],
    "撒网": [["sā"], ["wǎng"]],
    "撒谎": [["sā"], ["huǎng"]],
    "撒落": [["sǎ"], ["luò"]],
    "撒下": [["sǎ"], ["xià"]],
    "撒但": [["sā"], ["dàn"]],
    "撒母耳": [["sā"], ["mǔ"], ["ěr"]],
    "撒迦利亚": [["sā"], ["jiā"], ["lì"], ["yà"]],
    "撒拉": [["sā"], ["lā"]],
    "拿撒勒": [["ná"], ["sā"], ["lè"]],
    "供给": [["gōng"], ["jǐ"]],
    "供应": [["gōng"], ["yìng"]],
    "供物": [["gòng"], ["wù"]],
    "供奉": [["gòng"], ["fèng"]],
    "素祭": [["sù"], ["jì"]],
    "得着": [["dé"], ["zháo"]],
    "得救": [["dé"], ["jiù"]],
    "得胜": [["dé"], ["shèng"]],
    "得以": [["dé"], ["yǐ"]],
    "得到": [["dé"], ["dào"]],
    "获得": [["huò"], ["dé"]],
    "配得": [["pèi"], ["dé"]],
    "省得": [["shěng"], ["de"]],
    "免得": [["miǎn"], ["de"]],
    "省察": [["xǐng"], ["chá"]],
    "自省": [["zì"], ["xǐng"]],
    "舍己": [["shě"], ["jǐ"]],
    "舍命": [["shě"], ["mìng"]],
    "舍弃": [["shě"], ["qì"]],
    "施舍": [["shī"], ["shě"]],
    "客舍": [["kè"], ["shè"]],
    "喜乐": [["xǐ"], ["lè"]],
    "快乐": [["kuài"], ["lè"]],
    "安乐": [["ān"], ["lè"]],
    "作乐": [["zuò"], ["yuè"]],
    "奏乐": [["zòu"], ["yuè"]],
    "音乐": [["yīn"], ["yuè"]],
    "乐器": [["yuè"], ["qì"]],
    "数算": [["shǔ"], ["suàn"]],
    "数点": [["shǔ"], ["diǎn"]],
    "不可胜数": [["bù"], ["kě"], ["shèng"], ["shǔ"]],
    "人数": [["rén"], ["shù"]],
    "数目": [["shù"], ["mù"]],
    "无数": [["wú"], ["shù"]],
    "患难": [["huàn"], ["nàn"]],
    "灾难": [["zāi"], ["nàn"]],
    "苦难": [["kǔ"], ["nàn"]],
    "受难": [["shòu"], ["nàn"]],
    "艰难": [["jiān"], ["nán"]],
    "难处": [["nán"], ["chù"]],
    "难道": [["nán"], ["dào"]],
    "降临": [["jiàng"], ["lín"]],
    "降生": [["jiàng"], ["shēng"]],
    "降下": [["jiàng"], ["xià"]],
    "降雨": [["jiàng"], ["yǔ"]],
    "降服": [["xiáng"], ["fú"]],
    "投降": [["tóu"], ["xiáng"]],
    "因为": [["yīn"], ["wèi"]],
    "为何": [["wèi"], ["hé"]],
    "为什么": [["wèi"], ["shén"], ["me"]],
    "为了": [["wèi"], ["le"]],
    "为此": [["wèi"], ["cǐ"]],
    "为要": [["wèi"], ["yào"]],
    "成为": [["chéng"], ["wéi"]],
    "作为": [["zuò"], ["wéi"]],
    "以为": [["yǐ"], ["wéi"]],
    "行为": [["xíng"], ["wéi"]],
    "自以为": [["zì"], ["yǐ"], ["wéi"]],
    "为王": [["wéi"], ["wáng"]],
    "为首": [["wéi"], ["shǒu"]],
    "为父": [["wéi"], ["fù"]],
    "为一": [["wéi"], ["yī"]],
    "背起": [["bēi"], ["qǐ"]],
    "背负": [["bēi"], ["fù"]],
    "背后": [["bèi"], ["hòu"]],
    "背叛": [["bèi"], ["pàn"]],
    "违背": [["wéi"], ["bèi"]],
    "背道": [["bèi"], ["dào"]],
    "朝见": [["cháo"], ["jiàn"]],
    "朝拜": [["cháo"], ["bài"]],
    "朝着": [["cháo"], ["zhe"]],
    "朝代": [["cháo"], ["dài"]],
    "朝夕": [["zhāo"], ["xī"]],
    "今朝": [["jīn"], ["zhāo"]],
    "书卷": [["shū"], ["juàn"]],
    "经卷": [["jīng"], ["juàn"]],
    "卷起": [["juǎn"], ["qǐ"]],
    "看守": [["kān"], ["shǒu"]],
    "看门": [["kān"], ["mén"]],
    "看护": [["kān"], ["hù"]],
    "看见": [["kàn"], ["jiàn"]],
    "观看": [["guān"], ["kàn"]],
    "看顾": [["kàn"], ["gù"]],
    "纪念": [["jì"], ["niàn"]],
    "记号": [["jì"], ["hào"]],
    "号角": [["hào"], ["jiǎo"]],
    "吹号": [["chuī"], ["hào"]],
    "哀号": [["āi"], ["háo"]],
    "号哭": [["háo"], ["kū"]],
    "呼号": [["hū"], ["háo"]],
    "住处": [["zhù"], ["chù"]],
    "深处": [["shēn"], ["chù"]],
    "高处": [["gāo"], ["chù"]],
    "暗处": [["àn"], ["chù"]],
    "好处": [["hǎo"], ["chù"]],
    "用处": [["yòng"], ["chù"]],
    "处处": [["chù"], ["chù"]],
    "相处": [["xiāng"], ["chǔ"]],
    "处死": [["chǔ"], ["sǐ"]],
    "处理": [["chǔ"], ["lǐ"]],
    "睡着": [["shuì"], ["zháo"]],
    "着火": [["zháo"], ["huǒ"]],
    "着急": [["zháo"], ["jí"]],
    "穿着": [["chuān"], ["zhuó"]],
    "衣着": [["yī"], ["zhuó"]],
    "丰盛": [["fēng"], ["shèng"]],
    "兴盛": [["xīng"], ["shèng"]],
    "茂盛": [["mào"], ["shèng"]],
    "盛满": [["chéng"], ["mǎn"]],
    "盛水": [["chéng"], ["shuǐ"]],
    "藏在": [["cáng"], ["zài"]],
    "隐藏": [["yǐn"], ["cáng"]],
    "躲藏": [["duǒ"], ["cáng"]],
    "宝藏": [["bǎo"], ["zàng"]],
    "分别": [["fēn"], ["bié"]],
    "分开": [["fēn"], ["kāi"]],
    "福分": [["fú"], ["fèn"]],
    "名分": [["míng"], ["fèn"]],
    "本分": [["běn"], ["fèn"]],
    "罪恶": [["zuì"], ["è"]],
    "恶人": [["è"], ["rén"]],
    "邪恶": [["xié"], ["è"]],
    "善恶": [["shàn"], ["è"]],
    "行恶": [["xíng"], ["è"]],
    "厌恶": [["yàn"], ["wù"]],
    "憎恶": [["zēng"], ["wù"]],
    "恨恶": [["hèn"], ["wù"]],
    "应许": [["yīng"], ["xǔ"]],
    "应当": [["yīng"], ["dāng"]],
    "应该": [["yīng"], ["gāi"]],
    "应验": [["yìng"], ["yàn"]],
    "答应": [["dā"], ["ying"]],
    "回应": [["huí"], ["yìng"]],
    "报应": [["bào"], ["yìng"]],
    "分别出来": [["fēn"], ["bié"], ["chū"], ["lái"]],
    "蒙恩": [["méng"], ["ēn"]],
    "蒙福": [["méng"], ["fú"]],
    "蒙召": [["méng"], ["zhào"]],
    "蒙蔽": [["méng"], ["bì"]],
    "率领": [["shuài"], ["lǐng"]],
    "禁食": [["jìn"], ["shí"]],
    "禁止": [["jìn"], ["zhǐ"]],
    "禁戒": [["jìn"], ["jiè"]],
    "不禁": [["bù"], ["jīn"]],
    "情不自禁": [["qíng"], ["bù"], ["zì"], ["jīn"]],
    "少年": [["shào"], ["nián"]],
    "少妇": [["shào"], ["fù"]],
    "多少": [["duō"], ["shǎo"]],
    "丧失": [["sàng"], ["shī"]],
    "丧命": [["sàng"], ["mìng"]],
    "丧事": [["sāng"], ["shì"]],
    "守丧": [["shǒu"], ["sāng"]],
    "哀丧": [["āi"], ["sāng"]],
    "石磨": [["shí"], ["mò"]],
    "推磨": [["tuī"], ["mò"]],
    "折磨": [["zhé"], ["mó"]],
    "磨炼": [["mó"], ["liàn"]],
    "淹没": [["yān"], ["mò"]],
    "沉没": [["chén"], ["mò"]],
    "没有": [["méi"], ["yǒu"]],
    "还没": [["hái"], ["méi"]],
    "弹琴": [["tán"], ["qín"]],
    "鲜血": [["xiān"], ["xuè"]],
    "流血": [["liú"], ["xuè"]],
    "血气": [["xuè"], ["qì"]],
    "宝血": [["bǎo"], ["xuè"]],
    "形像": [["xíng"], ["xiàng"]],
    "形象": [["xíng"], ["xiàng"]],
    "相貌": [["xiàng"], ["mào"]],
    "彼此相爱": [["bǐ"], ["cǐ"], ["xiāng"], ["ài"]],
    "相信": [["xiāng"], ["xìn"]],
    "创造": [["chuàng"], ["zào"]],
    "创世": [["chuàng"], ["shì"]],
    "创伤": [["chuāng"], ["shāng"]],
    "干渴": [["gān"], ["kě"]],
    "干旱": [["gān"], ["hàn"]],
    "干地": [["gān"], ["dì"]],
    "干净": [["gān"], ["jìng"]],
    "刚强": [["gāng"], ["qiáng"]],
    "强壮": [["qiáng"], ["zhuàng"]],
    "强暴": [["qiáng"], ["bào"]],
    "勉强": [["miǎn"], ["qiǎng"]],
    "一切": [["yī"], ["qiè"]],
    "迫切": [["pò"], ["qiè"]],
    "切切": [["qiè"], ["qiè"]],
    "切慕": [["qiè"], ["mù"]],
    "切开": [["qiē"], ["kāi"]],
    "国度": [["guó"], ["dù"]],
    "度量": [["dù"], ["liàng"]],
    "力量": [["lì"], ["liàng"]],
    "衡量": [["héng"], ["liáng"]],
    "担负": [["dān"], ["fù"]],
    "承担": [["chéng"], ["dān"]],
    "担当": [["dān"], ["dāng"]],
    "天地": [["tiān"], ["dì"]],
    "地上": [["dì"], ["shàng"]],
    "大地": [["dà"], ["dì"]],
    "全地": [["quán"], ["dì"]],
    "地狱": [["dì"], ["yù"]],
    "地方": [["dì"], ["fāng"]],
    "圣地": [["shèng"], ["dì"]],
    "只管": [["zhǐ"], ["guǎn"]],
    "只要": [["zhǐ"], ["yào"]],
    "只有": [["zhǐ"], ["yǒu"]],
    "只是": [["zhǐ"], ["shì"]],
    "一只": [["yī"], ["zhī"]],
    "将领": [["jiàng"], ["lǐng"]],
    "大将": [["dà"], ["jiàng"]],
    "更加": [["gèng"], ["jiā"]],
    "更好": [["gèng"], ["hǎo"]],
    "更美": [["gèng"], ["měi"]],
    "更改": [["gēng"], ["gǎi"]],
    "更换": [["gēng"], ["huàn"]],
    "半夜": [["bàn"], ["yè"]],
    "三更": [["sān"], ["gēng"]],
    "打更": [["dǎ"], ["gēng"]],
    "君王": [["jūn"], ["wáng"]],
    "王国": [["wáng"], ["guó"]],
    "王位": [["wáng"], ["wèi"]],
    "大卫": [["dà"], ["wèi"]],
    "摩西": [["mó"], ["xī"]],
    "亚伯拉罕": [["yà"], ["bó"], ["lā"], ["hǎn"]],
    "以撒": [["yǐ"], ["sā"]],
    "雅各": [["yǎ"], ["gè"]],
    "约瑟": [["yōu" if False else "yuē"], ["sè"]],
    "约书亚": [["yuē"], ["shū"], ["yà"]],
    "约旦": [["yuē"], ["dàn"]],
    "约翰": [["yuē"], ["hàn"]],
    "保罗": [["bǎo"], ["luó"]],
    "彼得": [["bǐ"], ["dé"]],
    "耶路撒冷": [["yē"], ["lù"], ["sā"], ["lěng"]],
    "伯利恒": [["bó"], ["lì"], ["héng"]],
    "以色列": [["yǐ"], ["sè"], ["liè"]],
    "犹大": [["yóu"], ["dà"]],
    "加利利": [["jiā"], ["lì"], ["lì"]],
    "迦百农": [["jiā"], ["bǎi"], ["nóng"]],
    "以赛亚": [["yǐ"], ["sài"], ["yà"]],
    "但以理": [["dàn"], ["yǐ"], ["lǐ"]],
    "所罗门": [["suǒ"], ["luó"], ["mén"]],
    "巴比伦": [["bā"], ["bǐ"], ["lún"]],
    "埃及": [["āi"], ["jí"]],
    "扫罗": [["sǎo"], ["luó"]],
    "约拿": [["yuē"], ["ná"]],
    "路得": [["lù"], ["dé"]],
    "提摩太": [["tí"], ["mó"], ["tài"]],
    "哥林多": [["gē"], ["lín"], ["duō"]],
    "以弗所": [["yǐ"], ["fú"], ["suǒ"]],
    "罗马": [["luó"], ["mǎ"]],
    "希伯来": [["xī"], ["bó"], ["lái"]],
    "天国": [["tiān"], ["guó"]],
    "福音": [["fú"], ["yīn"]],
    "恩典": [["ēn"], ["diǎn"]],
    "怜悯": [["lián"], ["mǐn"]],
    "慈爱": [["cí"], ["ài"]],
    "公义": [["gōng"], ["yì"]],
    "真理": [["zhēn"], ["lǐ"]],
    "永生": [["yǒng"], ["shēng"]],
    "复活": [["fù"], ["huó"]],
    "拯救": [["zhěng"], ["jiù"]],
    "救恩": [["jiù"], ["ēn"]],
    "祈祷": [["qí"], ["dǎo"]],
    "祷告": [["dǎo"], ["gào"]],
    "赞美": [["zàn"], ["měi"]],
    "敬拜": [["jìng"], ["bài"]],
    "悔改": [["huǐ"], ["gǎi"]],
    "信心": [["xìn"], ["xīn"]],
    "盼望": [["pàn"], ["wàng"]],
    "平安": [["píng"], ["ān"]],
    "喜讯": [["xǐ"], ["xùn"]],
    "奥秘": [["ào"], ["mì"]],
    "见证": [["jiàn"], ["zhèng"]],
    "门徒": [["mén"], ["tú"]],
    "先知": [["xiān"], ["zhī"]],
    "祭司": [["jì"], ["sī"]],
    "圣殿": [["shèng"], ["diàn"]],
    "会堂": [["huì"], ["táng"]],
    "十字架": [["shí"], ["zì"], ["jià"]],
    "难为": [["nán"], ["wéi"]],
    "叔伯": [["shū"], ["bó"]],
    "富余": [["fù"], ["yú"]],
    "部分": [["bù"], ["fèn"]],
    "吩咐": [["fēn"], ["fù"]],
    "糊涂": [["hú"], ["tú"]],
    "轻省": [["qīng"], ["shěng"]],
    "连累": [["lián"], ["lèi"]],
    "奸细": [["jiān"], ["xì"]],
    "晌午": [["shǎng"], ["wǔ"]],
    "上午": [["shàng"], ["wǔ"]],
    "下午": [["xià"], ["wǔ"]],
    "正午": [["zhèng"], ["wǔ"]],
    "中午": [["zhōng"], ["wǔ"]],
    "胳膊": [["gē"], ["bo"]],
    "胳臂": [["gē"], ["bei"]],
    "漂流": [["piāo"], ["liú"]],
    "飘飖": [["piāo"], ["yáo"]],
    "飖": [["yáo"]],
}

# Unambiguous single-character defaults in Biblical Chinese prose
SINGLE_CHAR_OVERRIDES: Dict[str, str] = {
    "的": "de",
    "了": "le",
    "吗": "ma",
    "呢": "ne",
    "吧": "ba",
    "啊": "a",
    "们": "men",
    "王": "wáng",
    "约": "yuē",
    "神": "shén",
    "主": "zhǔ",
    "爱": "ài",
    "光": "guāng",
    "道": "dào",
    "灵": "líng",
    "信": "xìn",
    "望": "wàng",
    "罪": "zuì",
    "义": "yì",
    "福": "fú",
    "与": "yǔ",
    "和": "hé",
    "都": "dōu",
    "就": "jiù",
    "必": "bì",
    "从": "cóng",
    "向": "xiàng",
    "往": "wǎng",
    "过": "guò",
    "那": "nà",
    "这": "zhè",
    "谁": "shéi",
    "说": "shuō",
    "听": "tīng",
    "见": "jiàn",
    "知": "zhī",
    "死": "sǐ",
    "活": "huó",
    "生": "shēng",
    "天": "tiān",
    "山": "shān",
    "水": "shuǐ",
    "火": "huǒ",
    "海": "hǎi",
    "心": "xīn",
    "手": "shǒu",
    "眼": "yǎn",
    "口": "kǒu",
    "声": "shēng",
    "名": "míng",
    "门": "mén",
    "路": "lù",
    "羊": "yáng",
    "饼": "bǐng",
    "酒": "jiǔ",
    "油": "yóu",
    "血": "xuè",
    "肉": "ròu",
    "骨": "gǔ",
    "身": "shēn",
    "人": "rén",
    "民": "mín",
    "城": "chéng",
    "国": "guó",
    "家": "jiā",
    "父": "fù",
    "母": "mǔ",
    "子": "zǐ",
    "女": "nǚ",
    "兄": "xiōng",
    "弟": "dì",
    "妻": "qī",
    "夫": "fū",
    "友": "yǒu",
    "仆": "pú",
    "他": "tā",
    "她": "tā",
    "它": "tā",
    "我": "wǒ",
    "你": "nǐ",
    "您": "nín",
    "其": "qí",
    "若": "ruò",
    "因": "yīn",
    "故": "gù",
    "然": "rán",
    "则": "zé",
    "乃": "nǎi",
    "既": "jì",
    "岂": "qǐ",
    "勿": "wù",
    "莫": "mò",
    "非": "fēi",
    "无": "wú",
    "有": "yǒu",
    "在": "zài",
    "到": "dào",
    "去": "qù",
    "来": "lái",
    "出": "chū",
    "入": "rù",
    "进": "jìn",
    "回": "huí",
    "起": "qǐ",
    "立": "lì",
    "坐": "zuò",
    "走": "zǒu",
    "跑": "pǎo",
    "飞": "fēi",
    "拜": "bài",
    "求": "qiú",
    "问": "wèn",
    "答": "dá",
    "叫": "jiào",
    "唤": "huàn",
    "呼": "hū",
    "喊": "hǎn",
    "哭": "kū",
    "笑": "xiào",
    "怕": "pà",
    "惧": "jù",
    "喜": "xǐ",
    "怒": "nù",
    "恨": "hèn",
    "怜": "lián",
    "救": "jiù",
    "医": "yī",
    "治": "zhì",
    "洗": "xǐ",
    "洁": "jié",
    "圣": "shèng",
    "善": "shàn",
    "美": "měi",
    "新": "xīn",
    "旧": "jiù",
    "大": "dà",
    "小": "xiǎo",
    "多": "duō",
    "高": "gāo",
    "深": "shēn",
    "远": "yuǎn",
    "近": "jìn",
    "早": "zǎo",
    "晚": "wǎn",
    "夜": "yè",
    "日": "rì",
    "月": "yuè",
    "星": "xīng",
    "年": "nián",
    "岁": "suì",
    "时": "shí",
    "刻": "kè",
    "万": "wàn",
    "千": "qiān",
    "百": "bǎi",
    "十": "shí",
    "九": "jiǔ",
    "八": "bā",
    "七": "qī",
    "六": "liù",
    "五": "wǔ",
    "四": "sì",
    "三": "sān",
    "两": "liǎng",
    "二": "èr",
    "一": "yī",
}


def apply_context_polyphone_rules(chars: List[str], syls: List[str]) -> List[str]:
    """Refine tricky standalone single-character polyphones inside Biblical Chinese clauses."""
    n = len(chars)
    out = list(syls)
    for i, ch in enumerate(chars):
        prev = chars[i - 1] if i > 0 else ""
        nxt = chars[i + 1] if i + 1 < n else ""

        if ch in SINGLE_CHAR_OVERRIDES and out[i] != SINGLE_CHAR_OVERRIDES[ch]:
            # Only override standalone defaults when not part of known special cases
            if ch not in ("着", "得", "地", "长", "行", "还", "为", "乐", "传", "重", "数", "恶", "舍", "朝", "难", "分", "只", "血", "看", "少", "将", "中", "正", "应", "处", "种", "好", "背", "盛", "空", "落", "度", "藏", "称", "切", "便", "干", "兴", "没", "更", "挑", "卷", "丧", "禁", "率", "相", "扫"):
                out[i] = SINGLE_CHAR_OVERRIDES[ch]

        if ch == "地":
            # 地 as adverbial particle '-ly' after AA/AABB or before speech/action verbs
            if prev == "的":
                out[i] = "de"
            elif i >= 2 and chars[i - 1] == chars[i - 2] and prev not in "天大圣全高":
                out[i] = "de"
            elif i >= 3 and chars[i - 2] == "实" and chars[i - 1] == "在":
                out[i] = "de"
            elif prev in "白悄默渐切苦严" and nxt in "说告诉行听看走跑站祷赞求爱信给赐舍":
                out[i] = "de"
            elif prev in "天大全身圣干旱平耕空各美那这本原" or nxt in "上里下方面位步球狱主震界图":
                out[i] = "dì"
            elif nxt in "告诉祷赞":
                out[i] = "de"
        elif ch == "为":
            if prev in "因" or nxt in "要此何谁你们他她它人":
                out[i] = "wèi"
            elif prev in "成作以称名视" or nxt in "王首父一":
                out[i] = "wéi"
        elif ch == "行":
            if nxt in "传" and prev == "徒":
                out[i] = "xíng"
            elif prev in "列一排":
                out[i] = "háng"
            else:
                out[i] = "xíng"
        elif ch == "传":
            if i >= 3 and "".join(chars[i - 3 : i + 1]) == "使徒行传":
                out[i] = "zhuàn"
            else:
                out[i] = "chuán"
        elif ch == "长":
            if prev in "年" or nxt in "久存远寿宽短":
                out[i] = "cháng"
            elif nxt in "老子兄大成进" or prev in "成":
                out[i] = "zhǎng"
        elif ch == "还":
            if prev in "归偿交报" or nxt in "愿给":
                out[i] = "huán"
            elif nxt in "有在是要没能会":
                out[i] = "hái"
        elif ch == "得":
            if nxt in "着救胜以到":
                out[i] = "dé"
            elif prev in "获配":
                out[i] = "dé"
            elif prev in "省免":
                out[i] = "de"
        elif ch == "着":
            if prev in "睡":
                out[i] = "zháo"
            elif prev in "穿衣":
                out[i] = "zhuó"
            elif prev in "得":
                out[i] = "zháo"
            else:
                out[i] = "zhe"
        elif ch == "只":
            if prev in "一两三四五六七八九十百千万":
                out[i] = "zhī"
            elif nxt in "有是要管能怕求见":
                out[i] = "zhǐ"
        elif ch == "恶":
            if prev in "厌憎恨":
                out[i] = "wù"
            else:
                out[i] = "è"
        elif ch == "将":
            if nxt in "领军":
                out[i] = "jiàng"
            elif out[i] != "jiāng":
                out[i] = "jiāng"
        elif ch == "中":
            if prev in "击射":
                out[i] = "zhòng"
            else:
                out[i] = "zhōng"
        elif ch == "王":
            out[i] = "wáng"
        elif ch == "约":
            out[i] = "yuē"
        elif ch == "的":
            out[i] = "de"
        elif ch == "了":
            if nxt in "然结":
                out[i] = "liǎo"
            else:
                out[i] = "le"

    return out


def main() -> None:
    t0 = time.perf_counter()
    ensure_python_nlp_deps()
    cedict_path = ensure_cedict()

    import jieba
    from pypinyin import Style, load_phrases_dict, pinyin

    jieba.setLogLevel(20)

    print("Loading CC-CEDICT + Biblical Chinese phrase dictionary...")
    cedict_phrases = load_cedict_phrases(cedict_path)
    load_phrases_dict(cedict_phrases)
    load_phrases_dict(BIBLICAL_PHRASE_DICT)

    for word in cedict_phrases:
        jieba.add_word(word, freq=500)
    for word in BIBLICAL_PHRASE_DICT:
        jieba.add_word(word, freq=100000)

    digit_re = re.compile(r"[0-9]")

    def convert_verse_hanzi(text: str) -> str:
        # Process contiguous Hanzi runs with jieba segmentation + pypinyin + Biblical overrides
        chars_all: List[str] = []
        syls_all: List[str] = []
        for seg in HANZI_RUN_RE.findall(text):
            words = list(jieba.cut(seg, HMM=True))
            for w in words:
                w_syls_nested = pinyin(w, style=Style.TONE, heteronym=False, errors="ignore")
                w_syls = [item[0] for item in w_syls_nested if item and item[0]]
                if len(w_syls) != len(w):
                    # Fallback char-by-char so alignment never drifts
                    w_syls = [
                        pinyin(ch, style=Style.TONE, heteronym=False, errors="ignore")[0][0]
                        for ch in w
                    ]
                chars_all.extend(list(w))
                syls_all.extend(w_syls)

        syls_refined = apply_context_polyphone_rules(chars_all, syls_all)
        return " ".join(syls_refined)

    for code in ("CUV", "CNV"):
        rows = load_bible(code)
        pinyin_map: Dict[str, str] = {}
        total_hanzi = 0
        for book, chapter, verse, text in rows:
            hanzi_count = len(HANZI_RE.findall(text))
            if hanzi_count == 0:
                continue
            py_str = convert_verse_hanzi(text)
            tokens = py_str.split(" ") if py_str else []
            if len(tokens) != hanzi_count:
                raise RuntimeError(
                    f"{code} {book}:{chapter}:{verse} hanzi/pinyin length mismatch: "
                    f"{hanzi_count} vs {len(tokens)} ({text})"
                )
            if digit_re.search(py_str):
                raise RuntimeError(
                    f"{code} {book}:{chapter}:{verse} contains numeric tone in '{py_str}'"
                )
            total_hanzi += hanzi_count
            pinyin_map[str(pack_coord(int(book), int(chapter), int(verse)))] = py_str

        out_path = DATA_DIR / f"pinyin-{code}.json.gz"
        raw_sz = write_gz_json(out_path, {"v": 1, "code": code, "verses": pinyin_map})
        gz_sz = out_path.stat().st_size
        print(
            f"Built {out_path.name}: {len(pinyin_map)} verses, {total_hanzi:,} Hanzi "
            f"({raw_sz / 1024:.1f} KB raw -> {gz_sz / 1024:.1f} KB gz)"
        )

    elapsed = time.perf_counter() - t0
    print(f"Done in {elapsed:.2f}s.")


if __name__ == "__main__":
    main()
