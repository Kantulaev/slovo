#!/usr/bin/env python3
"""
Builds `public/data/strongs-atlas.json.gz` — a full-Bible Hebrew & Koine Greek
Biblical Root Atlas across all 66 books for the interactive Strong's Root Map.

Combines:
1. Canonical theological Hebrew & Greek root entries (with curated RU/EN insights).
2. Full-corpus mining across `WLCa.json.gz`, `SBLGNT.json.gz`, `BTI.json.gz`,
   `BSB.json.gz`, `strongs-index.json.gz`, and `ru-nlp-index.json.gz` (IBM1 alignment)
   to surface ~180–200 vital Biblical words with real occurrence counts, Russian
   stressed equivalents, transliterations, thematic groups, and exact `[b, c, v]` links.
"""

from __future__ import annotations

import re
import time
import unicodedata
from collections import Counter, defaultdict
from typing import Any, Dict, List, Tuple

from lib.bible_io import (
    ACUTE,
    BOOK_SHORT_EN,
    DATA_DIR,
    STRIP_HTML_RE,
    load_bible,
    load_gz_json,
    unpack_coord,
    write_gz_json,
)

OUT_PATH = DATA_DIR / "strongs-atlas.json.gz"
STRONGS_TAG_RE = re.compile(r"([^\s<>]+?)<S>(\d+)</S>")
CANTILLATION_RE = re.compile(r"[\u0591-\u05AF\u05BD\u05BF\u05C0\u05C3-\u05C7]")
PUNCT_STRIP_RE = re.compile(r"^[\s.,;:!?·—–\-()\[\]«»\"'׃]+|[\s.,;:!?·—–\-()\[\]«»\"'׃]+$")
EN_STOP = {
    "the", "and", "of", "to", "in", "a", "is", "that", "for", "with", "it", "as", "on", "be",
    "he", "his", "you", "they", "not", "all", "are", "by", "was", "from", "will", "who", "my",
    "but", "have", "your", "their", "or", "this", "which", "we", "him", "she", "them", "our",
    "so", "if", "when", "into", "out", "up", "there", "no", "an", "at", "one", "were", "been",
    "had", "has", "do", "did", "what", "who", "whom", "whose", "from", "unto", "upon", "shall",
    "said", "saying", "came", "then", "also", "even", "now", "more", "than", "over", "before",
}

# Stopwords / grammatical function particles to exclude from automatic content-root extraction
FUNCTION_STRONGS_SKIP = {
    # Hebrew articles / prepositions / particles / pronouns / common generic verbs
    "H853", "H3588", "H5921", "H413", "H4480", "H834", "H3808", "H3605", "H1961", "H559",
    "H935", "H6213", "H5414", "H3318", "H1980", "H3045", "H7200", "H8085", "H1696", "H3947",
    "H1931", "H595", "H859", "H2009", "H3541", "H3651", "H3863", "H1571", "H6440", "H8478",
    "H996", "H5973", "H854", "H310", "H5704", "H2088", "H428", "H4100", "H4310", "H259",
    "H8147", "H7969", "H1121", "H1323", "H1004", "H376", "H582", "H802", "H5971", "H3117",
    # Greek articles / conjunctions / pronouns / prepositions / common auxiliaries
    "G3588", "G2532", "G846", "G1722", "G1519", "G3756", "G3739", "G1161", "G1510", "G1063",
    "G3754", "G1537", "G1909", "G4314", "G4771", "G1473", "G3326", "G1223", "G2596", "G5228",
    "G5259", "G4012", "G3844", "G575", "G1437", "G1487", "G3767", "G2443", "G5100", "G5101",
    "G3778", "G1565", "G3956", "G4183", "G3004", "G1096", "G2064", "G2192", "G4160", "G1492",
    "G991", "G1325", "G2983", "G4198", "G1831", "G1525", "G5613", "G3361", "G3761", "G2228",
    "G235", "G3779", "G3568", "G5119", "G2400", "G2046", "G5346", "G1110",
}

# Curated rich Biblical anchor entries (56 high-frequency foundational Hebrew + Greek roots)
# Format: (strongs, lang, original, translit, ruStressed, enGloss, theme, coord, insightRu, insightEn)
CURATED_ROOTS: List[Tuple[str, str, str, str, str, str, str, Tuple[int, int, int], str, str]] = [
    ("G3056", "Greek", "Λόγος", "Lógos", "Сло́во", "Word / Reason", "truth", (43, 1, 1),
     "Греческое Λόγος означает не просто речь, а живой Смысл, Премудрость и Слово Божие.",
     "Greek Lógos means both spoken Word and living divine Reason revealed in Christ."),
    ("H7965", "Hebrew", "שָׁלוֹם", "Shālôm", "мир", "Peace / Wholeness", "grace", (19, 29, 11),
     "Еврейское שָׁלוֹם — полнота мира, здоровья, целостности и гармонии с Богом.",
     "Hebrew Shālôm signifies wholeness, harmony, and flourishing covenant peace."),
    ("G26", "Greek", "Ἀγάπη", "Agápē", "любо́вь", "Selfless Love", "grace", (46, 13, 4),
     "Ἀγάπη — высшая жертвенная, верная завету любовь, источник жизни христианина.",
     "Agápē is selfless, covenant-keeping divine love chosen by the will."),
    ("G5457", "Greek", "Φῶς", "Phōs", "свет", "Light", "truth", (43, 8, 12),
     "Φῶς (отсюда «фото») символизирует озарение истины, святость и присутствие Бога.",
     "Phōs (source of 'photo') signifies illuminating divine truth and life."),
    ("H7307", "Hebrew", "רוּחַ", "Rûaḥ", "Дух", "Spirit / Breath / Wind", "spirit", (1, 1, 2),
     "Еврейское רוּחַ объединяет смыслы «ветер», «дыхание жизни» и «Дух Божий».",
     "Hebrew Rûaḥ unites wind, life-breath, and the Spirit of God in one word."),
    ("H2617", "Hebrew", "חֶסֶד", "Ḥesed", "ми́лость", "Steadfast Love / Mercy", "grace", (19, 136, 1),
     "חֶסֶד — верная заветная милость и неизменная любовь Бога к Своему народу.",
     "Ḥesed is steadfast covenant love, loyal kindness, and unfailing mercy."),
    ("G5485", "Greek", "Χάρις", "Cháris", "благода́ть", "Grace / Unmerited Favor", "grace", (49, 2, 8),
     "Χάρις — незаслуженный дар, радостная добрая милость Божия (корень слова «харизма»).",
     "Cháris is unmerited divine favor, joyful gift, and empowering grace."),
    ("G4102", "Greek", "Πίστις", "Pístis", "ве́ра", "Faith / Faithfulness", "truth", (58, 11, 1),
     "Πίστις включает в себя и сердечное доверие, и верность в делах.",
     "Pístis embraces both inward trust/belief and steadfast faithfulness."),
    ("G2222", "Greek", "Ζωή", "Zōḗ", "жизнь", "Spiritual Life", "spirit", (43, 14, 6),
     "Ζωή — полнота духовной вечной жизни (в отличие от биологического бытия bios).",
     "Zōḗ expresses vibrant eternal and spiritual life, beyond mere biology (bios)."),
    ("G225", "Greek", "Ἀλήθεια", "Alḗtheia", "и́стина", "Truth / Reality", "truth", (43, 8, 32),
     "Ἀλήθεια буквально значит «несокрытость» — открытая Божия реальность без лжи.",
     "Alḗtheia literally means 'un-hiddenness' — reality openly revealed."),
    ("H3820", "Hebrew", "לֵב", "Lēḇ", "се́рдце", "Heart / Mind / Will", "heart", (20, 4, 23),
     "В иврите לֵב — центр всей личности: ума, воли, совести и чувств вместе.",
     "Hebrew Lēḇ represents the unified center of thought, will, conscience, and emotion."),
    ("G4678", "Greek", "Σοφία", "Sophía", "му́дрость", "Wisdom", "truth", (59, 1, 5),
     "Σοφία — духовная и практическая мудрость, умение жить в страхе Божием.",
     "Sophía is skill in living righteously and discerning God's ways."),
    ("H216", "Hebrew", "אוֹר", "ʾÔr", "свет", "Light", "truth", (19, 119, 105),
     "Еврейское אוֹר — первый сотворённый дар в Бытии 1:3 и образ Божьего водительства.",
     "Hebrew ʾÔr is the very first created reality in Genesis 1:3 and image of guidance."),
    ("G1515", "Greek", "Εἰρήνη", "Eirḗnē", "мир", "Peace", "grace", (43, 14, 27),
     "Εἰρήνη — новозаветный греческий эквивалент еврейского слова «шалом».",
     "Eirḗnē is the New Testament Greek twin of Hebrew Shālôm."),
    ("H3068", "Hebrew", "יְהוָה", "YHWH (Я́хве)", "Госпо́дь", "LORD (Covenant Name)", "god", (2, 3, 14),
     "Священное заветное имя Сущего Бога Израиля («Я есмь Сущий»).",
     "The sacred covenant name of God revealed to Moses ('I AM WHO I AM')."),
    ("H430", "Hebrew", "אֱלֹהִים", "ʾĔlōhîm", "Бог", "God / Creator", "god", (1, 1, 1),
     "Первое имя Бога в Писании (Быт. 1:1), подчёркивающее полноту величия и творения.",
     "First name of God in Scripture (Gen 1:1), majestic plural expressing fullness of power."),
    ("G2316", "Greek", "Θεός", "Theós", "Бог", "God", "god", (43, 3, 16),
     "Новозаветное имя Единого Бога Отца, Творца неба и земли (корень слова «теология»).",
     "New Testament Greek word for God (root of 'theology')."),
    ("G2962", "Greek", "Κύριος", "Kýrios", "Госпо́дь", "Lord / Master", "god", (45, 10, 9),
     "Титул верховного Владыки и перевод имени Господа в Септуагинте и Новом Завете.",
     "Supreme title of authority and New Testament confession 'Jesus is Lord'."),
    ("G2424", "Greek", "Ἰησοῦς", "Iēsoûs", "Иису́с", "Jesus (Savior)", "god", (40, 1, 21),
     "Греческая форма еврейского имени Иешуа (Иисус) — «Яхве спасает».",
     "Greek form of Hebrew Yeshua ('YHWH saves'), naming the Savior."),
    ("G5547", "Greek", "Χριστός", "Christós", "Христо́с", "Christ / Anointed One", "god", (40, 16, 16),
     "Перевод еврейского слова Машиах (Мессия) — Помазанник Божий, Царь и Спаситель.",
     "Translation of Hebrew Mashiach (Messiah), meaning the Anointed King and Savior."),
    ("G4151", "Greek", "Πνεῦμα", "Pneûma", "Дух", "Spirit / Breath", "spirit", (44, 2, 4),
     "Дух Святой (отсюда «пневма» — дыхание); оживляет сердце и рождает свыше.",
     "Greek equivalent of Hebrew Rûaḥ — wind, breath, and the Holy Spirit."),
    ("H1285", "Hebrew", "בְּרִית", "Bərîṯ", "заве́т", "Covenant", "covenant", (1, 9, 13),
     "Торжественный союз любви и верности между Богом и людьми.",
     "Solemn binding covenant of promise and loyalty initiated by God."),
    ("G1242", "Greek", "Διαθήκη", "Diathḗkē", "заве́т", "Covenant / Testament", "covenant", (42, 22, 20),
     "Воля и Завет Божий, дарующий прощение и наследство в Новом Завете.",
     "Divinely enacted covenant and testament sealed by Christ."),
    ("H8451", "Hebrew", "תּוֹרָה", "Tôrāh", "зако́н", "Law / Instruction", "covenant", (19, 1, 2),
     "Тора — не сухой кодекс, а отцовское наставление, указывающее путь жизни.",
     "Torah literally means 'teaching, direction, fatherly instruction'."),
    ("G3551", "Greek", "Νόμος", "Nómos", "зако́н", "Law", "covenant", (45, 3, 31),
     "Греческое слово для закона Божия и Пятикнижия Моисеева.",
     "Greek term for divine Law and the Mosaic Scriptures."),
    ("H6664", "Hebrew", "צֶדֶק", "Ṣeḏeq", "пра́вда", "Righteousness / Justice", "truth", (19, 23, 3),
     "Праведность и верность Божьему порядку в отношениях с Богом и ближним.",
     "Righteousness, fairness, and covenant integrity."),
    ("G1343", "Greek", "Δικαιοσύνη", "Dikaiosýnē", "пра́ведность", "Righteousness", "truth", (40, 5, 6),
     "Оправдание и праведность, даруемая через веру и проявляющаяся в любви.",
     "Righteousness and justification granted by faith and lived in love."),
    ("G4991", "Greek", "Σωτηρία", "Sōtēría", "спасе́ние", "Salvation / Rescue", "grace", (44, 4, 12),
     "Избавление, исцеление и вечное спасение во Христе (корень слова «сотериология»).",
     "Deliverance, healing, and eternal salvation (root of 'soteriology')."),
    ("H3444", "Hebrew", "יְשׁוּעָה", "Yəšûʿāh", "спасе́ние", "Salvation / Deliverance", "grace", (23, 12, 2),
     "Спасение и победа от Господа — однокоренное со святым именем Иисус (Иешуа).",
     "Deliverance and victory from the Lord, sharing the root of the name Jesus."),
    ("G1680", "Greek", "Ἐλπίς", "Elpís", "наде́жда", "Hope / Expectation", "grace", (45, 15, 13),
     "Радостная, твёрдая уверенность в Божьих обетованиях, а не просто «авось».",
     "Confident, joyful expectation anchored in God's faithfulness."),
    ("H571", "Hebrew", "אֱמֶת", "ʾĔmeṯ", "и́стина", "Truth / Faithfulness", "truth", (19, 25, 5),
     "От корня אָמַן («аминь»): надёжность, верность слову и незыблемая истина.",
     "Derived from the 'Amen' root — trustworthiness, stability, and truth."),
    ("H530", "Hebrew", "אֱמוּנָה", "ʾĔmûnāh", "ве́рность", "Faithfulness / Faith", "truth", (35, 2, 4),
     "Стойкость и верность (Авв. 2:4: «праведный верою/верностью своею жив будет»).",
     "Steadfastness and faithful trust (Hab 2:4: 'the righteous live by faith')."),
    ("G40", "Greek", "Ἅγιος", "Hágios", "свято́й", "Holy / Set Apart", "spirit", (60, 1, 16),
     "Отделённый для Бога, чистый и освящённый Его присутствием (основа «агиографии»).",
     "Set apart unto God, pure and consecrated (root of 'hagiography')."),
    ("H6918", "Hebrew", "קָדוֹשׁ", "Qāḏôš", "свято́й", "Holy", "spirit", (23, 6, 3),
     "Трисвятая песнь серафимов: «Свят, Свят, Свят Господь Саваоф!».",
     "The trisagion cry of Isaiah 6:3: 'Holy, holy, holy is the Lord of hosts'."),
    ("H3519", "Hebrew", "כָּבוֹד", "Kāḇôḏ", "сла́ва", "Glory / Weight", "god", (19, 19, 1),
     "Буквально «тяжесть, весомость» — зримое сияние величия Божия.",
     "Literally 'weightiness' — radiant splendor and majesty of God."),
    ("G1391", "Greek", "Δόξα", "Dóxa", "сла́ва", "Glory / Honor", "god", (42, 2, 14),
     "Сияние славы и хвалы Божией (отсюда русские слова «доксология» и «православие»).",
     "Radiant glory and praise (source of 'doxology' and 'orthodox')."),
    ("G5479", "Greek", "Χαρά", "Chará", "ра́дость", "Joy", "grace", (48, 5, 22),
     "Однокоренное с благода́тью (cháris): глубокая духовная радость плода Духа.",
     "Closely linked to grace (cháris): deep spiritual joy as fruit of the Spirit."),
    ("H8057", "Hebrew", "שִׂמְחָה", "Śimḥāh", "ра́дость", "Gladness / Joy", "grace", (16, 8, 10),
     "Ликование сердца от Божьей доброты («радость пред Господом — подкрепление ваше»).",
     "Exuberant gladness of heart ('the joy of the Lord is your strength')."),
    ("G3341", "Greek", "Μετάνοια", "Metánoia", "покая́ние", "Repentance / Renewal of Mind", "heart", (40, 4, 17),
     "Буквально «перемена ума» — поворот всей жизни и мыслей к Богу.",
     "Literally 'change of mind/heart' — turning one's whole direction toward God."),
    ("G859", "Greek", "Ἄφεσις", "Áphesis", "проще́ние", "Forgiveness / Release", "grace", (49, 1, 7),
     "Отпущение долга и освобождение от уз греха по богатой благодати Божией.",
     "Release from debt and freedom from sin through divine grace."),
    ("G932", "Greek", "Βασιλεία", "Basileía", "ца́рство", "Kingdom / Reign", "covenant", (40, 6, 33),
     "Царство Небесное — не только территория, а владычество любви и правды Божией.",
     "Kingdom / royal reign of God (source of 'basilica')."),
    ("H4428", "Hebrew", "מֶלֶךְ", "Meleḵ", "царь", "King", "covenant", (19, 24, 10),
     "Царь славы; один из древнейших библейских корней владычества и служения.",
     "King; one of the foundational royal terms throughout Psalms and Prophets."),
    ("G1577", "Greek", "Ἐκκλησία", "Ekklēsía", "це́рковь", "Church / Assembly", "covenant", (40, 16, 18),
     "Буквально «собрание призванных» — живая община верующих во Христе.",
     "Literally 'called-out assembly' — the living community of believers."),
    ("G2098", "Greek", "Εὐαγγέλιον", "Euangélion", "Ева́нгелие", "Good News / Gospel", "truth", (41, 1, 1),
     "«Благая весть» — радостное возвещение о спасении через Иисуса Христа.",
     "Literally 'good announcement / glad tidings' of salvation in Christ."),
    ("G740", "Greek", "Ἄρτος", "Ártos", "хлеб", "Bread", "life" if False else "heart", (43, 6, 35),
     "Хлеб насущный и Хлеб жизни — пропитание для тела и души.",
     "Daily bread and the Bread of Life sustaining both body and soul."),
    ("H3899", "Hebrew", "לֶחֶם", "Leḥem", "хлеб", "Bread / Food", "heart", (5, 8, 3),
     "«Не одним хлебом живёт человек»; от этого корня имя Бейт-Лехем (Вифлеем — «дом хлеба»).",
     "Bread; forms the name Bethlehem ('House of Bread')."),
    ("G5204", "Greek", "Ὕδωρ", "Hýdōr", "вода́", "Water", "spirit", (43, 4, 14),
     "Живая вода Духа Божия (отсюда научный корень «гидро-»).",
     "Living water of the Spirit (root of English 'hydro-')."),
    ("H4325", "Hebrew", "מַיִם", "Mayim", "вода́", "Waters", "spirit", (19, 23, 2),
     "Всегда стоит во множественном числе — «во́ды тихие», символ освежения и жизни.",
     "Always grammatically plural in Hebrew, symbolizing abundance and refreshment."),
    ("G4166", "Greek", "Ποιμήν", "Poimḗn", "па́стырь", "Shepherd", "covenant", (43, 10, 11),
     "Добрый Пастырь, полагающий душу Свою за овец.",
     "Good Shepherd who knows His sheep and lays down His life for them."),
    ("H7462", "Hebrew", "רָעָה", "Rāʿāh", "па́стырь", "To Shepherd / Tend", "covenant", (19, 23, 1),
     "«Господь — Пастырь мой»: заботливое водительство, охрана и питание стада.",
     "Tenderly guiding, feeding, and protecting the flock ('The Lord is my shepherd')."),
    ("G4716", "Greek", "Σταυρός", "Staurós", "крест", "Cross", "grace", (46, 1, 18),
     "Слово о кресте — знамение самоотверженной жертвы и победы любви.",
     "The Cross — centerpiece of sacrificial love and redemption."),
    ("G386", "Greek", "Ἀνάστασις", "Anástasis", "воскресе́ние", "Resurrection", "spirit", (43, 11, 25),
     "Буквально «восстание из мёртвых» — краеугольный камень евангельской надежды.",
     "Literally 'standing up again' — resurrection unto eternal life."),
    ("G4335", "Greek", "Προσευχή", "Proseuchḗ", "моли́тва", "Prayer", "heart", (50, 4, 6),
     "Сердечная беседа и прошение к Богу с благодарением.",
     "Heartfelt conversation and petition before God with thanksgiving."),
    ("H8605", "Hebrew", "תְּפִלָּה", "Təp̄illāh", "моли́тва", "Prayer", "heart", (19, 102, 1),
     "Еврейское слово молитвы в Псалтири (связано с внутренним суждением и обращением к Богу).",
     "Hebrew term for prayer prominent throughout the Psalms."),
    ("G2127", "Greek", "Εὐλογέω", "Eulogéō", "благословля́ть", "To Bless", "grace", (49, 1, 3),
     "Буквально «говорить доброе» (ευ + λόγος; отсюда «евлогия» и славянское «благо-словить»).",
     "Literally 'to speak well of' (eu + logos), mirrored directly by Russian благо-словлять."),
    ("H1288", "Hebrew", "בָּרַךְ", "Bāraḵ", "благословля́ть", "To Bless / Kneel", "grace", (4, 6, 24),
     "Даровать благословение и благоденствие (однокоренное с «преклонить колена»).",
     "To bestow blessing and favor (sharing root consonants with 'to kneel')."),
    ("H1697", "Hebrew", "דָּבָר", "Dāḇār", "сло́во", "Word / Matter / Deed", "truth", (19, 119, 11),
     "Слово и дело одновременно — сказанное Богом немедленно становится реальностью.",
     "Both spoken word and real event/deed in Hebrew thought."),
    ("H5315", "Hebrew", "נֶפֶשׁ", "Nep̄eš", "душа́", "Soul / Living Being", "heart", (19, 42, 1),
     "Живая душа и вся человеческая личность, жаждущая живого Бога.",
     "Living soul, breath-filled person thirsting for the living God."),
    ("G5590", "Greek", "Ψυχή", "Psychḗ", "душа́", "Soul / Life", "heart", (40, 11, 29),
     "Внутренний мир человека и его жизнь (корень слова «психология»).",
     "Inner self, soul, and breath of life (root of 'psychology')."),
    ("H8064", "Hebrew", "שָׁמַיִם", "Šāmayim", "не́бо", "Heavens / Sky", "god", (1, 1, 1),
     "Небеса, возвещающие славу Божию; в иврите всегда во множественном/двойственном числе.",
     "Heavens declaring God's glory; always plural/dual in Hebrew."),
    ("G3772", "Greek", "Οὐρανός", "Ouranós", "не́бо", "Heaven", "god", (40, 6, 9),
     "Небо и Царство Небесное («Отче наш, сущий на небесах»).",
     "Heaven and the Kingdom of Heaven ('Our Father in heaven')."),
    ("H776", "Hebrew", "אֶרֶץ", "ʾEreṣ", "земля́", "Earth / Land", "covenant", (1, 1, 1),
     "Вся земля и Земля Обетованная в Пятикнижии и Псалмах.",
     "The whole earth and the Promised Land across the Old Testament."),
    ("G1093", "Greek", "Γῆ", "Gē", "земля́", "Earth / Soil", "covenant", (40, 5, 5),
     "Земля и почва (корень слов «география» и «геология»).",
     "Earth, land, and soil (root of 'geography' and 'geology')."),
    ("H1870", "Hebrew", "דֶּרֶךְ", "Dereḵ", "путь", "Way / Path", "covenant", (19, 1, 6),
     "Дорога жизни и духовный путь праведника пред Богом.",
     "Road, journey, and moral way of life before God."),
    ("G3598", "Greek", "Ὁδός", "Hodós", "путь", "Way / Road", "covenant", (43, 14, 6),
     "Путь («Я есмь путь и истина и жизнь»); в Деяниях ранних христиан называли людьми «Пути».",
     "The Way ('I am the way'); early Christians were known as followers of 'the Way'."),
]

# Greek & Hebrew transliteration tables for automatically mined words
GREEK_TRANS = {
    'α': 'a', 'β': 'b', 'γ': 'g', 'δ': 'd', 'ε': 'e', 'ζ': 'z', 'η': 'ē', 'θ': 'th',
    'ι': 'i', 'κ': 'k', 'λ': 'l', 'μ': 'm', 'ν': 'n', 'ξ': 'x', 'ο': 'o', 'π': 'p',
    'ρ': 'r', 'σ': 's', 'ς': 's', 'τ': 't', 'υ': 'y', 'φ': 'ph', 'χ': 'ch', 'ψ': 'ps', 'ω': 'ō',
}

HEBREW_CONS = {
    'א': 'ʾ', 'ב': 'b', 'ג': 'g', 'ד': 'd', 'ה': 'h', 'ו': 'w', 'ז': 'z', 'ח': 'ḥ',
    'ט': 'ṭ', 'י': 'y', 'כ': 'k', 'ך': 'k', 'ל': 'l', 'מ': 'm', 'ם': 'm', 'נ': 'n',
    'ן': 'n', 'ס': 's', 'ע': 'ʿ', 'פ': 'p', 'ף': 'p', 'צ': 'ṣ', 'ץ': 'ṣ', 'ק': 'q',
    'ר': 'r', 'ש': 'š', 'ת': 't',
}
HEBREW_VOWELS = {
    '\u05B0': 'ə', '\u05B1': 'ĕ', '\u05B2': 'ă', '\u05B3': 'ŏ', '\u05B4': 'i',
    '\u05B5': 'ē', '\u05B6': 'e', '\u05B7': 'a', '\u05B8': 'ā', '\u05B9': 'ō',
    '\u05BA': 'ō', '\u05BB': 'u',
}


def translit_greek(word: str) -> str:
    nfd = unicodedata.normalize("NFD", word)
    out = []
    rough = False
    for ch in nfd:
        if ch == "\u0314":
            rough = True
            continue
        if unicodedata.category(ch).startswith("M"):
            continue
        low = ch.lower()
        rep = GREEK_TRANS.get(low, low)
        if rough and low in "αεηιορυω":
            rep = "h" + rep if low != "ρ" else "rh"
            rough = False
        if ch.isupper() and rep:
            rep = rep[0].upper() + rep[1:]
        out.append(rep)
    return "".join(out) or word


def translit_hebrew(word: str) -> str:
    clean = CANTILLATION_RE.sub("", word)
    out = []
    for i, ch in enumerate(clean):
        if ch in HEBREW_CONS:
            if ch == 'ש' and i + 1 < len(clean) and clean[i + 1] == '\u05C2':
                out.append('ś')
            else:
                out.append(HEBREW_CONS[ch])
        elif ch in HEBREW_VOWELS:
            out.append(HEBREW_VOWELS[ch])
    res = "".join(out)
    return res[:1].upper() + res[1:] if res else word


def infer_theme(ru_word: str, en_gloss: str) -> str:
    txt = f"{ru_word.lower()} {en_gloss.lower()}"
    if any(k in txt for k in ("бог", "господ", "отц", "сын", "неб", "слав", "иисус", "христ", "god", "lord", "heaven", "glory", "father", "angel")):
        return "god"
    if any(k in txt for k in ("люб", "мил", "благодат", "мир", "рад", "прос", "спас", "надеж", "love", "grace", "mercy", "peace", "joy", "save")):
        return "grace"
    if any(k in txt for k in ("дух", "свя", "жизн", "вод", "огн", "свет", "воскрес", "spirit", "holy", "life", "water", "fire")):
        return "spirit"
    if any(k in txt for k in ("серд", "душ", "молит", "хлеб", "дом", "око", "глаз", "рук", "плот", "кров", "heart", "soul", "pray", "bread", "house", "blood")):
        return "heart"
    if any(k in txt for k in ("слов", "истин", "вер", "мудр", "зна", "правд", "писан", "уч", "word", "truth", "faith", "wisdom", "know", "teach")):
        return "truth"
    return "covenant"


def spread_sample_verses(coords: List[int], preferred: Tuple[int, int, int] | None = None, limit: int = 5) -> List[List[int]]:
    seen_books = set()
    picked: List[List[int]] = []
    if preferred is not None:
        picked.append([preferred[0], preferred[1], preferred[2]])
        seen_books.add(preferred[0])

    for c_packed in coords:
        b, c, v = unpack_coord(int(c_packed))
        if b not in seen_books:
            picked.append([b, c, v])
            seen_books.add(b)
            if len(picked) >= limit:
                return picked

    for c_packed in coords:
        b, c, v = unpack_coord(int(c_packed))
        item = [b, c, v]
        if item not in picked:
            picked.append(item)
            if len(picked) >= limit:
                break
    return picked


def main() -> None:
    t0 = time.perf_counter()
    print("Building full-Bible Strong's Root Atlas across all 66 books...")

    strongs_index: Dict[str, List[int]] = load_gz_json(DATA_DIR / "strongs-index.json.gz")
    ru_nlp: Dict[str, Any] = load_gz_json(DATA_DIR / "ru-nlp-index.json.gz")
    wlca_rows = load_bible("WLCa")
    sblgnt_rows = load_bible("SBLGNT")
    bti_rows = load_bible("BTI")
    bsb_rows = load_bible("BSB")

    bti_map: Dict[Tuple[int, int, int], str] = {
        (int(b), int(c), int(v)): STRIP_HTML_RE.sub("", str(txt)).strip()
        for b, c, v, txt in bti_rows
    }
    bsb_map: Dict[Tuple[int, int, int], str] = {
        (int(b), int(c), int(v)): STRIP_HTML_RE.sub("", str(txt)).strip()
        for b, c, v, txt in bsb_rows
    }
    morph_map: Dict[str, List[str]] = ru_nlp.get("morph", {})
    ibm1_strongs: Dict[str, List[str]] = ru_nlp.get("strongs", {})

    # Reverse IBM1 map: Strongs code -> list of Russian lemmas aligned with this Strong's code
    strongs_to_ru_lemmas: Dict[str, List[str]] = defaultdict(list)
    for lemma, pair in ibm1_strongs.items():
        if isinstance(pair, list):
            for code in pair:
                if code:
                    strongs_to_ru_lemmas[code.upper()].append(lemma)

    # Collect surface Greek / Hebrew forms from SBLGNT & WLCa for every Strong's code
    code_forms: Dict[str, Counter[str]] = defaultdict(Counter)
    for rows, prefix in ((wlca_rows, "H"), (sblgnt_rows, "G")):
        for _b, _c, _v, raw_html in rows:
            for surface, num in STRONGS_TAG_RE.findall(str(raw_html)):
                code = f"{prefix}{num}"
                clean_surf = PUNCT_STRIP_RE.sub("", STRIP_HTML_RE.sub("", surface))
                if prefix == "H":
                    clean_surf = CANTILLATION_RE.sub("", clean_surf)
                if clean_surf:
                    code_forms[code][clean_surf] += 1

    # Also build quick lemma -> best stressed Russian form lookup from morph
    lemma_stressed: Dict[str, str] = {}
    for _wf, info in morph_map.items():
        if isinstance(info, list) and len(info) >= 4:
            lem, pos, _feats, stressed = info[0], info[1], info[2], info[3]
            if pos in ("N", "V", "A", "D") and lem not in lemma_stressed:
                lemma_stressed[lem] = stressed

    entries: List[Dict[str, Any]] = []
    seen_codes = set()

    # 1. Process all 65+ Curated Foundational Roots first
    for idx, (code, lang, orig, translit, ru_str, en_gloss, theme, sig_coord, ins_ru, ins_en) in enumerate(CURATED_ROOTS, 1):
        code_u = code.upper()
        seen_codes.add(code_u)
        coords = strongs_index.get(code_u, [])
        verses = spread_sample_verses(coords, preferred=sig_coord, limit=5)
        b, c, v = sig_coord
        ref_en = f"{BOOK_SHORT_EN.get(b, b)} {c}:{v}"
        entries.append({
            "id": f"atlas-{code_u}",
            "strongs": code_u,
            "language": lang,
            "original": orig,
            "translit": translit,
            "correctRu": ru_str,
            "enGloss": en_gloss,
            "theme": theme,
            "verseRef": ref_en,
            "book": b,
            "chapter": c,
            "verse": v,
            "totalUses": max(len(coords), 1),
            "verses": verses,
            "insightRu": ins_ru,
            "insightEn": ins_en,
            "curated": True,
        })

    # 2. Auto-mine remaining top ~135 vital Hebrew & Greek content roots from across the 66 books
    # Sort all Strong's codes by frequency in strongs_index, splitting cleanly between H and G
    greek_candidates = sorted(
        ((k, v) for k, v in strongs_index.items() if k.startswith("G") and k not in seen_codes and k not in FUNCTION_STRONGS_SKIP),
        key=lambda kv: len(kv[1]),
        reverse=True,
    )
    hebrew_candidates = sorted(
        ((k, v) for k, v in strongs_index.items() if k.startswith("H") and k not in seen_codes and k not in FUNCTION_STRONGS_SKIP),
        key=lambda kv: len(kv[1]),
        reverse=True,
    )

    def build_auto_entry(code_u: str, coords: List[int]) -> Dict[str, Any] | None:
        ru_cands = strongs_to_ru_lemmas.get(code_u, [])
        # Pick first Russian lemma that is a noun/verb/adj in morph
        best_ru_lemma = ""
        best_pos = "N"
        for cand in ru_cands:
            m_info = morph_map.get(cand)
            if m_info and len(m_info) >= 4 and m_info[1] in ("N", "V", "A"):
                best_ru_lemma = cand
                best_pos = m_info[1]
                break
        if not best_ru_lemma and ru_cands:
            best_ru_lemma = ru_cands[0]
        if not best_ru_lemma or len(best_ru_lemma) < 3:
            return None

        ru_stressed = lemma_stressed.get(best_ru_lemma, best_ru_lemma)
        lang = "Greek" if code_u.startswith("G") else "Hebrew"
        forms = code_forms.get(code_u)
        if not forms:
            return None
        orig = forms.most_common(1)[0][0]
        translit = translit_greek(orig) if lang == "Greek" else translit_hebrew(orig)

        # Estimate top English co-occurring content word across first 25 verses
        en_counter: Counter[str] = Counter()
        for cp in coords[:25]:
            b, c, v = unpack_coord(int(cp))
            en_txt = bsb_map.get((b, c, v), "")
            for tok in re.findall(r"[A-Za-z]{3,}", en_txt.lower()):
                if tok not in EN_STOP:
                    en_counter[tok] += 1
        en_gloss = en_counter.most_common(1)[0][0].capitalize() if en_counter else ("Biblical Greek Root" if lang == "Greek" else "Biblical Hebrew Root")

        # Choose a clean representative verse (prefer Psalms/Genesis/Isaiah for H, Gospels/Epistles for G)
        best_coord = unpack_coord(int(coords[0]))
        for cp in coords[:40]:
            b, c, v = unpack_coord(int(cp))
            ru_v = bti_map.get((b, c, v), "")
            if 35 <= len(ru_v) <= 135 and best_ru_lemma[:4] in ru_v.replace(ACUTE, "").lower():
                best_coord = (b, c, v)
                break

        b, c, v = best_coord
        verses = spread_sample_verses(coords, preferred=best_coord, limit=5)
        total_uses = len(coords)
        theme = infer_theme(best_ru_lemma, en_gloss)
        pos_ru = {"N": "существительное", "V": "глагол", "A": "прилагательное"}.get(best_pos, "ключевой корень")
        ref_en = f"{BOOK_SHORT_EN.get(b, b)} {c}:{v}"

        ins_ru = (
            f"Библейский {'греческий' if lang == 'Greek' else 'еврейский'} {pos_ru} ({code_u}), "
            f"встречается в {total_uses} стихах Писания; в русском тексте передаётся словом «{ru_stressed}»."
        )
        ins_en = (
            f"Core Biblical {'Koine Greek' if lang == 'Greek' else 'Hebrew'} root ({code_u}) "
            f"appearing across {total_uses} Scripture verses, rendered in Russian as «{ru_stressed}»."
        )

        return {
            "id": f"atlas-{code_u}",
            "strongs": code_u,
            "language": lang,
            "original": orig,
            "translit": translit,
            "correctRu": ru_stressed,
            "enGloss": en_gloss,
            "theme": theme,
            "verseRef": ref_en,
            "book": b,
            "chapter": c,
            "verse": v,
            "totalUses": total_uses,
            "verses": verses,
            "insightRu": ins_ru,
            "insightEn": ins_en,
            "curated": False,
        }

    added_g = 0
    for code_u, coords in greek_candidates:
        if added_g >= 70:
            break
        item = build_auto_entry(code_u, coords)
        if item:
            entries.append(item)
            seen_codes.add(code_u)
            added_g += 1

    added_h = 0
    for code_u, coords in hebrew_candidates:
        if added_h >= 70:
            break
        item = build_auto_entry(code_u, coords)
        if item:
            entries.append(item)
            seen_codes.add(code_u)
            added_h += 1

    # Sort: curated foundational roots first by corpus frequency, then mined roots by frequency
    entries.sort(key=lambda x: (0 if x["curated"] else 1, -x["totalUses"], x["strongs"]))

    payload = {
        "v": 1,
        "totalRoots": len(entries),
        "roots": entries,
    }
    raw_sz = write_gz_json(OUT_PATH, payload)
    gz_sz = OUT_PATH.stat().st_size
    elapsed = time.perf_counter() - t0
    print(
        f"Wrote {OUT_PATH.name} ({len(entries)} roots: "
        f"{sum(1 for e in entries if e['language'] == 'Hebrew')} Hebrew + "
        f"{sum(1 for e in entries if e['language'] == 'Greek')} Greek, "
        f"{raw_sz / 1024:.1f} KB raw -> {gz_sz / 1024:.1f} KB gz) in {elapsed:.2f}s"
    )


if __name__ == "__main__":
    main()
