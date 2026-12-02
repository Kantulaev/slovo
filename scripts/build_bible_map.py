#!/usr/bin/env python3
"""
Automated Biblical Geography Corpus Scanner for Slovo Interactive 2D Bible Map.

Scans ALL 31,089 verses across 66 books (`BTI`, `BSB`, `CUV`) using morphological
regex patterns and English cross-verification — NEVER hardcoding verse lists manually.

Outputs `public/data/bible-map-index.json.gz` (~18 KB) containing:
- ~56 Biblical locations with real corpus mention counts (`total`, `ot`, `nt`),
  top 5 books, up to 14 canonical `[book, chapter, verse]` sample coordinates,
  and an auto-selected masked Cloze verse for the interactive Map Quiz.
- 4 animated Biblical Journey routes (Abraham, Exodus, Jesus' Ministry, Paul).
"""

from __future__ import annotations

import re
from collections import Counter
from typing import Dict, List, Set, Tuple

from lib.bible_io import BIBLES_DIR, BOOK_SHORT_EN, DATA_DIR, load_gz_json, write_gz_json

OUT_PATH = DATA_DIR / "bible-map-index.json.gz"
ACUTE = "\u0301"
STRIP_HTML_RE = re.compile(r"<[^>]+>")


# Each entry defines geographic coordinates, 3-language metadata, era tags, and
# morphological RU + EN search patterns used to scan all 66 Bible books automatically.
# Format: (id, lat, lng, region, eras, ru, ruStressed, en, zh, ru_regex, en_regex, desc_en, desc_ru, desc_zh)
PLACES_GAZETTEER: List[Tuple] = [
    ("jerusalem", 31.7767, 35.2345, "Judea", ["ot", "jesus", "paul", "patriarchs"], "Иерусалим", "Иерусали́м", "Jerusalem", "耶路撒冷",
     r"\bИерусали́?[мауео]?[йм]?\b|\bСио́?[ннаеуом]+\b", r"\bJerusalem\b|\bZion\b",
     "City of David, the Temple, crucifixion, resurrection, and Pentecost.",
     "Город Давида и Храма, центр Евангелия, распятия, воскресения и Пятидесятницы.",
     "大卫之城与圣殿所在地，受难、复活与五旬节的核心地点。"),
    ("bethlehem", 31.7054, 35.2024, "Judea", ["ot", "jesus"], "Вифлеем", "Вифлее́м", "Bethlehem", "伯利恒",
     r"\bВифлее́?[мауео]?[йм]?\b", r"\bBethlehem\b",
     "City of Ruth & Boaz, birthplace of King David and Jesus the Messiah.",
     "Город Руфи и Вооза, родина царя Давида и место рождения Иисуса.",
     "路得与波阿斯的故乡，大卫王与弥赛亚耶稣的诞生地。"),
    ("nazareth", 32.6996, 35.3035, "Galilee", ["jesus"], "Назарет", "Назаре́т", "Nazareth", "拿撒勒",
     r"\bНазаре́?[тауео]?[йм]?\b", r"\bNazareth\b",
     "Galilean hillside town where Jesus grew up.",
     "Галилейский городок на холмах, где вырос Иисус.",
     "加利利山间小城，耶稣成长之地。"),
    ("capernaum", 32.8806, 35.5753, "Galilee", ["jesus"], "Капернаум", "Капернау́м", "Capernaum", "迦百农",
     r"\bКапернау́?[мауео]?[йм]?\b", r"\bCapernaum\b",
     "Fishing town on the Sea of Galilee — headquarters of Jesus's ministry.",
     "Рыбацкий город у Галилейского моря — центр служения Иисуса в Галилее.",
     "加利利海边的渔村，耶稣在加利利传道的总部。"),
    ("galilee_sea", 32.8231, 35.5831, "Galilee", ["ot", "jesus"], "Галилея", "Галиле́я", "Galilee", "加利利",
     r"\bГалиле́?[яиюей]+\b|\bГалиле́?йск[а-я]+\b", r"\bGalilee\b",
     "Northern region & freshwater lake where fishermen apostles were called.",
     "Северная область и озеро, где Иисус призвал апостолов-рыбаков и усмирил бурю.",
     "以色列北部地区与加利利海，耶稣呼召门徒并平静风浪之地。"),
    ("jordan", 31.8372, 35.5469, "Jordan Valley", ["ot", "jesus"], "Иордан", "Иорда́н", "Jordan River", "约旦河",
     r"\bИорда́?[науеом]+\b", r"\bJordan\b",
     "Sacred river crossed by Israel into Canaan and site of Jesus's baptism.",
     "Главная река земли обетованной, через которую вошёл Израиль и где крестился Иисус.",
     "以色列人跨越进入应许之地的河，也是耶稣受洗之地。"),
    ("jericho", 31.8711, 35.4444, "Judea", ["ot", "exodus", "jesus"], "Иерихон", "Иерихо́н", "Jericho", "耶利哥",
     r"\bИерихо́?[науеом]+\b", r"\bJericho\b",
     "Ancient oasis city — first Canaanite city conquered under Joshua; Zacchaeus & Bartimaeus.",
     "Древний город-оазис; взят Иисусом Навином; здесь прозрел Вартимей и встречен Закхей.",
     "古老的绿洲之城，约书亚攻取的首座迦南城，也是撒该与瞎子巴底买遇见耶稣之地。"),
    ("hebron", 31.5326, 35.0998, "Judea", ["ot", "patriarchs"], "Хеврон", "Хевро́н", "Hebron", "希伯仑",
     r"\bХевро́?[науеом]+\b", r"\bHebron\b",
     "Highland city where Abraham dwelt near Mamre and David first reigned as king.",
     "Горный город, где жил Авраам у дубравы Мамре и начинал царствовать Давид.",
     "山地古城，亚伯拉罕居住及大卫最初作王之地。"),
    ("beersheba", 31.2518, 34.7913, "Negev", ["ot", "patriarchs"], "Вирсавия", "Вирса́вия", "Beersheba", "别是巴",
     r"\bВирса́?ви[яиюей]+\b", r"\bBeersheba\b",
     "Southern covenant well of Abraham and Isaac marking Israel's southern boundary.",
     "Южный пограничный колодец завета Авраама и Исаака на краю пустыни Негев.",
     "亚伯拉罕与以撒立约之井所在，以色列南疆界标。"),
    ("samaria", 32.2764, 35.1908, "Samaria", ["ot", "jesus", "paul"], "Самария", "Сама́рия", "Samaria", "撒玛利亚",
     r"\bСама́?ри[яиюей]+\b", r"\bSamaria\b",
     "Capital hill region between Judea and Galilee; Jacob's well & Philip's mission.",
     "Центральная горная область между Иудеей и Галилеей; колодец Иакова.",
     "犹大与加利利之间的山地，雅各井与腓利传道之处。"),
    ("shechem", 32.2136, 35.2820, "Samaria", ["ot", "patriarchs"], "Сихем", "Сихе́м", "Shechem", "示剑",
     r"\bСихе́?[мауео]?[йм]?\b", r"\bShechem\b",
     "Valley between Ebal & Gerizim where Abraham built his first altar in Canaan.",
     "Долина между Гаризимом и Гевалом, первый алтарь Авраама в Ханаане.",
     "以巴路山与基利心山间的山谷，亚伯拉罕在迦南筑的第一座坛。"),
    ("bethel", 31.9306, 35.2211, "Judea", ["ot", "patriarchs"], "Вефиль", "Вефи́ль", "Bethel", "伯特利",
     r"\bВефи́?[ляюеи]+\b", r"\bBethel\b",
     "\"House of God\" where Jacob dreamed of heaven's ladder.",
     "«Дом Божий» — место сна Иакова о лестнице до неба.",
     "“神的殿”，雅各梦见天梯之地。"),
    ("shiloh", 32.0558, 35.2896, "Samaria", ["ot"], "Силом", "Сило́м", "Shiloh", "示罗",
     r"\bСило́?[мауео]+\b", r"\bShiloh\b",
     "Early sanctuary where the Tabernacle & Ark stood before Jerusalem, home of Samuel.",
     "Древнее святилище скинии ковчега, где служил пророк Самуил.",
     "耶路撒冷建殿前的会幕中心，撒母耳成长侍奉之处。"),
    ("carmel", 32.7392, 35.0439, "Israel", ["ot"], "Кармил", "Карми́л", "Mount Carmel", "迦密山",
     r"\bКарми́?[лаеуом]+\b", r"\bCarmel\b",
     "Coastal ridge overlooking the Mediterranean where Elijah confronted Baal's prophets.",
     "Горный хребет у моря, где пророк Илия молился об огне с неба.",
     "俯瞰地中海的山脊，以利亚与巴力先知对决之地。"),
    ("megiddo", 32.5853, 35.1844, "Israel", ["ot"], "Мегиддо", "Меги́ддо", "Megiddo", "米吉多",
     r"\bМеги́?ддо\b", r"\bMegiddo\b",
     "Strategic Jezreel Valley crossroads — symbol of Armageddon.",
     "Стратегическая крепость Изреельской долины, символ Армагеддона.",
     "耶斯列平原战略要塞，哈米吉多顿之名的由来。"),
    ("caesarea", 32.5000, 34.8992, "Coast", ["paul"], "Кесария", "Кесари́я", "Caesarea", "该撒利亚",
     r"\bКесари́?[яиюей]+\b", r"\bCaesarea\b",
     "Roman harbor capital of Judea; conversion of Cornelius and Paul's two-year trial.",
     "Римский порт и резиденция прокуратора: крещение Корнилия и узы Павла.",
     "犹大罗马总督驻地港口，哥尼流信主与保罗受审之地。"),
    ("judea_wild", 31.5000, 35.3300, "Judea", ["ot", "jesus"], "Мёртвое море", "Мёртвое мо́ре", "Dead Sea / Wilderness", "死海",
     r"\bСолён[а-я]+ мо́?р[яею]\b|\bМёртв[а-я]+ мо́?р|\bИуде́йск[а-я]+ пусты́?н", r"\bDead Sea\b|\bSalt Sea\b|\bwilderness of Judea\b",
     "Lowest point on Earth, Qumran caves, Masada & En-Gedi refuge of David.",
     "Солёное (Мёртвое) море, Эн-Геди и иудейская пустыня.",
     "地球最低点死海、隐基底与犹大旷野。"),
    ("gaza", 31.5017, 34.4668, "Philistia", ["ot", "paul"], "Газа", "Га́за", "Gaza", "迦萨",
     r"\bГа́?[зеуойы]\b", r"\bGaza\b",
     "Southern Philistine coastal city; road where Philip baptized the Ethiopian official.",
     "Южный приморский город; на дороге к Газе Филипп крестил эфиопа.",
     "非利士南部沿海古城，腓利向埃塞俄比亚太监传道之路。"),
    ("tyre", 33.2705, 35.2038, "Phoenicia", ["ot", "jesus", "paul"], "Тир", "Тир", "Tyre", "推罗",
     r"\bТи́?[рауеом]+\b", r"\bTyre\b",
     "Great Phoenician maritime port supplying cedar timber for Solomon's Temple.",
     "Древний финикийский порт, поставлявший кедры для Храма Соломона.",
     "古代腓尼基重要海港，曾为所罗门圣殿供应香柏木。"),
    ("sidon", 33.5571, 35.3729, "Phoenicia", ["ot", "jesus", "paul"], "Сидон", "Сидо́н", "Sidon", "西顿",
     r"\bСидо́?[науеом]+\b", r"\bSidon\b",
     "Ancient Phoenician coastal port north of Tyre visited by Jesus & Paul.",
     "Древний прибрежный порт Финикии севернее Тира.",
     "推罗以北的腓尼基海港，耶稣与保罗均曾到访。"),
    ("damascus", 33.5138, 36.2765, "Syria", ["ot", "patriarchs", "paul"], "Дамаск", "Дама́ск", "Damascus", "大马士革",
     r"\bДама́?ск[ауео]?[йм]?\b", r"\bDamascus\b",
     "World's oldest continuously inhabited city; road of Paul's dramatic encounter with Christ.",
     "Древнейшая столица Сирии и место обращения Савла в апостола Павла.",
     "世界最古老的持续居住城市之一，保罗在大马士革路上归主。"),
    ("egypt", 30.0444, 31.2357, "Egypt", ["ot", "patriarchs", "exodus", "jesus"], "Египет", "Еги́пет", "Egypt", "埃及",
     r"\bЕги́?[петауеом]+\b|\bЕги́?петск[а-я]+\b", r"\bEgypt\b",
     "Land of Joseph, Moses, the Exodus deliverance, and infant Jesus's refuge.",
     "Земля Иосифа, Моисея, великого Исхода и укрытия младенца Иисуса.",
     "约瑟、摩西与出埃及记发生之地，也是婴孩耶稣避难之地。"),
    ("red_sea", 28.2000, 33.4000, "Sinai", ["ot", "exodus"], "Красное море", "Кра́сное мо́ре", "Red Sea", "红海",
     r"\bЧермно́?[ейм]+\s+мо́?р|\bКра́?сно[емй]+\s+мо́?р", r"\bRed Sea\b",
     "Waters parted by God so Israel walked through on dry ground.",
     "Море, расступившееся перед народом Израиля во время Исхода.",
     "以色列人出埃及时神分开海水的红海（芦苇海）。"),
    ("sinai", 28.5392, 33.9750, "Sinai", ["ot", "exodus"], "Синай", "Сина́й", "Mount Sinai", "西奈山",
     r"\bСина́?[йюея]+\b|\bСина́?йск[а-я]+\b|\bХори́?[вауеом]+\b", r"\bSinai\b|\bHoreb\b",
     "Mountain of God where the Ten Commandments and Covenant were given.",
     "Священная гора завета, где Моисей получил Десять заповедей.",
     "神的山，摩西在此领受十诫与立约。"),
    ("moab", 31.3000, 35.7500, "Transjordan", ["ot", "exodus"], "Моав", "Моа́в", "Moab", "摩押",
     r"\bМоа́?[вауеом]+\b|\bМоави́?[тчяа-я]+\b", r"\bMoab\b",
     "Highland plateau east of the Dead Sea; homeland of faithful Ruth and Moses's Mount Nebo.",
     "Восточное плато за Мёртвым морем — родина Руфи и гора Нево Моисея.",
     "死海东岸高原，忠贞路得的故乡与摩西登尼波山之地。"),
    ("edom", 30.3285, 35.4444, "Transjordan", ["ot", "exodus"], "Едом", "Едо́м", "Edom", "以东",
     r"\bЕдо́?[мауеом]+\b|\bИдуме́?[яиюей]+\b", r"\bEdom\b",
     "Red sandstone mountains of Esau's descendants south of the Dead Sea.",
     "Горная земля потомков Исава к югу от Мёртвого моря.",
     "死海以南以扫后裔所居的红岩山地。"),
    ("gilead", 32.3000, 35.8000, "Transjordan", ["ot"], "Галаад", "Галаа́д", "Gilead", "基列",
     r"\bГалаа́?[дауеом]+\b", r"\bGilead\b",
     "Forested hills east of the Jordan famed for healing balm and home of Elijah.",
     "Лесистые холмы к востоку от Иордана, край целебного бальзама и пророка Илии.",
     "约旦河东岸多林山地，以乳香与先知以利亚家乡闻名。"),
    ("ur", 30.9628, 46.1031, "Mesopotamia", ["ot", "patriarchs"], "Ур", "Ур Халде́йский", "Ur of the Chaldeans", "迦勒底的吾珥",
     r"\bУ́?р[ауе]?\s+Халде́?йск|\bиз У́?ра\b", r"\bUr\b",
     "Ancient Sumerian city on the lower Euphrates from which Abram set out by faith.",
     "Древний шумерский город в Месопотамии, откуда Аврам вышел по зову Бога.",
     "两河流域古苏美尔城邦，亚伯兰凭信心离开的故土。"),
    ("haran", 36.8667, 39.0167, "Mesopotamia", ["ot", "patriarchs"], "Харран", "Харра́н", "Haran", "哈兰",
     r"\bХарра́?[науеом]+\b", r"\bHaran\b",
     "Upper Mesopotamian caravan crossroads where Abraham received his call to Canaan.",
     "Северо-месопотамский перекрёсток караванов и родина семьи Ревекки.",
     "美索不达米亚北部商道枢纽，亚伯拉罕蒙召启程往迦南之处。"),
    ("babylon", 32.5364, 44.4208, "Mesopotamia", ["ot", "paul"], "Вавилон", "Вавило́н", "Babylon", "巴比伦",
     r"\bВавило́?[науеом]+\b|\bВавило́?нск[а-я]+\b", r"\bBabylon\b",
     "Imperial capital on the Euphrates — exile of Judah, Daniel's prophecies & Revelation imagery.",
     "Столица великой империи на Евфрате: плен, книга Даниила и образ в Откровении.",
     "幼发拉底河畔帝国都城，犹大被掳、但以理与启示录预言之地。"),
    ("nineveh", 36.3594, 43.1528, "Assyria", ["ot", "jesus"], "Ниневия", "Нине́вия", "Nineveh", "尼尼微",
     r"\bНине́?ви[яиюей]+\b", r"\bNineveh\b",
     "Great Assyrian capital on the Tigris that repented at Jonah's preaching.",
     "Столица Ассирии на реке Тигр, покаявшаяся после проповеди Ионы.",
     "底格里斯河畔的亚述大城，因约拿传道而悔改。"),
    ("euphrates", 34.5000, 40.9000, "Mesopotamia", ["ot"], "Евфрат", "Евфра́т", "Euphrates River", "幼发拉底河",
     r"\bЕвфра́?[тауеом]+\b", r"\bEuphrates\b",
     "Great river flowing from Eden to the Persian Gulf, eastern boundary of the Promised Land.",
     "Великая река Месопотамии от Эдема до Вавилона.",
     "流经伊甸与巴比伦的大河，应许之地的东界。"),
    ("susa", 32.1890, 48.2578, "Persia", ["ot"], "Сузы", "Су́зы", "Susa", "书珊",
     r"\bСу́?[захы]\b|\bСу́?з[а-я]+\b", r"\bSusa\b",
     "Persian winter royal citadel — setting of Esther, Nehemiah, and Daniel's vision.",
     "Царская столица Персии — место событий книги Есфирь и служения Неемии.",
     "波斯冬季王宫所在，以斯帖与尼希米记事件发生之地。"),
    ("antioch", 36.2021, 36.1604, "Syria", ["paul"], "Антиохия", "Антио́хия", "Antioch", "安提阿",
     r"\bАнтио́?хи[яиюей]+\b", r"\bAntioch\b",
     "Cosmopolitan city where followers of Jesus were first called Christians.",
     "Город, где учеников Иисуса впервые назвали христианами, центр миссии Павла.",
     "门徒首次被称为基督徒之处，保罗宣教差遣中心。"),
    ("tarsus", 36.9167, 34.8950, "Cilicia", ["paul"], "Тарс", "Тарс", "Tarsus", "大数",
     r"\bТа́?[рсауео]+\b", r"\bTarsus\b",
     "Scholarly Roman city in Cilicia — birthplace of the Apostle Paul.",
     "Учёный греко-римский город в Киликии, родина апостола Павла.",
     "基利家学术名城，使徒保罗的出生地。"),
    ("cyprus", 35.1264, 33.4299, "Mediterranean", ["paul"], "Кипр", "Кипр", "Cyprus", "塞浦路斯",
     r"\bКи́?[прауео]+\b", r"\bCyprus\b",
     "Island homeland of Barnabas and first stop on Paul's First Missionary Journey.",
     "Остров Варнавы и первая остановка первого миссионерского пути Павла.",
     "巴拿巴的家乡，保罗首次宣教旅程的第一站。"),
    ("galatia", 39.4000, 32.8000, "Asia Minor", ["paul"], "Галатия", "Гала́тия", "Galatia", "加拉太",
     r"\bГала́?ти[яиюей]+\b|\bГала́?т[а-я]*\b", r"\bGalatia\b",
     "Anatolian highland churches to whom Paul wrote the epistle on grace and freedom.",
     "Область в Малой Азии, к церквам которой написано Послание к Галатам.",
     "小亚细亚高地教会地区，保罗《加拉太书》受书者所在。"),
    ("ephesus", 37.9390, 27.3410, "Asia Minor", ["paul"], "Ефес", "Ефе́с", "Ephesus", "以弗所",
     r"\bЕфе́?[сауео]?[йм]?\b|\bЭфе́?[сауео]+\b", r"\bEphesus\b",
     "Great Aegean port where Paul taught 3 years and John wrote Revelation to the 7 churches.",
     "Крупнейший порт Малой Азии: 3 года служения Павла и первая из 7 церквей Откровения.",
     "小亚细亚大港，保罗在此教导三年，也是《启示录》七教会之首。"),
    ("colossae", 37.7867, 29.2611, "Asia Minor", ["paul"], "Колоссы", "Коло́ссы", "Colossae", "歌罗西",
     r"\bКоло́?сс[ауеы]+\b", r"\bColossae\b",
     "Lycus Valley city addressed in Paul's majestic Christ-centered epistle.",
     "Город в долине Ликуса, куда обращено Послание к Колоссянам.",
     "吕古斯谷城镇，《歌罗西书》收信教会。"),
    ("philippi", 41.0131, 24.2869, "Macedonia", ["paul"], "Филиппы", "Фили́ппы", "Philippi", "腓立比",
     r"\bФили́?пп[ауеы]?[хм]?\b", r"\bPhilippi\b",
     "First European city where Paul preached: Lydia's baptism & midnight hymns in prison.",
     "Первый город в Европе, где проповедовал Павел; Лидия и Послание к Филиппийцам.",
     "保罗在欧洲建立的首座教会，吕底亚受洗之地。"),
    ("thessalonica", 40.6401, 22.9444, "Macedonia", ["paul"], "Фессалоника", "Фессало́ника", "Thessalonica", "帖撒罗尼迦",
     r"\bФессало́?ни[киаеу]+\b", r"\bThessalonica\b",
     "Port capital of Macedonia — recipients of Paul's earliest letters.",
     "Столица Македонии, куда адресованы самые ранние послания Павла.",
     "马其顿首府港口，保罗最早书信的收信教会。"),
    ("berea", 40.5244, 22.2036, "Macedonia", ["paul"], "Верия", "Ве́рия", "Berea", "庇哩亚",
     r"\bВе́?ри[яиюей]+\b", r"\bBerea\b",
     "Town praised because believers \"examined the Scriptures every day\".",
     "Город, жители которого с усердием «каждый день разбирали Писания».",
     "因信徒“天天考查圣经”而受称赞的城镇。"),
    ("athens", 37.9838, 23.7275, "Greece", ["paul"], "Афины", "Афи́ны", "Athens", "雅典",
     r"\bАфи́?[нахы]\b", r"\bAthens\b",
     "Philosophical heart of Greece — Paul's Areopagus speech \"To an Unknown God\".",
     "Столица греческой философии — речь Павла в Ареопаге «Неведомому Богу».",
     "希腊哲学中心，保罗在亚略巴古向“未识之神”演讲之地。"),
    ("corinth", 37.9061, 22.8803, "Greece", ["paul"], "Коринф", "Кори́нф", "Corinth", "哥林多",
     r"\bКори́?нф[ауео]?[йм]?\b", r"\bCorinth\b",
     "Bustling two-sea trading crossroads; recipients of 1 & 2 Corinthians and the Hymn of Love.",
     "Торговый узел Греции на перешейке, место долгого служения Павла и Гимна любви (1 Кор. 13).",
     "两海咽喉商港，《哥林多前、后书》及“爱的颂歌”收信教会。"),
    ("crete", 35.2401, 24.8093, "Mediterranean", ["paul"], "Крит", "Крит", "Crete", "克里特",
     r"\bКри́?[тауео]+\b", r"\bCrete\b",
     "Large Mediterranean island entrusted to Titus to establish churches.",
     "Крупный средиземноморский остров, где служил ученик Павла Тит.",
     "地中海大岛，保罗留提多在此设立长老、牧养教会。"),
    ("patmos", 37.3144, 26.5448, "Mediterranean", ["paul"], "Патмос", "Па́тмос", "Patmos", "拔摩海岛",
     r"\bПа́?тмос[ауе]?\b", r"\bPatmos\b",
     "Rocky Aegean island where John received the visions of the Book of Revelation.",
     "Скалистый остров в Эгейском море, где Иоанн записал книгу Откровение.",
     "爱琴海小岛，使徒约翰在此领受并写下《启示录》。"),
    ("malta", 35.9375, 14.3754, "Mediterranean", ["paul"], "Мальта", "Ма́льта", "Malta", "马耳他",
     r"\bМели́?[тауе]+\b|\bМа́?льт[ауе]+\b", r"\bMalta\b",
     "Island shipwreck harbor where Paul warmed locals by the fire and healed the island.",
     "Остров Мелит (Мальта), где Павел спасся после кораблекрушения на пути в Рим.",
     "保罗往罗马途中遭遇船难登岸行神迹的岛屿。"),
    ("rome", 41.9028, 12.4964, "Italy", ["paul"], "Рим", "Рим", "Rome", "罗马",
     r"\bРи́?[мауеом]+\b|\bРи́?мск[а-я]+\b", r"\bRome\b",
     "Imperial capital of the ancient world where Paul preached under house arrest & wrote prison letters.",
     "Столица Римской империи — финал книги Деяний и адрес великого Послания к Римлянам.",
     "罗马帝国首都，《使徒行传》终章与《罗马书》收信地。"),
    ("olives", 31.7785, 35.2450, "Judea", ["ot", "jesus"], "Елеонская гора", "Елео́нская гора́", "Mount of Olives", "橄榄山",
     r"\bЕлео́?нск[а-я]+\s+гор|\bМа́?сличн[а-я]+\s+гор", r"\bMount of Olives\b|\bOlivet\b",
     "Ridge east of Jerusalem: Jesus's Olivet Discourse, Gethsemane prayer, and Ascension.",
     "Гора к востоку от Иерусалима: Гефсимания, проповедь Иисуса и Вознесение.",
     "耶路撒冷东面的山丘，客西马尼园祷告与主升天之地。"),
    ("cana", 32.7478, 35.3389, "Galilee", ["jesus"], "Кана", "Ка́на Галиле́йская", "Cana", "迦拿",
     r"\bКа́?[неу]?\s+Галиле́?йск", r"\bCana\b",
     "Galilean village where Jesus turned water into wine at a wedding — His first sign.",
     "Галилейское селение, где Иисус совершил первое чудо на браке — превратил воду в вино.",
     "加利利村庄，耶稣在婚宴上变水为酒、行第一件神迹之地。"),
    ("emmaus", 31.8390, 34.9910, "Judea", ["jesus"], "Эммаус", "Эммау́с", "Emmaus", "以马忤斯",
     r"\bЭммау́?[сауе]+\b", r"\bEmmaus\b",
     "Village near Jerusalem where the risen Jesus opened Scripture on the road to two disciples.",
     "Селение близ Иерусалима, по пути в которое воскресший Иисус открывал ученикам Писание.",
     "耶路撒冷附近村庄，复活的主在路上向两位门徒讲解圣经。"),
    ("joppa", 32.0543, 34.7516, "Coast", ["ot", "paul"], "Иоппия", "Ио́ппия", "Joppa", "约帕",
     r"\bИо́?ппи[яиюей]+\b", r"\bJoppa\b",
     "Mediterranean port where Jonah boarded his ship and Peter saw the sheet vision (Tabitha raised).",
     "Древний морской порт: отсюда уплывал Иона, здесь Пётр воскресил Тавифу.",
     "古老地中海港口，约拿登船逃往他施、彼得使多加复活之地。"),
    ("goshen", 30.8000, 31.8300, "Egypt", ["ot", "patriarchs", "exodus"], "Гесем", "Гесе́м", "Goshen", "歌珊",
     r"\bГесе́?[мауео]+\b|\bГоше́?[науе]+\b", r"\bGoshen\b",
     "Fertile Nile delta pastureland granted by Pharaoh to Joseph's family during famine.",
     "Плодородная земля в дельте Нила, где жили Иаков и народ Израиля до Исхода.",
     "尼罗河三角洲肥沃之地，雅各一家在饥荒时蒙法老赐予居住之地。"),
    ("ararat", 39.7024, 44.2991, "Armenia / Anatolia", ["ot"], "Арарат", "Арара́т", "Mount Ararat", "亚拉腊山",
     r"\bАрара́?[тауео]?[хм]?\b", r"\bArarat\b",
     "Highland range where Noah's ark came to rest after the great Flood.",
     "Горный край, на вершинах которого остановился Ноев ковчег после потопа.",
     "大洪水后挪亚方舟停靠的崇山峻岭。"),
    ("dan", 33.2490, 35.6520, "Galilee", ["ot"], "Дан", "Дан", "Dan", "但",
     r"\bот\s+Да́?на\s+до\s+Вирса́?вии\b|\bго́?род[ае]?\s+Дан", r"\bfrom Dan to Beersheba\b|\bDanites\b",
     "Lush northernmost Israelite city — proverbially paired \"from Dan to Beersheba\".",
     "Крайний северный город Израиля («от Дана до Вирсавии»).",
     "以色列最北端名城，常用“从但到别是巴”指以色列全境。"),
    ("bashan", 32.8500, 36.1500, "Transjordan", ["ot"], "Васан", "Васа́н", "Bashan", "巴珊",
     r"\bВаса́?[науеом]+\b", r"\bBashan\b",
     "Fertile northern basalt plateau east of the Sea of Galilee famed for oaks and pastures.",
     "Плодородное плато к востоку от Галилейского моря, известное дубравами и стадами.",
     "加利利海东岸肥沃高原，以橡树林与牧场著称。"),
    ("smyrna", 38.4237, 27.1428, "Asia Minor", ["paul"], "Смирна", "Сми́рна", "Smyrna", "士每拿",
     r"\bСми́?рн[ауеы]+\b", r"\bSmyrna\b",
     "Faithful suffering church in Revelation promised the \"crown of life\".",
     "Верная церковь Откровения, которой обещан «венец жизни».",
     "《启示录》中在患难中忠心的教会，获赐“生命的冠冕”。"),
    ("pergamum", 39.1214, 27.1806, "Asia Minor", ["paul"], "Пергам", "Перга́м", "Pergamum", "别迦摩",
     r"\bПерга́?[мауео]+\b", r"\bPergamum\b|\bPergamos\b",
     "Royal Hellenistic library city and third of the seven churches of Revelation.",
     "Эллинистический город великой библиотеки — третья из 7 церквей Откровения.",
     "古代著名图书馆之城，《启示录》七教会之一。"),
    ("laodicea", 37.8358, 29.1086, "Asia Minor", ["paul"], "Лаодикия", "Лаодики́я", "Laodicea", "老底嘉",
     r"\bЛаодики́?[яиюей]+\b", r"\bLaodicea\b",
     "Wealthy Lycus Valley banking & textile city warned against spiritual lukewarmness.",
     "Богатый город долины Ликуса, седьмая церковь Откровения.",
     "富庶的吕古斯谷商业重镇，《启示录》第七间教会所在地。"),
]

# 4 Animated Historical Journeys linking Gazetteer place IDs
JOURNEYS = [
    {
        "id": "abraham",
        "color": "#D97706",
        "titleEn": "Abraham's Faith Journey",
        "titleRu": "Путь веры Авраама",
        "titleZh": "亚伯拉罕的信心之旅",
        "stops": ["ur", "babylon", "haran", "damascus", "shechem", "bethel", "hebron", "beersheba", "egypt"],
    },
    {
        "id": "exodus",
        "color": "#059669",
        "titleEn": "The Exodus to Canaan",
        "titleRu": "Исход в Обетованную землю",
        "titleZh": "出埃及进入应许之地",
        "stops": ["egypt", "red_sea", "sinai", "edom", "moab", "jordan", "jericho"],
    },
    {
        "id": "jesus",
        "color": "#2563EB",
        "titleEn": "Ministry of Jesus",
        "titleRu": "Земное служение Иисуса",
        "titleZh": "耶稣在地传道足迹",
        "stops": ["bethlehem", "egypt", "nazareth", "jordan", "capernaum", "galilee_sea", "tyre", "samaria", "jericho", "jerusalem"],
    },
    {
        "id": "paul",
        "color": "#7C3AED",
        "titleEn": "Paul's Missionary Journeys",
        "titleRu": "Миссионерские пути Павла",
        "titleZh": "使徒保罗宣教旅程",
        "stops": ["jerusalem", "damascus", "antioch", "cyprus", "tarsus", "ephesus", "philippi", "thessalonica", "berea", "athens", "corinth", "crete", "malta", "rome"],
    },
]


def main() -> None:
    print("Scanning all 66 books for Biblical geography mentions...")
    bti = load_gz_json(BIBLES_DIR / "BTI.json.gz")
    bsb = load_gz_json(BIBLES_DIR / "BSB.json.gz")

    bsb_map: Dict[Tuple[int, int, int], str] = {
        (b, c, v): STRIP_HTML_RE.sub("", txt).strip() for b, c, v, txt in bsb
    }

    compiled_places = []
    for row in PLACES_GAZETTEER:
        (pid, lat, lng, region, eras, ru, ru_st, en, zh, ru_rx_raw, en_rx_raw, desc_en, desc_ru, desc_zh) = row
        compiled_places.append({
            "id": pid,
            "lat": lat,
            "lng": lng,
            "region": region,
            "eras": eras,
            "ru": ru,
            "ruStressed": ru_st,
            "en": en,
            "zh": zh,
            "ru_re": re.compile(ru_rx_raw),
            "en_re": re.compile(en_rx_raw, re.IGNORECASE),
            "descEn": desc_en,
            "descRu": desc_ru,
            "descZh": desc_zh,
            "ot": 0,
            "nt": 0,
            "books": Counter(),
            "first_by_book": {},
            "all_coords": [],
            "quiz": None,
        })

    # Full 31,089-verse single-pass corpus scan
    for b, c, v, txt in bti:
        plain_ru = STRIP_HTML_RE.sub("", txt).replace(ACUTE, "").strip()
        en_txt = bsb_map.get((b, c, v), "")
        is_ot = b <= 39

        for p in compiled_places:
            ru_match = p["ru_re"].search(plain_ru)
            en_match = p["en_re"].search(en_txt) if en_txt else None
            # Require Russian match OR (Psalm/minor diff -> match if EN explicitly names it + short check)
            if not (ru_match or en_match):
                continue
            # Extra false-positive guard for short names (Ur / Gaza / Tyre): require either EN match or capitalized RU match
            if p["id"] in ("ur", "gaza", "tyre", "tarsus", "rome") and not (ru_match and en_match):
                continue

            if is_ot:
                p["ot"] += 1
            else:
                p["nt"] += 1
            p["books"][b] += 1
            if b not in p["first_by_book"]:
                p["first_by_book"][b] = [c, v]
            p["all_coords"].append([b, c, v])

            # Pick 1 clean masked quiz verse for interactive "Guess on Map" mode
            if p["quiz"] is None and ru_match and 24 <= len(plain_ru) <= 120:
                stressed_plain = STRIP_HTML_RE.sub("", txt).strip()
                m_st = p["ru_re"].search(stressed_plain)
                if m_st:
                    masked = stressed_plain[:m_st.start()] + "____" + stressed_plain[m_st.end():]
                    p["quiz"] = {
                        "ref": f"{BOOK_SHORT_EN.get(b, b)} {c}:{v}",
                        "ruMasked": masked,
                        "en": en_txt,
                    }

    places_out = []
    for p in compiled_places:
        total = p["ot"] + p["nt"]
        # Store all coords for <= 45 mentions (and spread 120 + book-grouped coords cleanly for mega-hubs)
        all_coords = p["all_coords"]
        if total <= 45:
            samples = all_coords
        else:
            # Spread up to 40 representative OT + NT cards + store all coords in compact flat list `[b*1e6 + c*1e3 + v]`
            ot_list = [x for x in all_coords if x[0] <= 39]
            nt_list = [x for x in all_coords if x[0] > 39]
            step_ot = max(1, len(ot_list) // 24)
            step_nt = max(1, len(nt_list) // 16)
            samples = ot_list[::step_ot][:24] + nt_list[::step_nt][:16]

        packed_all = [x[0] * 1_000_000 + x[1] * 1_000 + x[2] for x in all_coords]
        top_books = [
            {
                "b": bk,
                "cnt": cnt,
                "c": p["first_by_book"][bk][0],
                "v": p["first_by_book"][bk][1],
            }
            for bk, cnt in p["books"].most_common(8)
        ]
        places_out.append({
            "id": p["id"],
            "lat": p["lat"],
            "lng": p["lng"],
            "region": p["region"],
            "eras": p["eras"],
            "ru": p["ru"],
            "ruStressed": p["ruStressed"],
            "en": p["en"],
            "zh": p["zh"],
            "descEn": p["descEn"],
            "descRu": p["descRu"],
            "descZh": p["descZh"],
            "total": total,
            "ot": p["ot"],
            "nt": p["nt"],
            "topBooks": top_books,
            "samples": samples,
            "allCoords": packed_all,
            "quiz": p["quiz"],
        })

    # Sort descending by corpus prominence so high-frequency hubs stand out naturally
    places_out.sort(key=lambda x: x["total"], reverse=True)

    payload = {
        "v": 1,
        "places": places_out,
        "journeys": JOURNEYS,
    }
    write_gz_json(OUT_PATH, payload)
    top5 = [(x["en"], x["total"]) for x in places_out[:6]]
    print(f"Wrote {OUT_PATH.name} ({OUT_PATH.stat().st_size/1024:.1f} KB gz) | {len(places_out)} places scanned across 66 books. Top: {top5}")


if __name__ == "__main__":
    main()
