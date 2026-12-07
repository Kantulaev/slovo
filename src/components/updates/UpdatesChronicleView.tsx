import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Cpu,
  Database,
  FileCheck2,
  Filter,
  Gamepad2,
  Globe,
  Layers,
  MapPin,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {AppTab} from '../../types';
import {pickL} from '../../utils/i18n';
import {speakRussian} from '../../services/speechService';
import {playTapSound} from '../../utils/soundEffects';

type UpdateCategory =
  | 'all'
  | 'nlp'
  | 'bible'
  | 'map'
  | 'course'
  | 'gamification'
  | 'games'
  | 'architecture';

type ViewMode = 'chronicle' | 'atlas' | 'manifest';

interface UpdateFeatureItem {
  id: string;
  code: string;
  category: Exclude<UpdateCategory, 'all'>;
  titleRu: string;
  titleEn: string;
  titleZh: string;
  summaryRu: string;
  summaryEn: string;
  summaryZh: string;
  metricRu: string;
  metricEn: string;
  metricZh: string;
  actionLabelRu: string;
  actionLabelEn: string;
  actionLabelZh: string;
  targetTab?: AppTab;
  bibleJump?: {book: number; chapter: number; verse: number; enableScholar?: boolean};
  mapPlaceId?: string;
  demoSpeechRu?: string;
}

interface ChronicleRelease {
  id: string;
  editionNumber: string;
  version: string;
  periodRu: string;
  periodEn: string;
  periodZh: string;
  category: Exclude<UpdateCategory, 'all'>;
  headlineRu: string;
  headlineEn: string;
  headlineZh: string;
  leadRu: string;
  leadEn: string;
  leadZh: string;
  keyStatsRu: string;
  keyStatsEn: string;
  keyStatsZh: string;
  primaryCtaRu: string;
  primaryCtaEn: string;
  primaryCtaZh: string;
  primaryTab: AppTab;
  bibleJump?: {book: number; chapter: number; verse: number; enableScholar?: boolean};
  highlights: UpdateFeatureItem[];
}

interface ManifestFileEntry {
  name: string;
  hash: string;
  kb: number;
  roleRu: string;
  roleEn: string;
  roleZh: string;
}

const DEFAULT_MANIFEST_FILES: ManifestFileEntry[] = [
  {
    name: 'bibles/BTI.json.gz',
    hash: '14ece2cef3',
    kb: 1889.7,
    roleRu: 'Русский перевод РБО (BTI) с контекстными ударениями RUAccent во всех 66 книгах',
    roleEn: 'Russian BTI translation with full contextual stress marks across 66 books',
    roleZh: '俄语 BTI 译本（全 66 卷上下文重音标注）',
  },
  {
    name: 'bibles/SYNOD.json.gz',
    hash: '057784b34b',
    kb: 1945.1,
    roleRu: 'Синодальный перевод с нормализацией орфоэпии, ударениями и именами Божьими',
    roleEn: 'Russian Synodal translation with orthoepy normalization & stress marks',
    roleZh: '俄语主教会议译本（正音规范与重音标注）',
  },
  {
    name: 'bibles/NRT.json.gz',
    hash: '35320843b0',
    kb: 1678.7,
    roleRu: 'Новый Русский Перевод (NRT) с полной расстановкой ударений и выравниванием стихов',
    roleEn: 'New Russian Translation (NRT) with contextual accents and verse alignment',
    roleZh: '新俄语译本 (NRT) 上下文重音与经文对齐',
  },
  {
    name: 'bibles/WLCa.json.gz',
    hash: '44687f2b26',
    kb: 1940.0,
    roleRu: 'Вестминстерский Ленинградский кодекс (ВЗ на иврите) с огласовками и кодами Стронга H1–H8674',
    roleEn: 'Westminster Leningrad Codex (Biblical Hebrew OT) with Strong’s tags',
    roleZh: '威斯敏斯特列宁格勒抄本（希伯来文旧约 + 史特朗编号）',
  },
  {
    name: 'bibles/SBLGNT.json.gz',
    hash: 'dbb482af75',
    kb: 843.1,
    roleRu: 'Греческий Новый Завет SBLGNT с номерами Стронга G1–G5624 и морфологическими кодами',
    roleEn: 'SBL Greek New Testament with Strong’s numbers and morphological parsing codes',
    roleZh: 'SBL 希腊文新约（含史特朗编号与词法分析标签）',
  },
  {
    name: 'bibles/BSB.json.gz',
    hash: '0e49614c22',
    kb: 1287.3,
    roleRu: 'Английская Berean Standard Bible (BSB) для параллельного чтения и карточек',
    roleEn: 'English Berean Standard Bible (BSB) for parallel reading and flashcards',
    roleZh: '英文 Berean 标准译本 (BSB)',
  },
  {
    name: 'bibles/CUV.json.gz',
    hash: '971771926e',
    kb: 1265.2,
    roleRu: 'Китайский перевод 和合本 (CUV) для трёхъязычного сопоставления стихов',
    roleEn: 'Chinese Union Version (CUV) for trilingual Scripture comparison',
    roleZh: '中文和合本 (CUV) 圣经离线包',
  },
  {
    name: 'bibles/CNV.json.gz',
    hash: '3ce7d90e7c',
    kb: 1303.5,
    roleRu: 'Современный китайский перевод 新译本 (CNV)',
    roleEn: 'Chinese New Version (CNV) offline Scripture pack',
    roleZh: '中文新译本 (CNV) 圣经离线包',
  },
  {
    name: 'strongs-index.json.gz',
    hash: 'c921f88ae7',
    kb: 949.1,
    roleRu: 'Полная симфония номеров Стронга (H/G) по всем 31 171 стихам оригинала (поиск <2 мс)',
    roleEn: 'Complete H/G Strong’s concordance across all 31,171 original verses (<2ms lookup)',
    roleZh: '全本 31,171 节希伯来/希腊原文史特朗索引',
  },
  {
    name: 'ru-nlp-index.json.gz',
    hash: '403181b7b7',
    kb: 364.3,
    roleRu: 'Морфология, леммы, фонетическая транскрипция, однокоренные гнёзда и синонимы корпуса',
    roleEn: 'Precomputed Russian morphology, lemmas, IPA/phonetics, root families & corpus synonyms',
    roleZh: '俄语词法、词根族、音标转写与同义词离线索引',
  },
  {
    name: 'ru-study-pack.json.gz',
    hash: 'd8779cf706',
    kb: 127.6,
    roleRu: 'Омографы в контексте, смысловые пары SYNOD↔NRT, перекрёстные ссылки ВЗ↔НЗ и Cloze-тесты',
    roleEn: 'Contextual homographs, SYNOD↔NRT style pairs, OT↔NT cross-references & Cloze drills',
    roleZh: '同形异音词、译本风格对比、旧新约串珠与填空练习包',
  },
  {
    name: 'bible-map-index.json.gz',
    hash: 'c16743e32a',
    kb: 34.6,
    roleRu: 'Гео-координаты библейских городов, маршруты путешествий и индекс упоминаний по книгам',
    roleEn: 'Biblical places geo-coordinates, historical journeys & verse occurrence coordinates',
    roleZh: '圣经地理坐标、历史行程路线与经文出处索引',
  },
  {
    name: 'ru-adaptive-course.json.gz',
    hash: 'e3686a993e',
    kb: 3.4,
    roleRu: 'Адаптивный частотный курс (CEFR A1–C2) и тематические кластеры стихов',
    roleEn: 'Adaptive frequency-based curriculum clusters and CEFR verse difficulty tiers',
    roleZh: '自适应词频课程与 CEFR 经文难度分级包',
  },
];

const CHRONICLE_RELEASES: ChronicleRelease[] = [
  {
    id: 'release-8-latest',
    editionNumber: '00. Новое',
    version: 'v4.6',
    periodRu: 'Свежие улучшения (декабрь 2026)',
    periodEn: 'Recent Updates (December 2026)',
    periodZh: '近期更新（2026年12月）',
    category: 'bible',
    headlineRu: 'Переводы Библии NIV и ESV, подпапки в карточках (962 слова), короткие ссылки и чистый мобильный дизайн',
    headlineEn: 'NIV & ESV Bibles, Nested Flashcard Folders (962 Words), Short Share Codes & Mobile Polish',
    headlineZh: '新增 NIV/ESV 译本、词卡多级文件夹（962 词）、短链接分享与移动端优化',
    leadRu:
      'Добавлены английские переводы NIV и ESV с именем Yahweh, упрощена верхняя панель Библии и уменьшены кнопки под стихами. В карточках появились вложенные папки, встроенный курс «小苹果第一册 УРОК 1–11», автоударения, перевод EN/ZH и короткие коды обмена.',
    leadEn:
      'Added NIV and ESV with Yahweh restored, streamlined the Bible header and verse actions for reading comfort, introduced nested flashcard folders with the preloaded 962-word Small Apple bundle, auto-stress + EN/ZH bridge translation, and short share codes.',
    leadZh:
      '新增恢复 Yahweh 圣名的 NIV 与 ESV 译本，精简圣经顶栏与经文操作按钮；词卡新增分级文件夹、内置《小苹果第一册 1–11 课》962 词、俄语重音/三语自动补全及短分享码。',
    keyStatsRu: 'NIV & ESV + Yahweh · 962 готовых карточек · Короткие коды · Единый поиск 66 книг',
    keyStatsEn: 'NIV & ESV + Yahweh · 962 default cards · Short share codes · Full 66-book search',
    keyStatsZh: 'NIV/ESV 圣名还原 · 962 张内置词卡 · 短码分享 · 66 卷全文检索',
    primaryCtaRu: 'Открыть Библию',
    primaryCtaEn: 'Open Bible',
    primaryCtaZh: '打开圣经',
    primaryTab: 'reader',
    highlights: [
      {
        id: 'latest-bible-readability',
        code: '00.1',
        category: 'bible',
        titleRu: 'Библия: переводы NIV & ESV, компактные стихи и быстрый поиск',
        titleEn: 'Bible: NIV & ESV Translations, Compact Verses & Global Search',
        titleZh: '圣经：NIV 与 ESV 译本、紧凑排版与全局检索',
        summaryRu:
          'Во всех 66 книгах NIV и ESV восстановлено имя Yahweh. Убран лишний второй селектор русского текста, кнопки под стихами стали компактнее, а групповое копирование собирает каждый язык цельным абзацем с единой ссылкой.',
        summaryEn:
          'Restored Yahweh across all 66 books in NIV & ESV, removed duplicate Russian selector clutter, shrank per-verse action buttons, and grouped multi-verse copies cleanly by language.',
        summaryZh: 'NIV/ESV 全书还原 Yahweh 圣名，精简重复译本选择器与经文底部按钮，并支持按语言分段合并复制。',
        metricRu: 'NIV & ESV · Компактные стихи · Поиск EN/RU/ZH',
        metricEn: 'NIV & ESV · Clean layout · EN/RU/ZH search',
        metricZh: 'NIV & ESV · 紧凑阅读 · 三语检索',
        actionLabelRu: 'Читать Библию',
        actionLabelEn: 'Read Bible',
        actionLabelZh: '前往阅读',
        targetTab: 'reader',
      },
      {
        id: 'latest-flashcards-folders',
        code: '00.2',
        category: 'course',
        titleRu: 'Карточки: подпапки, встроенный курс (962 слова) и автоударения',
        titleEn: 'Flashcards: Subfolders, Preloaded 962-Card Course & Auto-Stress',
        titleZh: '词卡：多级子文件夹、内置 962 词课程与自动重音',
        summaryRu:
          'Общий набор «小苹果第一册单词合辑 УРОК 1~11» доступен всем пользователям сразу. Авторазделение сразу по нескольким урокам, автодобавление ударений и EN/ZH переводов даже по одному русскому слову, стабильная карточка без прыжков и короткие коды SLOVO-XXXXXX.',
        summaryEn:
          'Includes the preloaded 16-lesson Small Apple deck, batch multi-lesson folder splitting, offline + API Russian stress & EN/ZH bridge translation, jump-free card layout, and short SLOVO share codes.',
        summaryZh: '全员内置《小苹果第一册 1–11 课》共 962 词，支持多课自动分夹、俄语重音与三语翻译自动补全及 SLOVO 短码分享。',
        metricRu: '962 слова · Подпапки · Короткие ссылки',
        metricEn: '962 cards · Subfolders · Short codes',
        metricZh: '962 词 · 分级文件夹 · 短码分享',
        actionLabelRu: 'Открыть карточки',
        actionLabelEn: 'Open Flashcards',
        actionLabelZh: '打开词卡',
        targetTab: 'games',
      },
      {
        id: 'latest-mobile-ux',
        code: '00.3',
        category: 'architecture',
        titleRu: 'Мобильный дизайн, раздел Игры и подсказка о звуке',
        titleEn: 'Mobile Layout, Streamlined Games Hub & Silent-Mode Audio Hint',
        titleZh: '移动端适配、极简游戏页与静音提示',
        summaryRu:
          'Стартовый экран сразу открывает Библию, раздел Игр начинается прямо с тренажёров без лишних баннеров, убрана скрытая боковая прокрутка на телефонах, а при выключенном звуке в браузере появляется аккуратное уведомление.',
        summaryEn:
          'Bible opens by default, Games start cleanly at the top without clutter, horizontal mobile overflow is eliminated, and silent/muted audio triggers a gentle toast reminder.',
        summaryZh: '默认直达圣经阅读，游戏页顶部直达训练模块，消除手机端横向溢出，并增加静音/无声提醒。',
        metricRu: 'Адаптация iOS/Android · Без прокрутки · Быстрая загрузка',
        metricEn: 'iOS/Android polish · Zero overflow · Fast load',
        metricZh: 'iOS/Android 适配 · 无横向滚动 · 极速加载',
        actionLabelRu: 'Перейти к играм',
        actionLabelEn: 'Open Games',
        actionLabelZh: '进入游戏',
        targetTab: 'games',
      },
    ],
  },
  {
    id: 'release-7-nlp',
    editionNumber: '01. Выпуск VII',
    version: 'v4.5',
    periodRu: 'Нейросетевой NLP-конвейер и 20 Python-алгоритмов',
    periodEn: 'Neural NLP Pipeline & 20 Offline Python Algorithms',
    periodZh: '神经网络 NLP 管线与 20 项 Python 离线算法',
    category: 'nlp',
    headlineRu: '20 алгоритмов офлайн-сборки: морфология, омографы, выравнивание Стронга и симфония без нагрузки на браузер',
    headlineEn: '20 Offline Build Algorithms: Full Russian Morphology, Contextual Homographs, Strong’s Alignment & Zero-Runtime Overhead',
    headlineZh: '20 项离线构建算法：完整俄语词法、同形异音词、史特朗对齐与零浏览器负担',
    leadRu:
      'Вся тяжёлая лингвистическая и нейросетевая обработка вынесена на этап Python-сборки в компактные пакеты .json.gz. Браузер получает готовые морфологические разборы, фонетическую редукцию, деревья корней, смысловые пары переводов и перекрёстные ссылки мгновенно за доли миллисекунды.',
    leadEn:
      'Heavy linguistic and neural computation runs at build time in Python, producing compact .json.gz assets. The browser receives precomputed morphology, phonetic reduction, root families, translation diffs, and cross-references in sub-millisecond lookups.',
    leadZh:
      '所有繁重的语言学与神经网络计算均在 Python 构建阶段完成并压缩为 .json.gz，浏览器在毫秒内即可读取词法分析、音标约化、词根树与跨译本对比。',
    keyStatsRu: '20 Python-пайплайнов · 364 КБ NLP-индекс · 127 КБ учебный пакет · манифест SHA-хэшей',
    keyStatsEn: '20 Python pipelines · 364 KB NLP index · 127 KB study pack · SHA manifest verification',
    keyStatsZh: '20 项 Python 管线 · 364 KB 语言索引 · 127 KB 研习包 · SHA 校验清单',
    primaryCtaRu: 'Открыть Профи-разбор в Библии',
    primaryCtaEn: 'Open Pro Study in Bible',
    primaryCtaZh: '在圣经中打开专业研经',
    primaryTab: 'reader',
    bibleJump: {book: 1, chapter: 1, verse: 1, enableScholar: true},
    highlights: [
      {
        id: 'nlp-morph',
        code: '01.1',
        category: 'nlp',
        titleRu: 'Полная морфологическая разметка корпуса (BTI, SYNOD, NRT)',
        titleEn: 'Full Corpus Morphological Parsing (BTI, SYNOD, NRT)',
        titleZh: '全语料库俄语词法标注 (BTI, SYNOD, NRT)',
        summaryRu:
          'Заранее вычислены лемма, часть речи, падеж, род, число, время и вид глагола (НСВ/СВ) для библейской лексики в ru-nlp-index.json.gz.',
        summaryEn:
          'Precomputed lemma, part of speech, case, gender, number, tense, and verbal aspect (imperfective/perfective) in ru-nlp-index.json.gz.',
        summaryZh: '预计算词元、词性、格、性、数、时态及动词体（未完成体/完成体）。',
        metricRu: 'Морфология · Лемматизация · Вид глагола',
        metricEn: 'Morphology · Lemmas · Verbal Aspect',
        metricZh: '词法 · 词元 · 动词体',
        actionLabelRu: 'Разобрать Бытие 1:1',
        actionLabelEn: 'Inspect Genesis 1:1',
        actionLabelZh: '解析创世记 1:1',
        targetTab: 'reader',
        bibleJump: {book: 1, chapter: 1, verse: 1, enableScholar: true},
      },
      {
        id: 'nlp-phonetics',
        code: '01.2',
        category: 'nlp',
        titleRu: 'Автоматический слогоделитель и фонетическая транскрипция',
        titleEn: 'Automated Syllabification & Orthoepic Transcription',
        titleZh: '自动音节划分与正音音标转写',
        summaryRu:
          'Генерация реального русского произношения с учётом аканья (редукции безударного «о → а»), иканья и оглушения звонких согласных на конце слов.',
        summaryEn:
          'Generates authentic spoken Russian phonetics accounting for vowel reduction (unstressed o → a) and final consonant devoicing.',
        summaryZh: '生成真实俄语发音转写，包含非重读元音弱化 (o → a) 与词尾浊辅音清化。',
        metricRu: 'Фонетика · Аканье · Послоговое чтение',
        metricEn: 'Phonetics · Vowel reduction · Syllables',
        metricZh: '音标 · 元音弱化 · 音节划分',
        actionLabelRu: 'Послушать произношение',
        actionLabelEn: 'Hear Pronunciation Demo',
        actionLabelZh: '试听发音示范',
        demoSpeechRu: 'В нача́ле сотвори́л Бог не́бо и зе́млю.',
      },
      {
        id: 'nlp-homographs',
        code: '01.3',
        category: 'nlp',
        titleRu: 'Автогенератор карточек «Омографы в контексте»',
        titleEn: 'Contextual Biblical Homograph Detector & Trainer',
        titleZh: '圣经语境同形异音词自动生成器',
        summaryRu:
          'Алгоритм находит в Библии слова, у которых RUAccent ставит разные ударения в зависимости от смысла (за́мок/замо́к, му́ка/мука́, ду́хи/духи́, до́ма/дома́), и формирует живые карточки.',
        summaryEn:
          'Automatically extracts words whose stress shifts meaning across verses (за́мок/замо́к, му́ка/мука́, ду́хи/духи́) and builds contextual drills.',
        summaryZh: '自动提取在圣经不同经文中因重音不同而改变词义的同形异音词并生成练习卡。',
        metricRu: 'Омографы · Контекст · Ударение меняет смысл',
        metricEn: 'Homographs · Context · Stress shifts meaning',
        metricZh: '同形异音 · 语境重音辨析',
        actionLabelRu: 'Озвучить пару омографов',
        actionLabelEn: 'Hear Homograph Pair',
        actionLabelZh: '试听同形异音词对',
        demoSpeechRu: 'Дре́вний за́мок на горе́ — и кре́пкий дверно́й замо́к.',
      },
      {
        id: 'nlp-slavonic-diff',
        code: '01.4',
        category: 'nlp',
        titleRu: 'Детектор церковнославянизмов и смысловых пар (SYNOD ↔ NRT)',
        titleEn: 'Church Slavonic Archaism Detector & SYNOD ↔ NRT Semantic Diff',
        titleZh: '教会斯拉夫语古词检测与译本语义对比 (SYNOD ↔ NRT)',
        summaryRu:
          'Автоматическое выравнивание Синодального перевода и NRT/BTI выявляет архаизмы (очи → глаза, десница → правая рука, риза → одежда, днесь → сегодня) и яркие стилистические различия.',
        summaryEn:
          'Verse-level lemma alignment bridges Synodal archaisms (очи, десница, риза, чело) with modern Russian equivalents in NRT and BTI.',
        summaryZh: '通过词元级经文对齐，自动将主教会议译本中的古斯拉夫语词汇对应到现代俄语表达。',
        metricRu: 'Мост эпох · SYNOD ↔ NRT · Лемма-diff',
        metricEn: 'Slavonic Bridge · SYNOD ↔ NRT · Lemma diff',
        metricZh: '古今俄语桥梁 · 译本词元对比',
        actionLabelRu: 'Открыть Библию',
        actionLabelEn: 'Open Bible Reader',
        actionLabelZh: '打开圣经阅读器',
        targetTab: 'reader',
      },
      {
        id: 'nlp-crossref-cefr',
        code: '01.5',
        category: 'nlp',
        titleRu: 'Перекрёстные ссылки ВЗ↔НЗ, синонимы корпуса и CEFR-классификатор',
        titleEn: 'OT↔NT Cross-References, Corpus Synonyms & CEFR Verse Classifier',
        titleZh: '旧新约串珠、语料库同义词与 CEFR 难度分级器',
        summaryRu:
          'Автоматический скоринг сложности каждого из 31 000+ стихов (A0–C1), тематическая кластеризация «Манны дня», векторные синонимы и смысловые параллели между Ветхим и Новым Заветом.',
        summaryEn:
          'Scores 31,000+ verses across CEFR A0–C1, clusters thematic Daily Manna verses, computes contextual synonyms, and links Old & New Testament parallels.',
        summaryZh: '为 31,000+ 节经文评定 CEFR 等级，自动聚类每日吗哪主题并生成旧新约交叉引用。',
        metricRu: '31 171 стих · CEFR A0–C1 · ВЗ ↔ НЗ',
        metricEn: '31,171 verses · CEFR A0–C1 · OT ↔ NT',
        metricZh: '31,171 节经文 · CEFR 分级 · 旧新约串珠',
        actionLabelRu: 'Просмотреть манифест ассетов',
        actionLabelEn: 'Inspect Asset Manifest',
        actionLabelZh: '查看构建清单',
      },
    ],
  },
  {
    id: 'release-6-map',
    editionNumber: '02. Выпуск VI',
    version: 'v4.2',
    periodRu: 'Интерактивный Библейский Атлас и География Писания',
    periodEn: 'Interactive Biblical Atlas & Scripture Geography',
    periodZh: '互动圣经地图集与经文地理',
    category: 'map',
    headlineRu: 'Живая топографическая карта библейского мира с маршрутами патриархов, Исхода, служения Христа и апостола Павла',
    headlineEn: 'Interactive Topographic Map of the Biblical World with Journeys of the Patriarchs, Exodus, Jesus, and Paul',
    headlineZh: '圣经世界互动地形图：族长、出埃及、耶稣事工与保罗宣教路线',
    leadRu:
      'Каждая точка на карте связана с офлайн-индексом стихов: нажмите на Иерусалим, Вифлеем, Гору Синай, Галилейское море или Дамаск — и мгновенно читайте все упоминания этого места в Писании на двух языках параллельно с ударениями и озвучкой.',
    leadEn:
      'Every pin connects directly to the offline verse index: select Jerusalem, Bethlehem, Mount Sinai, the Sea of Galilee, or Damascus to read every Biblical mention side by side with stress marks and audio.',
    leadZh:
      '地图上的每个地点均直接连接离线经文索引：点击耶路撒冷、伯利恒、西奈山或加利利海，即可双语对照阅读全本圣经中的所有相关经文并收听朗读。',
    keyStatsRu: 'Топографическая карта Esri · 5 исторических эпох · Гео-викторина · Автосохранение настроек',
    keyStatsEn: 'Esri Topographic tiles · 5 historical eras · Map Geo-Quiz · Persisted preferences',
    keyStatsZh: 'Esri 地形图 · 5 大历史时期 · 地理问答 · 状态自动保存',
    primaryCtaRu: 'Открыть Библейскую Карту',
    primaryCtaEn: 'Explore Biblical Map',
    primaryCtaZh: '打开圣经地图',
    primaryTab: 'map',
    highlights: [
      {
        id: 'map-journeys',
        code: '02.1',
        category: 'map',
        titleRu: 'Исторические маршруты и фильтр по 5 библейским эпохам',
        titleEn: 'Historical Route Polylines & 5 Biblical Era Filters',
        titleZh: '历史路线轨迹与 5 大圣经时代筛选',
        summaryRu:
          'Пошаговые маршруты: Путь Авраама из Ура Халдейского, Исход из Египта через Синай, Земное служение Иисуса в Галилее и Иудее, а также миссионерские путешествия Павла.',
        summaryEn:
          'Interactive routes tracing Abraham’s journey, the Exodus through Sinai, Jesus’ ministry in Galilee & Judea, and Paul’s missionary voyages.',
        summaryZh: '清晰绘制亚伯拉罕迁徙、出埃及旷野路程、耶稣加利利与犹太事工及保罗宣教航线。',
        metricRu: 'Патриархи · Исход · Иисус · Павел',
        metricEn: 'Patriarchs · Exodus · Jesus · Paul',
        metricZh: '族长 · 出埃及 · 耶稣 · 保罗',
        actionLabelRu: 'Открыть Иерусалим на карте',
        actionLabelEn: 'View Jerusalem on Map',
        actionLabelZh: '在地图查看耶路撒冷',
        targetTab: 'map',
        mapPlaceId: 'jerusalem',
      },
      {
        id: 'map-verses-quiz',
        code: '02.2',
        category: 'map',
        titleRu: 'Полный каталог стихов каждого места и Гео-викторина на карте',
        titleEn: 'Complete Verse Concordance per Location & Interactive Map Quiz',
        titleZh: '地点全本经文检索与地图互动问答',
        summaryRu:
          'Фильтрация упоминаний по Ветхому и Новому Завету или конкретной книге Библии, параллельный перевод, настройка шрифта и интерактивный режим «Найди место на карте».',
        summaryEn:
          'Filter location verses by OT/NT or specific Bible book, customize parallel translations and typography, and test your knowledge in the Map Quiz.',
        summaryZh: '按旧约/新约或具体书卷筛选地点经文，支持双语字体调节与地图寻址问答游戏。',
        metricRu: 'Все упоминания · ВЗ и НЗ · +XP за викторину',
        metricEn: 'All occurrences · OT & NT · Quiz XP rewards',
        metricZh: '全本出处 · 旧新约筛选 · 问答 XP 奖励',
        actionLabelRu: 'Перейти к Вифлеему',
        actionLabelEn: 'Jump to Bethlehem',
        actionLabelZh: '查看伯利恒',
        targetTab: 'map',
        mapPlaceId: 'bethlehem',
      },
    ],
  },
  {
    id: 'release-5-bible-scholar',
    editionNumber: '03. Выпуск V',
    version: 'v3.8',
    periodRu: 'Параллельная Библия, Профи-режим Стронга и Элегантный Лексикон',
    periodEn: 'Parallel Bible, Pro Study Workbench & Elegant Biblical Lexicon',
    periodZh: '平行圣经、史特朗专业研经台与原文字典排版',
    category: 'bible',
    headlineRu: 'Мгновенный клик по любому слову в Профи-режиме, вкладка «Переводы и темы» и художественная вёрстка словарей BDBT / RUSD / Thayer',
    headlineEn: 'Instant Word Tap in Pro Study, Compare & Themes Tab, and Editorial Formatting for BDBT / RUSD / Thayer Lexicons',
    headlineZh: '专业研经模式任意词即点即查、“译本对比与主题”标签页及原文字典优雅排版',
    leadRu:
      'Полностью переработана работа с текстом Писания: в Профи-режиме (Pro Study) клик по любому русскому, еврейскому или греческому слову сразу открывает корень Стронга и полную симфонию. Словарные статьи из Bolls API (RUSD, BDBT, Thayer) вместо слитного текста оформляются в читаемые, структурированные карточки с иерархией значений.',
    leadEn:
      'In Pro Study mode, tapping any Russian, Hebrew, or Greek word immediately opens its Strong’s root and full Bible concordance. Raw Bolls API lexicon entries (RUSD, BDBT, Thayer) are parsed into structured cards with clean badges for original lexeme, pronunciation, part of speech, etymology, and numbered sense trees.',
    leadZh:
      '专业研经模式下点击任意俄语、希伯来语或希腊语词即可打开史特朗词根与全本汇编；Bolls API 原始词典条目被解析为结构清晰、层次分明的精美词典卡片。',
    keyStatsRu: '8 офлайн-Библий · Поиск <5 мс · Имена Божьи (Яхве / Элохим) · Shadowing 2.0',
    keyStatsEn: '8 offline Bibles · <5ms search · Sacred Names restored · Shadowing 2.0 studio',
    keyStatsZh: '8 部离线圣经 · <5毫秒搜索 · 恢复神圣尊名 · 跟读录音室 2.0',
    primaryCtaRu: 'Открыть Библию и Профи-режим',
    primaryCtaEn: 'Open Bible & Pro Study',
    primaryCtaZh: '打开圣经与专业研经',
    primaryTab: 'reader',
    bibleJump: {book: 43, chapter: 1, verse: 1, enableScholar: true},
    highlights: [
      {
        id: 'bible-lexicon-card',
        code: '03.1',
        category: 'bible',
        titleRu: 'Элегантное оформление словарей Biblical Lexicon (RUSD / BDBT / Thayer)',
        titleEn: 'Structured Editorial Cards for Biblical Lexicon (RUSD / BDBT / Thayer)',
        titleZh: '圣经原文字典 (RUSD / BDBT / Thayer) 结构化优雅排版',
        summaryRu:
          'Умный парсер LexiconEntryCard автоматически разделяет слитные поля («Оригинал: ... Произношение: ... Часть речи: ... Этимология: ... Категория: ...») и вложенные списки значений BDB без склеивания слов.',
        summaryEn:
          'LexiconEntryCard automatically splits glued dictionary metadata (Original, Pronunciation, Part of Speech, Etymology, Category) and nested BDB HTML sense lists into scannable typography.',
        summaryZh: '自动解析粘连的词典字段（原文、发音、词性、词源、类别）与嵌套释义列表，呈现清晰的出版级排版。',
        metricRu: 'RUSD · BDBT · Thayer · Иврит и Греческий',
        metricEn: 'RUSD · BDBT · Thayer · Hebrew & Greek',
        metricZh: 'RUSD · BDBT · Thayer · 希伯来与希腊词典',
        actionLabelRu: 'Открыть Иоанна 1:1 в Профи-режиме',
        actionLabelEn: 'Open John 1:1 in Pro Study',
        actionLabelZh: '在专业模式打开约翰福音 1:1',
        targetTab: 'reader',
        bibleJump: {book: 43, chapter: 1, verse: 1, enableScholar: true},
      },
      {
        id: 'bible-compare-themes',
        code: '03.2',
        category: 'bible',
        titleRu: 'Рабочая вкладка «Переводы и темы» (Compare & Themes) и пословный diff',
        titleEn: 'Interactive Compare & Themes Tab with Multi-Translation Word Diff',
        titleZh: '“译本对比与主题”标签页与多译本逐词对比',
        summaryRu:
          'Одновременное сопоставление BTI, SYNOD, NRT, BSB, CUV/CNV и оригинала WLCa/SBLGNT для выбранного стиха + интерактивные ключевые слова и темы текущей главы с быстрым переходом.',
        summaryEn:
          'Side-by-side comparison of BTI, SYNOD, NRT, BSB, CUV/CNV, and WLCa/SBLGNT for the active verse, plus interactive chapter key themes.',
        summaryZh: '同屏对比 BTI、SYNOD、NRT、BSB、和合本与希伯来/希腊原文，并提供本章高频主题词导航。',
        metricRu: '6 переводов + 2 оригинала · Темы главы',
        metricEn: '6 translations + 2 originals · Chapter themes',
        metricZh: '6 部译本 + 2 部原文 · 本章主题词',
        actionLabelRu: 'Сравнить Псалом 22:1',
        actionLabelEn: 'Compare Psalm 23:1',
        actionLabelZh: '对比诗篇 23:1',
        targetTab: 'reader',
        bibleJump: {book: 19, chapter: 22, verse: 1, enableScholar: true},
      },
      {
        id: 'bible-shadowing-syllables',
        code: '03.3',
        category: 'bible',
        titleRu: 'Чтение по слогам, Shadowing 2.0, Пересказ главы и Генератор открыток',
        titleEn: 'Syllable Mode, Shadowing Studio 2.0, Chapter Retelling & Verse Cards',
        titleZh: '音节拼读模式、跟读录音室 2.0、章节复述与经文卡片',
        summaryRu:
          'Подсветка ударного слога во время чтения, запись собственного голоса для сравнения с диктором, тренажёр пересказа прочитанной главы и экспорт карточек стихов на 1–3 языках.',
        summaryEn:
          'Stressed vowel highlighting, voice recording studio for shadowing comparison, interactive chapter retelling, and 1–3 language shareable verse cards.',
        summaryZh: '朗读时高亮重音音节、录制个人发音与标准语音对比、章节复述练习及多语经文海报生成。',
        metricRu: 'По слогам · Запись микрофона · Открытки 1–3 языка',
        metricEn: 'Syllables · Voice recording · 1–3 lang cards',
        metricZh: '音节高亮 · 录音对比 · 多语经文卡',
        actionLabelRu: 'Открыть чтение Библии',
        actionLabelEn: 'Open Bible Reader',
        actionLabelZh: '打开圣经阅读器',
        targetTab: 'reader',
      },
    ],
  },
  {
    id: 'release-4-gamification-3d',
    editionNumber: '04. Выпуск IV',
    version: 'v3.4',
    periodRu: 'Геймификация 2.0, 3D-Святилище и Свободная Кастомизация Героев',
    periodEn: 'Gamification 2.0, 3D Sanctuary & Free Hero Customization Studio',
    periodZh: '游戏化 2.0、3D 圣所与高自由度角色工坊',
    category: 'gamification',
    headlineRu: '7 художественных стилей аватаров, открытые библейские герои, питомцы, ауры, 50+ достижений и интерактивная 3D-сцена Three.js',
    headlineEn: '7 Avatar Art Styles, Unlocked Biblical Heroes, Pets, Auras, 50+ Achievements & Interactive Three.js 3D Sanctuary',
    headlineZh: '7 种头像艺术风格、开放圣经英雄与宠物光环、50+ 成就徽章及 Three.js 3D 互动圣所',
    leadRu:
      'Создана глубокая и вдохновляющая система прогресса: открыто множество персонажей и стилей (Классический библейский, Adventurer, Lorelei, Avataaars, Personas, ToonHead, PixelArt) с выбором одеяний, рамок, аур, питомцев и титулов, а также 4 витрины коллекций: «Свиток Мастера (66 книг)», «Атлас корней Стронга», «Сезонный марафон» и «Дерево талантов».',
    leadEn:
      'A rich progression ecosystem featuring 7 avatar art engines, unlocked Biblical heroes, robes, frames, auras, companion pets, titles, an interactive 3D Three.js companion scene, and 4 collection showcases (66-Book Master Scroll, Strong’s Root Atlas, 30-Day Seasonal Marathon, and Talent Tree).',
    leadZh:
      '打造深度成长体系：支持 7 种头像风格引擎、自由搭配袍服/画框/光环/灵宠/头衔，配备 Three.js 3D 圣所伙伴及 66 卷书卷印章、史特朗词根星图与赛季马拉松。',
    keyStatsRu: '7 стилей аватаров · 50+ достижений · 3D-сцена WebGL · Свиток 66 книг',
    keyStatsEn: '7 avatar styles · 50+ achievements · WebGL 3D scene · 66-Book Master Scroll',
    keyStatsZh: '7 种头像风格 · 50+ 成就 · WebGL 3D 场景 · 66 卷大师书卷',
    primaryCtaRu: 'Открыть Профиль и Конструктор Героя',
    primaryCtaEn: 'Open Profile & Hero Studio',
    primaryCtaZh: '打开个人主页与角色工坊',
    primaryTab: 'profile',
    highlights: [
      {
        id: 'gamification-avatar-studio',
        code: '04.1',
        category: 'gamification',
        titleRu: 'Свободный Конструктор Героев (7 стилей + DiceBear + Питомцы + Ауры)',
        titleEn: 'Free Hero Customization Studio (7 Styles + Pets + Auras + Titles)',
        titleZh: '自由英雄定制工坊（7 大画风 + 灵宠 + 光环 + 头衔）',
        summaryRu:
          'Открыты образы Давида, Ездры, Моисея, Эсфири, Руфи, Соломона, Илии, Деворы, Петра и Павла, 7 графических стилей, генератор уникальных черт лица, цвета волос и фона, спутники (Голубь мира, Агнец, Лев, Орёл) и сияющие ауры.',
        summaryEn:
          'Freely customize Biblical characters across 7 visual engines with custom seeds, hair/skin/backdrop palettes, companion pets (Dove, Lamb, Lion, Eagle), radiant auras, and honorary titles.',
        summaryZh: '开放大卫、以斯拉、摩西、以斯帖、路得、所罗门等形象，支持 7 种画风、发色肤色背景调节及和平鸽、羔羊、犹大狮等伙伴。',
        metricRu: '7 движков · Герои · Ауры · Питомцы · Титулы',
        metricEn: '7 engines · Heroes · Auras · Pets · Titles',
        metricZh: '7 种引擎 · 英雄 · 光环 · 宠物 · 头衔',
        actionLabelRu: 'Настроить героя в Профиле',
        actionLabelEn: 'Customize Hero in Profile',
        actionLabelZh: '前往定制角色',
        targetTab: 'profile',
      },
      {
        id: 'gamification-3d-sanctuary',
        code: '04.2',
        category: 'gamification',
        titleRu: 'Интерактивное 3D-Святилище (Three.js) с компаньонами и дарами',
        titleEn: 'Interactive Three.js 3D Sanctuary with Companions & Sacred Gifts',
        titleZh: 'Three.js 3D 互动圣所与圣经伙伴',
        summaryRu:
          'Трёхмерная сцена на главной странице с вращением камеры: Пастух Давид с золотой лирой, Книжник Ездра со свитком и Голубь мира, а также экипируемые 3D-дары (Оливковый венец, Свиток Псалмов, Золотая Менора, Звёзды Вифлеема).',
        summaryEn:
          'Interactive 3D WebGL scene featuring David the Shepherd, Ezra the Scribe, and the Dove of Peace, plus equippable 3D sanctuary artifacts.',
        summaryZh: '首页内置可旋转 3D 圣所场景：牧羊人大卫、文士以斯拉与和平鸽，以及橄榄冠冕、金灯台等 3D 圣物。',
        metricRu: 'Three.js · 3 компаньона · 4 3D-артефакта',
        metricEn: 'Three.js · 3 companions · 4 3D artifacts',
        metricZh: 'Three.js · 3 位伙伴 · 4 件 3D 圣物',
        actionLabelRu: 'Посмотреть 3D-сцену',
        actionLabelEn: 'View 3D Sanctuary',
        actionLabelZh: '查看 3D 圣所',
        targetTab: 'course',
      },
      {
        id: 'gamification-showcases',
        code: '04.3',
        category: 'gamification',
        titleRu: 'Свиток Мастера (66 книг), Атлас корней Стронга и Сезонные марафоны',
        titleEn: '66-Book Master Scroll, Strong’s Root Atlas & 30-Day Seasonal Marathons',
        titleZh: '66 卷大师印章、史特朗词根星图与 30 天赛季马拉松',
        summaryRu:
          'Интерактивная коллекция печатей всех 66 книг Ветхого и Нового Завета, светящаяся карта выученных еврейских и греческих корней, 30-дневный марафон и 50+ достижений от бронзовых до мифических.',
        summaryEn:
          'Collect seals for all 66 Bible books, illuminate Hebrew & Greek roots on the Strong’s Atlas, complete 30-day seasonal marathons, and claim 50+ achievements.',
        summaryZh: '收集全本 66 卷圣经印章、点亮希伯来与希腊词根星图、参与 30 天主题马拉松并解锁 50+ 项成就奖励。',
        metricRu: '66 печатей книг · Карта корней · 50+ наград',
        metricEn: '66 book seals · Root Atlas · 50+ achievements',
        metricZh: '66 枚书卷印章 · 词根星图 · 50+ 成就',
        actionLabelRu: 'Открыть достижения',
        actionLabelEn: 'View Achievements',
        actionLabelZh: '查看成就与收藏',
        targetTab: 'profile',
      },
    ],
  },
  {
    id: 'release-3-games',
    editionNumber: '05. Выпуск III',
    version: 'v2.8',
    periodRu: 'Тренажёр мозга (Scripture Brain Gym · 15 мини-игр)',
    periodEn: 'Scripture Brain Gym · 15 Multi-Domain Mini-Games',
    periodZh: '圣经大脑训练营 · 15 款多维迷你游戏',
    category: 'games',
    headlineRu: '15 интеллектуальных мини-игр по стихам Библии: от «Охотника за ударениями» и «Дуэли видов глагола» до «Блица 60 секунд»',
    headlineEn: '15 Scripture Mini-Games: From Stress Hunter and Verbal Aspect Duel to 60-Second Blitz & Survival Mode',
    headlineZh: '15 款圣经俄语益智游戏：从“重音猎人”、“动词体决斗”到“60 秒闪电战”',
    leadRu:
      'Каждая игра тренирует отдельный навык русского языка на живых библейских текстах: память, восприятие на слух, расстановку ударений, падежи, виды глагола (НСВ/СВ), правописание, корни слов и номера Стронга.',
    leadEn:
      'Every game targets a distinct Russian linguistic skill through Scripture: memory, listening comprehension, word stress, case endings, verbal aspect, spelling, root families, and Strong’s roots.',
    leadZh:
      '每款游戏均针对一项俄语核心能力设计：听力辨音、单词重音、格位词尾、完成体与未完成体、拼写、同根词族与史特朗词根。',
    keyStatsRu: '15 режимов игры · Ежедневный микс · 3 уровня сложности · Комбо и звёзды',
    keyStatsEn: '15 game modes · Daily Whole-Brain Mix · 3 difficulty tiers · Combo & stars',
    keyStatsZh: '15 种游戏模式 · 每日全脑训练 · 3 档难度 · 连击与星级评分',
    primaryCtaRu: 'Запустить Тренажёр мозга',
    primaryCtaEn: 'Launch Brain Gym',
    primaryCtaZh: '进入大脑训练营',
    primaryTab: 'games',
    highlights: [
      {
        id: 'games-15-modes',
        code: '05.1',
        category: 'games',
        titleRu: '15 уникальных игровых механик (Память, Слух, Грамматика, Скорость)',
        titleEn: '15 Distinct Gameplay Mechanics Across Memory, Audio, Grammar & Speed',
        titleZh: '涵盖记忆、听力、语法与速度的 15 种游戏机制',
        summaryRu:
          'Мозаика стиха, Аудио-эхо, Вспышка смысла, Пары памяти, Свиток с пропусками, Древо корней, Правописание книжника, Охотник за ударениями, Ловец слов, Контекстный детектив, Дуэль видов глагола, Аудио-диктант, Мастер Стронга, Блиц 60с и Выживание.',
        summaryEn:
          'Verse Mosaic, Audio Echo, Meaning Flash, Memory Pairs, Scroll Cloze, Root Tree, Scribe Spelling, Stress Hunter, Word Catcher, Context Detective, Aspect Duel, Audio Cloze, Strong’s Match, 60s Blitz, and 3-Life Survival.',
        summaryZh:
          '经文拼图、回声辨音、词义闪卡、记忆配对、卷轴填空、词根树、文士拼写、重音猎人、捕词达人、语境侦探、动词体决斗、听写填空、史特朗配对、60秒闪电战与生存模式。',
        metricRu: '15 игр · 6/8/10 раундов · Офлайн-генератор',
        metricEn: '15 games · 6/8/10 rounds · Offline generator',
        metricZh: '15 款游戏 · 6/8/10 轮次 · 离线题库生成',
        actionLabelRu: 'Играть сейчас',
        actionLabelEn: 'Play Now',
        actionLabelZh: '立即开始游戏',
        targetTab: 'games',
      },
    ],
  },
  {
    id: 'release-2-course',
    editionNumber: '06. Выпуск II',
    version: 'v2.0',
    periodRu: 'Путь изучения CEFR A0–C1, Лаборатория Кириллицы и SM-2+ SRS',
    periodEn: 'CEFR A0–C1 Course Path, Cyrillic Sound Lab & SM-2+ Spaced Repetition',
    periodZh: 'CEFR A0–C1 进阶课程路径、西里尔语音实验室与 SM-2+ 间隔复习',
    category: 'course',
    headlineRu: '28 тематических кругов от алфавита A0 до богословия C1, справочники грамматики, «Живые корни» и интервальные карточки с экспортом в Anki',
    headlineEn: '28 Thematic Circles from A0 Alphabet to C1 Theology, Grammar Guidebooks, Living Roots & Anki-Ready SM-2+ Flashcards',
    headlineZh: '从 A0 字母表到 C1 神学诗篇的 28 个主题单元、语法指南、词根树与支持 Anki 导出的 SM-2+ 闪卡',
    leadRu:
      'Пошаговая программа изучения русского языка через Писание: каждый из 28 кругов включает 3–5 уроков по 10 шагов, справочник «Русский прорыв», сундук благословений, а также модули «Манна дня», «Лаборатория звуков кириллицы», «Древо корней» и «Банк ошибок».',
    leadEn:
      'Structured Russian mastery through Scripture: 28 thematic circles with 10-step interactive lessons, Russian Breakthrough grammar guidebooks, Blessing Chests, Daily Manna, Cyrillic Sound Lab, Living Roots Explorer, and Mistake Bank.',
    leadZh:
      '循序渐进的圣经俄语课程：28 个主题圆环、每课 10 步互动练习、俄语语法突破指南、祝福宝箱、每日吗哪、西里尔发音实验室与错题本。',
    keyStatsRu: '28 кругов A0–C1 · 600+ стихов курса · SM-2+ SRS · Экспорт в Anki (.tsv)',
    keyStatsEn: '28 circles A0–C1 · 600+ course verses · SM-2+ SRS · Anki (.tsv) export',
    keyStatsZh: '28 个单元 A0–C1 · 600+ 课程经文 · SM-2+ 记忆算法 · Anki 导出',
    primaryCtaRu: 'Перейти к Пути изучения',
    primaryCtaEn: 'Open Learning Path',
    primaryCtaZh: '打开学习路径',
    primaryTab: 'course',
    highlights: [
      {
        id: 'course-cyrillic-roots',
        code: '06.1',
        category: 'course',
        titleRu: 'Лаборатория кириллицы, Тест уровня, Живые корни и Манна дня',
        titleEn: 'Cyrillic Sound Lab, Placement Test, Living Roots Lexicon & Daily Manna',
        titleZh: '西里尔发音实验室、水平测试、活词根词典与每日吗哪',
        summaryRu:
          'Разбор коварных букв-близнецов (В/Н/Р/С/У/Х), тренажёр сложных звуков (Ж/Ш/Щ/Ц/Ы/Ь/Ъ), дерево славянских корней (СВЕТ, МИР, БЛАГ, ДУХ, СЛОВ) и ежедневный стих с 60-секундным тестом.',
        summaryEn:
          'Decode Cyrillic look-alike letters (В/Н/Р/С/У/Х), practice tricky phonemes, explore Slavic root families, and complete the Daily Manna 60-second check.',
        summaryZh: '攻克西里尔易混字母 (В/Н/Р/С/У/Х)、发音难点训练、斯拉夫词根家族探索与每日吗哪 60 秒自测。',
        metricRu: '33 буквы · Семьи корней · 7-дневные маршруты',
        metricEn: '33 letters · Root families · 7-day journeys',
        metricZh: '33 个字母 · 词根家族 · 7 日主题灵修',
        actionLabelRu: 'Открыть Путь обучения',
        actionLabelEn: 'Go to Course Path',
        actionLabelZh: '前往学习路径',
        targetTab: 'course',
      },
    ],
  },
  {
    id: 'release-1-architecture',
    editionNumber: '07. Выпуск I и Архитектура',
    version: 'v1.0 → v4.5',
    periodRu: 'Озвучка Google — Russian, 3 языка интерфейса, Офлайн-PWA и Генеральная чистка',
    periodEn: 'Google — Russian Speech Engine, Trilingual UI, Offline PWA & Clean Architecture',
    periodZh: 'Google 俄语语音引擎、三语界面、离线 PWA 与架构优化',
    category: 'architecture',
    headlineRu: 'Чёткая встроенная озвучка Google — Russian, модульная локализация (RU / EN / ZH), фоновый синтезатор святилища и эталонная чистота кода',
    headlineEn: 'Crystal-Clear Built-In Google — Russian Speech, Modular RU/EN/ZH Localization, Web Audio Sanctuary Ambience & Zero Dead Code',
    headlineZh: '清晰内置 Google 俄语朗读、RU/EN/ZH 模块化三语界面、Web Audio 圣所环境音与零冗余代码架构',
    leadRu:
      'Приложение работает мгновенно и автономно: бесплатный движок озвучки Google — Russian с пословной караоке-подсветкой, процедурный Web Audio синтезатор атмосферы (Арфа Давида, Дождь, Святилище), 4 палитры чтения (Пергамент, Свиток, Изумруд, Синай), локальная база Dexie IndexedDB и облачная синхронизация Firebase.',
    leadEn:
      'Engineered for instant offline performance: built-in Google — Russian speech with word-by-word karaoke highlighting, procedural Web Audio ambient soundscapes, 4 reading palettes, Dexie IndexedDB persistence, and Firebase cloud sync.',
    leadZh:
      '极致流畅的离线优先架构：内置 Google 俄语语音与逐词卡拉 OK 高亮、Web Audio 程序化环境音（大卫竖琴、细雨、圣所）、4 种护眼配色、IndexedDB 本地存储与 Firebase 云同步。',
    keyStatsRu: 'RU / EN / ZH · Google Russian TTS · Web Audio Ambience · PWA + IndexedDB + Firebase',
    keyStatsEn: 'RU / EN / ZH · Google Russian TTS · Web Audio Ambience · PWA + IndexedDB + Firebase',
    keyStatsZh: '俄/英/中三语 · Google 俄语朗读 · Web Audio 环境音 · PWA 离线支持',
    primaryCtaRu: 'Открыть Настройки и Звук',
    primaryCtaEn: 'Open Settings & Audio',
    primaryCtaZh: '打开设置与语音',
    primaryTab: 'settings',
    highlights: [
      {
        id: 'arch-speech-clean',
        code: '07.1',
        category: 'architecture',
        titleRu: 'Единый стандарт озвучки Google — Russian и генеральная чистка кода',
        titleEn: 'Unified Google — Russian Voice Engine & Project-Wide Codebase Cleanup',
        titleZh: '统一 Google 俄语语音引擎与全项目代码精简',
        summaryRu:
          'Убраны все нестабильные внешние TTS-прокси, лишние пакеты и мёртвый код. Оставлены только быстрые, проверенные модули, 3 языка интерфейса (Русский, English, 中文) и 8 выверенных библейских корпусов.',
        summaryEn:
          'Removed legacy proxy workers, unused dependencies, and dead code. Streamlined around 3 UI languages (EN, RU, ZH), 8 verified Bible corpora, and rock-solid Google — Russian Web Speech synthesis.',
        summaryZh: '全面清理冗余依赖与旧版代理代码，专注于俄/英/中三语界面、8 部精选圣经语料与稳定的内置 Google 俄语语音。',
        metricRu: '0 лишних пакетов · Караоке-подсветка · Safari/Chrome',
        metricEn: 'Zero bloat · Karaoke word sync · Cross-browser',
        metricZh: '零冗余依赖 · 逐词高亮同步 · 全平台兼容',
        actionLabelRu: 'Проверить голос и настройки',
        actionLabelEn: 'Test Voice & Settings',
        actionLabelZh: '测试语音与设置',
        targetTab: 'settings',
      },
    ],
  },
];

const ALL_TIME_TIMELINE_POINTS: Array<{
  num: string;
  category: Exclude<UpdateCategory, 'all'>;
  ru: string;
  en: string;
  zh: string;
}> = [
  {
    num: '01',
    category: 'nlp',
    ru: 'Полная морфологическая разметка всех русских Библий (лемма, часть речи, падеж, род, число, вид глагола) в ru-nlp-index.json.gz',
    en: 'Full morphological tagging across Russian Bibles (lemma, POS, case, gender, number, aspect) in ru-nlp-index.json.gz',
    zh: '全俄语圣经词法标注（词元、词性、格、性、数、动词体）打包至 ru-nlp-index.json.gz',
  },
  {
    num: '02',
    category: 'nlp',
    ru: 'Автоматический слогоделитель и фонетическая транскрипция с учётом аканья (о → а) и оглушения согласных',
    en: 'Automated syllabification and phonetic transcription with vowel reduction (o → a) and consonant devoicing',
    zh: '自动音节划分与包含元音弱化 (o → a) 及辅音清化的真实发音转写',
  },
  {
    num: '03',
    category: 'nlp',
    ru: 'Нейросетевой классификатор сложности стихов (CEFR A0–C1) по частотности лексики и длине синтаксического дерева',
    en: 'Verse difficulty classifier (CEFR A0–C1) scored by corpus lexical frequency and syntactic complexity',
    zh: '基于语料词频与句法复杂度的经文难度分级器 (CEFR A0–C1)',
  },
  {
    num: '04',
    category: 'nlp',
    ru: 'Автогенератор однокоренных гнёзд по всей Библии (свет / светить / светильник / просвещение)',
    en: 'Automated Slavic root-family generator across all 66 books of Scripture',
    zh: '跨 66 卷圣经的俄语同根词族自动生成器',
  },
  {
    num: '05',
    category: 'nlp',
    ru: 'Детектор церковнославянизмов и архаизмов (SYNOD ↔ NRT/BTI) через пословное выравнивание стихов',
    en: 'Church Slavonic & archaism detector aligning Synodal words with modern NRT/BTI equivalents',
    zh: '通过经文对齐自动识别主教会议译本中的古斯拉夫语词汇并匹配现代俄语',
  },
  {
    num: '06',
    category: 'bible',
    ru: 'Выравнивание русских слов с номерами Стронга (H1–H8674 иврит WLCa / G1–G5624 греческий SBLGNT)',
    en: 'Word-level alignment connecting Russian words to Hebrew (WLCa) and Greek (SBLGNT) Strong’s numbers',
    zh: '俄语词汇与希伯来文 (WLCa) 及希腊文 (SBLGNT) 史特朗编号自动对齐',
  },
  {
    num: '07',
    category: 'bible',
    ru: 'Восстановление библейских имён Божьих (Яхве, Элохим, Адонай) и контекстных ударений RUAccent (3.19M словоформ)',
    en: 'Sacred Divine Names restoration and contextual RUAccent stress marks across 3.19M Russian wordforms',
    zh: '神圣尊名恢复与基于 RUAccent (319 万词形) 的全本上下文重音标注',
  },
  {
    num: '08',
    category: 'bible',
    ru: 'Элегантный парсер словарей Biblical Lexicon (Bolls API · RUSD / BDBT / Thayer) с карточками этимологии и деревом значений',
    en: 'Editorial parser for Biblical Lexicon (Bolls API · RUSD / BDBT / Thayer) with structured badges and sense hierarchy',
    zh: 'Biblical Lexicon 原文字典结构化精美卡片排版（原文、发音、词性、词源与释义树）',
  },
  {
    num: '09',
    category: 'bible',
    ru: 'Исправленный и расширенный Профи-режим (Pro Study): мгновенный клик по словам и вкладка «Переводы и темы» (Compare & Themes)',
    en: 'Enhanced Pro Study Workbench: instant word lookup and interactive Compare & Themes multi-translation tab',
    zh: '升级版专业研经工作台：任意词即点即查与“译本对比与主题”标签页',
  },
  {
    num: '10',
    category: 'nlp',
    ru: 'Автогенератор карточек «Омографы в контексте» (за́мок/замо́к, му́ка/мука́, до́ма/дома́, ду́хи/духи́)',
    en: 'Automated Contextual Homographs trainer built from verses where stress changes meaning',
    zh: '语境同形异音词练习卡自动生成器（重音改变词义对比）',
  },
  {
    num: '11',
    category: 'nlp',
    ru: 'Генератор параллельных смысловых пар (NRT vs SYNOD), умных дистракторов, Cloze-тестов и перекрёстных ссылок ВЗ↔НЗ',
    en: 'Generator for SYNOD vs NRT semantic pairs, smart quiz distractors, Cloze tests, and OT↔NT cross-references',
    zh: '译本风格差异对、智能干扰项、经文填空与旧新约交叉引用生成器',
  },
  {
    num: '12',
    category: 'map',
    ru: 'Интерактивный Библейский Атлас (Leaflet + Esri Topo) с маршрутами Патриархов, Исхода, Иисуса и Павла + Гео-викторина',
    en: 'Interactive Biblical Atlas (Leaflet + Esri Topo) with journeys of Patriarchs, Exodus, Jesus & Paul + Geo-Quiz',
    zh: '互动圣经地形图（含族长、出埃及、耶稣与保罗行程路线及地理问答）',
  },
  {
    num: '13',
    category: 'gamification',
    ru: 'Свободный Конструктор Героев: 7 стилей аватаров, открытые персонажи, одеяния, рамки, ауры, питомцы и титулы',
    en: 'Free Hero Studio: 7 avatar styles, unlocked Biblical heroes, robes, frames, auras, companion pets & titles',
    zh: '自由英雄定制工坊：7 种头像画风、开放角色、袍服、画框、光环、灵宠与头衔',
  },
  {
    num: '14',
    category: 'gamification',
    ru: 'Интерактивное 3D-Святилище (Three.js / WebGL): Давид, Ездра, Голубь мира и 4 священных 3D-артефакта',
    en: 'Interactive Three.js 3D Sanctuary on the Learn path with David, Ezra, Dove of Peace & 4 3D artifacts',
    zh: 'Three.js 3D 互动圣所：牧羊人大卫、文士以斯拉、和平鸽与 4 件 3D 圣物',
  },
  {
    num: '15',
    category: 'gamification',
    ru: 'Витрины коллекций: «Свиток Мастера (66 книг)», «Атлас корней Стронга», «Сезонные марафоны (30 дней)» и 50+ достижений',
    en: 'Collection showcases: 66-Book Master Scroll, Strong’s Root Atlas, 30-Day Seasonal Marathons & 50+ achievements',
    zh: '收藏展厅：66 卷大师书卷印章、史特朗词根星图、30 天赛季马拉松与 50+ 成就',
  },
  {
    num: '16',
    category: 'games',
    ru: 'Тренажёр мозга (Scripture Brain Gym): 15 мини-игр и Ежедневная комплексная тренировка на 3 уровнях сложности',
    en: 'Scripture Brain Gym: 15 distinct mini-games and Daily Whole-Brain Workout across 3 difficulty tiers',
    zh: '圣经大脑训练营：15 款俄语益智迷你游戏与每日全脑综合训练',
  },
  {
    num: '17',
    category: 'course',
    ru: '28 тематических кругов курса (CEFR A0–C1), справочники «Русский прорыв», Лаборатория кириллицы и «Живые корни»',
    en: '28 thematic course circles (CEFR A0–C1), Russian Breakthrough guidebooks, Cyrillic Sound Lab & Living Roots',
    zh: '28 个 CEFR A0–C1 课程单元、俄语语法突破指南、西里尔语音实验室与活词根词典',
  },
  {
    num: '18',
    category: 'course',
    ru: 'Умная колода интервального повторения SM-2+ SRS с экспортом в Anki (.tsv), Банк ошибок и Shadowing 2.0 с записью голоса',
    en: 'SM-2+ spaced repetition deck with Anki (.tsv) export, Mistake Bank & Shadowing Studio 2.0 voice recording',
    zh: '支持 Anki (.tsv) 导出的 SM-2+ 间隔复习卡组、错题本与跟读录音室 2.0',
  },
  {
    num: '19',
    category: 'architecture',
    ru: 'Модульная локализация на 3 языка (Русский, English, 中文) в JSON-словарях с Python-валидатором ключей audit_i18n.py',
    en: 'Modular 3-language UI localization (Russian, English, Chinese) in JSON dictionaries audited by audit_i18n.py',
    zh: '俄/英/中三语 JSON 模块化本地化与 audit_i18n.py 自动校验脚本',
  },
  {
    num: '20',
    category: 'architecture',
    ru: 'Единый пайплайн-валидатор ассетов (validate_and_manifest.py), криптографический manifest.json и генеральная чистка кода',
    en: 'Unified asset validator (validate_and_manifest.py), cryptographic manifest.json & complete dead-code cleanup',
    zh: '统一资产校验器 (validate_and_manifest.py)、manifest.json 哈希清单与全项目代码精简',
  },
  {
    num: '21',
    category: 'bible',
    ru: 'v4.6: Библия NIV и ESV с именем Yahweh, компактный мобильный дизайн, подпапки карточек, 962 слова курса 小苹果 и короткие коды обмена',
    en: 'v4.6: NIV & ESV Bibles with Yahweh restored, compact mobile layout, nested flashcard folders, 962-word Small Apple deck & short share codes',
    zh: 'v4.6：新增 NIV/ESV 译本（还原 Yahweh 圣名）、移动端紧凑排版、词卡多级文件夹、962 词内置课程与短码分享',
  },
];

export const UpdatesChronicleView: React.FC = () => {
  const {settings, updateSettings, setActiveTab, jumpToBibleChapter, notify} = useApp();
  const lang = settings.uiLang;

  const [viewMode, setViewMode] = useState<ViewMode>('chronicle');
  const [category, setCategory] = useState<UpdateCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [manifestVersion, setManifestVersion] = useState<string>('5408c617045d');
  const [manifestFiles, setManifestFiles] = useState<ManifestFileEntry[]>(DEFAULT_MANIFEST_FILES);

  useEffect(() => {
    let mounted = true;
    fetch('/data/manifest.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((raw: {version?: string; files?: Record<string, {hash: string; kb: number}>} | null) => {
        if (!mounted || !raw || !raw.files) return;
        if (raw.version) setManifestVersion(raw.version);
        setManifestFiles((prev) =>
          prev.map((item) => {
            const live = raw.files?.[item.name];
            return live ? {...item, hash: live.hash, kb: live.kb} : item;
          })
        );
      })
      .catch(() => {
        // Keep bundled fallback manifest stats
      });
    return () => {
      mounted = false;
    };
  }, []);

  const categories: Array<{
    id: UpdateCategory;
    labelRu: string;
    labelEn: string;
    labelZh: string;
  }> = [
    {id: 'all', labelRu: 'Все эпохи (20+)', labelEn: 'All Releases (20+)', labelZh: '全部更新 (20+)'},
    {id: 'nlp', labelRu: 'Python NLP и ИИ', labelEn: 'Python NLP & AI', labelZh: 'Python NLP 与算法'},
    {id: 'bible', labelRu: 'Библия и Профи-режим', labelEn: 'Bible & Pro Study', labelZh: '圣经与专业研经'},
    {id: 'map', labelRu: 'Карта и Атлас', labelEn: 'Map & Atlas', labelZh: '圣经地图集'},
    {id: 'gamification', labelRu: 'Герои, 3D и Награды', labelEn: 'Heroes, 3D & Rewards', labelZh: '角色、3D 与成就'},
    {id: 'games', labelRu: 'Тренажёр мозга (15 игр)', labelEn: 'Brain Gym (15 Games)', labelZh: '大脑训练 (15 游戏)'},
    {id: 'course', labelRu: 'Курс A0–C1 и SRS', labelEn: 'Course A0–C1 & SRS', labelZh: '课程 A0–C1 与复习'},
    {id: 'architecture', labelRu: 'Звук и Архитектура', labelEn: 'Audio & Architecture', labelZh: '语音与架构'},
  ];

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredReleases = useMemo(() => {
    return CHRONICLE_RELEASES.filter((rel) => {
      if (category !== 'all' && rel.category !== category) return false;
      if (!normalizedSearch) return true;
      const haystack = [
        rel.headlineRu,
        rel.headlineEn,
        rel.headlineZh,
        rel.leadRu,
        rel.leadEn,
        rel.periodRu,
        ...rel.highlights.flatMap((h) => [h.titleRu, h.titleEn, h.summaryRu, h.summaryEn]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [category, normalizedSearch]);

  const filteredTimelinePoints = useMemo(() => {
    return ALL_TIME_TIMELINE_POINTS.filter((pt) => {
      if (category !== 'all' && pt.category !== category) return false;
      if (!normalizedSearch) return true;
      const text = `${pt.ru} ${pt.en} ${pt.zh}`.toLowerCase();
      return text.includes(normalizedSearch);
    });
  }, [category, normalizedSearch]);

  const totalCompressedMb = useMemo(() => {
    const sumKb = manifestFiles.reduce((acc, f) => acc + f.kb, 0);
    return (sumKb / 1024).toFixed(2);
  }, [manifestFiles]);

  const handleFeatureAction = (item: {
    targetTab?: AppTab;
    bibleJump?: {book: number; chapter: number; verse: number; enableScholar?: boolean};
    mapPlaceId?: string;
    demoSpeechRu?: string;
  }) => {
    playTapSound();
    if (item.demoSpeechRu) {
      speakRussian(item.demoSpeechRu);
      notify(
        pickL(
          lang,
          `Playing Russian pronunciation: «${item.demoSpeechRu}»`,
          `Озвучка Google — Русский: «${item.demoSpeechRu}»`,
          `正在朗读俄语示范：「${item.demoSpeechRu}」`
        ),
        'success'
      );
      return;
    }
    if (item.bibleJump) {
      if (item.bibleJump.enableScholar) {
        updateSettings({scholarMode: true});
      }
      jumpToBibleChapter(item.bibleJump.book, item.bibleJump.chapter, item.bibleJump.verse);
      return;
    }
    if (item.mapPlaceId) {
      updateSettings({mapSelectedPlaceId: item.mapPlaceId});
      setActiveTab('map');
      return;
    }
    if (item.targetTab) {
      setActiveTab(item.targetTab);
    } else {
      setViewMode('manifest');
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Editorial Marquee Header */}
      <section className="surface-card p-5 sm:p-6 border border-[#E7DEC9] dark:border-[#27332C]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs tracking-wider uppercase text-[#6B766C] dark:text-[#98A69C] pb-3 border-b border-[#E7DEC9] dark:border-[#27332C]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-[#66BA93]" />
            <span>
              {pickL(
                lang,
                'SLOVO CHRONICLE · COMPLETE PRODUCT EVOLUTION',
                'ЛЕТОПИСЬ SLOVO · ПОЛНАЯ ИСТОРИЯ ОБНОВЛЕНИЙ ЗА ВСЁ ВРЕМЯ',
                'SLOVO 编年史 · 全站功能演进与更新总览'
              )}
            </span>
          </div>
          <div className="font-mono tabular-nums">
            {pickL(lang, 'Build', 'Сборка', '构建版本')} {manifestVersion} · v4.5
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-8 space-y-2">
            <h1
              className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#222B24] dark:text-[#F4EFE6] leading-tight"
              style={{textWrap: 'balance'}}
            >
              {pickL(
                lang,
                'From First Cyrillic Letters to a Complete Offline Biblical Linguistic Sanctuary',
                'От первых букв кириллицы до полной офлайн-экосистемы изучения русского языка через Библию',
                '从西里尔字母启蒙到全离线圣经俄语语言学圣所'
              )}
            </h1>
            <p className="text-sm text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed max-w-3xl">
              {pickL(
                lang,
                'Every tool, neural Python pipeline, dictionary parser, 3D companion, interactive map journey, and mini-game built across the entire history of SLOVO. Click any update below to launch and test it live.',
                'Всё, что появилось на сайте за всё время: 20 офлайн Python-алгоритмов и нейросетевой NLP-разбор, Профи-режим Стронга со словарями BDBT/RUSD, Библейский Атлас, 3D-Святилище, конструктор героев, 15 игр мозга и курс A0–C1.',
                '汇集 SLOVO 自诞生以来的全部创新：20 项 Python 离线 NLP 算法、史特朗专业研经台、圣经互动地形图、3D 圣所伙伴、英雄定制工坊、15 款大脑训练游戏与 CEFR A0–C1 课程体系。'
              )}
            </p>
          </div>

          {/* Interactive View Switcher */}
          <div className="lg:col-span-4 flex flex-col gap-1.5 p-3 rounded-2xl bg-[#FCF9F2] dark:bg-[#121614] border border-[#E7DEC9] dark:border-[#27332C]">
            <div className="grid grid-cols-1 gap-1" role="tablist" aria-label="Updates view mode">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'chronicle'}
                onClick={() => {
                  playTapSound();
                  setViewMode('chronicle');
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  viewMode === 'chronicle'
                    ? 'bg-[#2D6A4F] text-[#FFFDF8] shadow-sm'
                    : 'text-[#4F5B52] dark:text-[#B1BDB4] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>{pickL(lang, '7 Major Epochs (Chronicle)', '7 эпох обновлений (Летопись)', '7 大版本纪元（编年史）')}</span>
                </span>
                <span className="font-mono tabular-nums opacity-80">I–VII</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'atlas'}
                onClick={() => {
                  playTapSound();
                  setViewMode('atlas');
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  viewMode === 'atlas'
                    ? 'bg-[#2D6A4F] text-[#FFFDF8] shadow-sm'
                    : 'text-[#4F5B52] dark:text-[#B1BDB4] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{pickL(lang, '20 All-Time Pillars (Checklist)', '20 главных вех (Полный список)', '20 项核心里程碑（总览表）')}</span>
                </span>
                <span className="font-mono tabular-nums opacity-80">01–20</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'manifest'}
                onClick={() => {
                  playTapSound();
                  setViewMode('manifest');
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  viewMode === 'manifest'
                    ? 'bg-[#2D6A4F] text-[#FFFDF8] shadow-sm'
                    : 'text-[#4F5B52] dark:text-[#B1BDB4] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Database className="w-3.5 h-3.5 shrink-0" />
                  <span>{pickL(lang, 'Compiled .json.gz Manifest', 'Манифест .json.gz пакетов', '离线 .json.gz 资产清单')}</span>
                </span>
                <span className="font-mono tabular-nums opacity-80">{manifestFiles.length}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Quantitative Proof Strip */}
        <div className="mt-4 pt-4 border-t border-[#E7DEC9] dark:border-[#27332C] grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex items-baseline gap-2.5">
            <span className="font-serif text-xl font-bold tabular-nums text-[#2D6A4F] dark:text-[#66BA93] shrink-0">
              8 + 5
            </span>
            <span className="text-xs text-[#5C665E] dark:text-[#A4B2A8] truncate">
              {pickL(lang, 'Offline Bibles & NLP indexes', 'Офлайн-Библий и NLP-индексов', '离线圣经与 NLP 索引')}
            </span>
          </div>

          <div className="flex items-baseline gap-2.5">
            <span className="font-serif text-xl font-bold tabular-nums text-[#222B24] dark:text-[#F4EFE6] shrink-0">
              20 NLP
            </span>
            <span className="text-xs text-[#5C665E] dark:text-[#A4B2A8] truncate">
              {pickL(lang, 'Python build algorithms', 'Python-алгоритмов сборки', 'Python 离线构建算法')}
            </span>
          </div>

          <div className="flex items-baseline gap-2.5">
            <span className="font-serif text-xl font-bold tabular-nums text-[#C7791C] dark:text-[#E7AD56] shrink-0">
              28 · 15
            </span>
            <span className="text-xs text-[#5C665E] dark:text-[#A4B2A8] truncate">
              {pickL(lang, 'CEFR circles & Brain games', 'Кругов курса и мини-игр', '课程单元与益智游戏')}
            </span>
          </div>

          <div className="flex items-baseline gap-2.5">
            <span className="font-serif text-xl font-bold tabular-nums text-[#222B24] dark:text-[#F4EFE6] shrink-0">
              7 · 3D · 66
            </span>
            <span className="text-xs text-[#5C665E] dark:text-[#A4B2A8] truncate">
              {pickL(lang, 'Avatar styles, 3D & 66 books', 'Стилей героев, 3D и 66 книг', '头像画风、3D 与 66 卷印章')}
            </span>
          </div>
        </div>
      </section>

      {/* Search & Interactive Category Filter Bar */}
      <section className="surface-card p-4 sm:p-5 border border-[#E7DEC9] dark:border-[#27332C] space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B766C] dark:text-[#98A69C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickL(
                lang,
                'Search any feature, release, or technology (e.g. Strong, homographs, 3D, map, BDBT)...',
                'Поиск по всем обновлениям (например: Стронг, омографы, 3D, карта, BDBT, слогам, аватары)...',
                '搜索任意更新或功能（如：史特朗、同形异音、3D、地图、词典）...'
              )}
              aria-label="Search updates"
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#FCF9F2] dark:bg-[#121614] border border-[#E7DEC9] dark:border-[#2C3A32] text-sm focus:outline-none focus:border-[#2D6A4F]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg hover:bg-[#EFE7D4] dark:hover:bg-[#222C26] text-[#6B766C] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#6B766C] dark:text-[#98A69C] shrink-0">
            <Filter className="w-3.5 h-3.5" />
            <span className="tabular-nums">
              {viewMode === 'chronicle'
                ? pickL(
                    lang,
                    `Showing ${filteredReleases.length} of ${CHRONICLE_RELEASES.length} epochs`,
                    `Показано эпох: ${filteredReleases.length} из ${CHRONICLE_RELEASES.length}`,
                    `显示 ${filteredReleases.length} / ${CHRONICLE_RELEASES.length} 个纪元`
                  )
                : viewMode === 'atlas'
                ? pickL(
                    lang,
                    `Showing ${filteredTimelinePoints.length} of ${ALL_TIME_TIMELINE_POINTS.length} milestones`,
                    `Показано вех: ${filteredTimelinePoints.length} из ${ALL_TIME_TIMELINE_POINTS.length}`,
                    `显示 ${filteredTimelinePoints.length} / ${ALL_TIME_TIMELINE_POINTS.length} 项里程碑`
                  )
                : pickL(
                    lang,
                    `${manifestFiles.length} compiled assets (${totalCompressedMb} MB total)`,
                    `${manifestFiles.length} сжатых пакетов (всего ${totalCompressedMb} МБ)`,
                    `${manifestFiles.length} 个压缩资产包（共 ${totalCompressedMb} MB）`
                  )}
            </span>
          </div>
        </div>

        {/* Interactive Category Buttons */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter updates by category">
          {categories.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setCategory(cat.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#2D6A4F] text-[#FFFDF8] shadow-xs'
                    : 'bg-[#FCF9F2] dark:bg-[#121614] text-[#4F5B52] dark:text-[#B1BDB4] border border-[#E7DEC9] dark:border-[#27332C] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26]'
                }`}
              >
                {pickL(lang, cat.labelEn, cat.labelRu, cat.labelZh)}
              </button>
            );
          })}
        </div>
      </section>

      {/* VIEW 1: 7 CHRONICLE EPOCHS */}
      {viewMode === 'chronicle' && (
        <div className="space-y-8">
          {filteredReleases.length === 0 ? (
            <div className="surface-card p-10 text-center space-y-3">
              <p className="font-serif text-lg font-bold">
                {pickL(lang, 'No updates matched your search', 'По вашему запросу ничего не найдено', '未找到匹配的更新记录')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setSearchQuery('');
                }}
                className="btn-secondary text-xs"
              >
                {pickL(lang, 'Reset Filters', 'Сбросить фильтры', '重置筛选')}
              </button>
            </div>
          ) : (
            filteredReleases.map((release) => (
              <article
                key={release.id}
                className="surface-card p-6 sm:p-8 border border-[#E7DEC9] dark:border-[#27332C] space-y-6"
              >
                {/* Unboxed Clean Editorial Kicker */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E7DEC9] dark:border-[#27332C]">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B766C] dark:text-[#98A69C]">
                    <span className="font-mono font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                      {release.editionNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{release.version}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#222B24] dark:text-[#F4EFE6]">
                      {pickL(lang, release.periodEn, release.periodRu, release.periodZh)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleFeatureAction({
                        targetTab: release.primaryTab,
                        bibleJump: release.bibleJump,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#2D6A4F] hover:bg-[#23533D] text-[#FFFDF8] text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>{pickL(lang, release.primaryCtaEn, release.primaryCtaRu, release.primaryCtaZh)}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Release Headline & Narrative Lead */}
                <div className="space-y-3">
                  <h2
                    className="font-serif text-xl sm:text-2xl font-bold text-[#222B24] dark:text-[#F4EFE6] leading-snug"
                    style={{textWrap: 'balance'}}
                  >
                    {pickL(lang, release.headlineEn, release.headlineRu, release.headlineZh)}
                  </h2>
                  <p className="text-sm sm:text-base text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed max-w-4xl">
                    {pickL(lang, release.leadEn, release.leadRu, release.leadZh)}
                  </p>
                  <div className="text-xs text-[#6B766C] dark:text-[#98A69C] pt-1">
                    {pickL(lang, release.keyStatsEn, release.keyStatsRu, release.keyStatsZh)}
                  </div>
                </div>

                {/* Highlights Sub-Grid (Hairline dividers, no nested thick borders) */}
                <div className="pt-2 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {release.highlights.map((item) => (
                    <div
                      key={item.id}
                      className="p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#121614] border border-[#E7DEC9] dark:border-[#27332C] flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="text-xs text-[#6B766C] dark:text-[#98A69C] flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                            {item.code}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{pickL(lang, item.metricEn, item.metricRu, item.metricZh)}</span>
                        </div>
                        <h3 className="font-serif text-base font-bold text-[#222B24] dark:text-[#F4EFE6] leading-snug">
                          {pickL(lang, item.titleEn, item.titleRu, item.titleZh)}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#4F5B52] dark:text-[#B1BDB4] leading-relaxed">
                          {pickL(lang, item.summaryEn, item.summaryRu, item.summaryZh)}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#E7DEC9]/70 dark:border-[#27332C]">
                        <button
                          type="button"
                          onClick={() => handleFeatureAction(item)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          {item.demoSpeechRu ? (
                            <Volume2 className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>
                            {pickL(lang, item.actionLabelEn, item.actionLabelRu, item.actionLabelZh)}
                          </span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* VIEW 2: 20 ALL-TIME PILLARS CHECKLIST */}
      {viewMode === 'atlas' && (
        <section className="surface-card p-6 sm:p-8 border border-[#E7DEC9] dark:border-[#27332C] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E7DEC9] dark:border-[#27332C]">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold">
                {pickL(
                  lang,
                  '20 Architectural & Linguistic Pillars of SLOVO',
                  '20 главных архитектурных и лингвистических вех SLOVO',
                  'SLOVO 的 20 项核心语言学与架构里程碑'
                )}
              </h2>
              <p className="text-xs sm:text-sm text-[#6B766C] dark:text-[#98A69C] mt-1">
                {pickL(
                  lang,
                  'Complete index of major engineering and educational capabilities active in the current build.',
                  'Сводный реестр ключевых технологий, алгоритмов и учебных режимов, работающих на сайте.',
                  '当前版本已全面上线并验证的核心技术与教学模块总表。'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setViewMode('chronicle');
              }}
              className="btn-secondary text-xs whitespace-nowrap"
            >
              {pickL(lang, 'Back to Detailed Chronicle', 'К подробной летописи', '返回详细编年史')}
            </button>
          </div>

          <div className="divide-y divide-[#E7DEC9] dark:divide-[#27332C]">
            {filteredTimelinePoints.map((pt) => (
              <div
                key={pt.num}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-4">
                  <span className="font-mono text-sm font-bold tabular-nums text-[#2D6A4F] dark:text-[#66BA93] pt-0.5">
                    {pt.num}.
                  </span>
                  <p className="text-sm sm:text-base text-[#222B24] dark:text-[#F4EFE6] leading-relaxed">
                    {pickL(lang, pt.en, pt.ru, pt.zh)}
                  </p>
                </div>

                <div className="pl-8 sm:pl-0 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      if (pt.category === 'bible' || pt.category === 'nlp') {
                        updateSettings({scholarMode: true});
                        setActiveTab('reader');
                      } else if (pt.category === 'map') {
                        setActiveTab('map');
                      } else if (pt.category === 'games') {
                        setActiveTab('games');
                      } else if (pt.category === 'gamification') {
                        setActiveTab('profile');
                      } else if (pt.category === 'course') {
                        setActiveTab('course');
                      } else {
                        setActiveTab('settings');
                      }
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <span>{pickL(lang, 'Open Module', 'Открыть раздел', '打开模块')}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* VIEW 3: COMPILED .JSON.GZ ASSET MANIFEST */}
      {viewMode === 'manifest' && (
        <section className="surface-card p-6 sm:p-8 border border-[#E7DEC9] dark:border-[#27332C] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E7DEC9] dark:border-[#27332C]">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#6B766C] dark:text-[#98A69C]">
                <FileCheck2 className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
                <span>
                  {pickL(
                    lang,
                    'VERIFIED OFFLINE BUILD ARTIFACTS · PUBLIC/DATA/MANIFEST.JSON',
                    'ПРОВЕРЕННЫЕ ОФЛАЙН-АССЕТЫ СБОРКИ · PUBLIC/DATA/MANIFEST.JSON',
                    '经校验的离线构建资产包 · PUBLIC/DATA/MANIFEST.JSON'
                  )}
                </span>
              </div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold mt-1">
                {pickL(
                  lang,
                  'Precomputed Gzipped Corpora & Neural Indexes',
                  'Предвычисленные сжатые корпуса Писания и нейросетевые индексы (.json.gz)',
                  '预编译圣经语料库与神经网络语言学索引 (.json.gz)'
                )}
              </h2>
            </div>

            <div className="text-right font-mono text-xs tabular-nums text-[#6B766C] dark:text-[#98A69C]">
              <div>
                {pickL(lang, 'Manifest Hash:', 'Хэш сборки:', '清单哈希:')} {manifestVersion}
              </div>
              <div>
                {manifestFiles.length} {pickL(lang, 'packages', 'пакетов', '个包')} · {totalCompressedMb} MB
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#E7DEC9] dark:divide-[#27332C]">
            {manifestFiles.map((file) => (
              <div
                key={file.name}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#FCF9F2] dark:hover:bg-[#121614] transition-colors rounded-lg px-2"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-mono text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93] truncate">
                    {file.name}
                  </div>
                  <div className="text-xs sm:text-sm text-[#222B24] dark:text-[#F4EFE6]">
                    {pickL(lang, file.roleEn, file.roleRu, file.roleZh)}
                  </div>
                </div>
                <div className="flex items-center gap-3 font-mono text-xs tabular-nums text-[#6B766C] dark:text-[#98A69C] shrink-0">
                  <span>{file.kb.toFixed(1)} KB</span>
                  <span>·</span>
                  <span>{file.hash}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Navigation Footer Across All Core Sanctuaries */}
      <section className="surface-card p-6 border border-[#E7DEC9] dark:border-[#27332C] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-serif text-lg font-bold">
            {pickL(
              lang,
              'Jump Directly to Any SLOVO Sanctuary',
              'Мгновенный переход к любому разделу SLOVO',
              '立即前往任意 SLOVO 核心模块体验'
            )}
          </h3>
          <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
            {pickL(
              lang,
              'Every update documented above is live and ready for offline study.',
              'Все перечисленные выше обновления уже активны и работают офлайн.',
              '上述记录的所有功能均已激活并支持离线使用。'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveTab('course');
            }}
            className="btn-secondary text-xs whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{pickL(lang, 'Learn Path', 'Путь изучения', '学习路径')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              updateSettings({scholarMode: true});
              setActiveTab('reader');
            }}
            className="btn-secondary text-xs whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{pickL(lang, 'Bible & Pro Study', 'Библия и Профи-режим', '圣经与专业研经')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveTab('map');
            }}
            className="btn-secondary text-xs whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{pickL(lang, 'Biblical Atlas', 'Библейская Карта', '圣经地图')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveTab('games');
            }}
            className="btn-secondary text-xs whitespace-nowrap"
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>{pickL(lang, '15 Brain Games', '15 игр мозга', '15 款游戏')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveTab('profile');
            }}
            className="btn-secondary text-xs whitespace-nowrap"
          >
            <Award className="w-3.5 h-3.5" />
            <span>{pickL(lang, 'Hero & Achievements', 'Герой и Достижения', '角色与成就')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveTab('settings');
            }}
            className="btn-secondary text-xs whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{pickL(lang, 'Settings', 'Настройки', '设置')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setViewMode('manifest');
            }}
            className="btn-secondary text-xs whitespace-nowrap"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>{pickL(lang, 'NLP Manifest', 'NLP Манифест', 'NLP 清单')}</span>
          </button>
        </div>
      </section>
    </div>
  );
};
