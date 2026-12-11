import {BOOK_MAP} from '../data/books';
import {
  BIBLE_GENRES,
  BIBLE_TIMELINE_ERA_MAP,
  BibleBookContext,
  BibleGenreMeta,
  BibleTimelineEra,
  BookSectionArc,
  getBookContext,
  getBooksInEra,
} from '../data/bibleBookContext';
import {BibleMapPayload, BibleMapPlace} from '../services/bibleMapEngine';
import {unpackCoord} from '../services/offlineBibleEngine';
import {BibleVerseItem} from '../types';
import {applyStressToSentence, stripStress} from './russianLinguistics';

export type PassageModeId =
  | 'narrative'
  | 'dialogue'
  | 'prayer'
  | 'teaching'
  | 'prophecy'
  | 'law'
  | 'theology';

export interface PassageModeMeta {
  id: PassageModeId;
  labelRu: string;
  labelEn: string;
  labelZh: string;
}

export interface ChapterPersonCard {
  id: string;
  nameRu: string;
  nameStressed: string;
  nameEn: string;
  nameZh: string;
  kind: 'divine' | 'person' | 'group' | 'discovered';
  roleRu: string;
  roleEn: string;
  roleZh: string;
  bioRu: string;
  bioEn: string;
  bioZh: string;
  verses: number[];
  mentions: number;
}

export interface ChapterPlaceCard {
  id: string;
  nameRu: string;
  nameStressed: string;
  nameEn: string;
  nameZh: string;
  region: string;
  descRu: string;
  descEn: string;
  descZh: string;
  verses: number[];
  mentions: number;
  mapPlaceId: string;
}

export interface ChapterKeyword {
  word: string;
  stressed: string;
  count: number;
}

export interface ChapterBeat {
  index: number;
  startVerse: number;
  endVerse: number;
  anchorVerse: number;
  stageRu: string;
  stageEn: string;
  stageZh: string;
  cueRu: string;
  cueEn: string;
  cueZh: string;
  excerptRu: string;
  excerptParallel: string;
  peopleNamesRu: string[];
  placeNamesRu: string[];
}

export interface ChapterMotifHit {
  id: string;
  titleRu: string;
  titleEn: string;
  titleZh: string;
  insightRu: string;
  insightEn: string;
  insightZh: string;
  verses: number[];
  score: number;
}

export interface ChapterAnchorVerse {
  verse: number;
  textRu: string;
  textParallel: string;
  reasonRu: string;
  reasonEn: string;
  reasonZh: string;
}

export interface ChapterInsight {
  id: string;
  labelRu: string;
  labelEn: string;
  labelZh: string;
  textRu: string;
  textEn: string;
  textZh: string;
  verse?: number;
}

export interface ChapterBrief {
  happeningRu: string;
  happeningEn: string;
  happeningZh: string;
  whyWrittenRu: string;
  whyWrittenEn: string;
  whyWrittenZh: string;
  chapterInsights: ChapterInsight[];
  beats: ChapterBeat[];
  motifs: ChapterMotifHit[];
  anchorVerse: ChapterAnchorVerse | null;
}

export interface ChapterContextAnalysis {
  bookId: number;
  chapter: number;
  totalChapters: number;
  progressPct: number;
  verseCount: number;
  wordCount: number;
  readingMinutes: number;
  book: BibleBookContext;
  genre: BibleGenreMeta;
  era: BibleTimelineEra;
  contemporaryBookIds: number[];
  currentSection: BookSectionArc;
  currentSectionIndex: number;
  prevSection: BookSectionArc | null;
  nextSection: BookSectionArc | null;
  passageMode: PassageModeMeta;
  summaryRu: string;
  summaryEn: string;
  summaryZh: string;
  brief: ChapterBrief;
  people: ChapterPersonCard[];
  places: ChapterPlaceCard[];
  keywords: ChapterKeyword[];
}

export const PASSAGE_MODES: Record<PassageModeId, PassageModeMeta> = {
  narrative: {
    id: 'narrative',
    labelRu: 'Повествование и события',
    labelEn: 'Narrative & Action',
    labelZh: '叙事与事件',
  },
  dialogue: {
    id: 'dialogue',
    labelRu: 'Диалог и живая речь',
    labelEn: 'Dialogue & Speech',
    labelZh: '对话与讲论',
  },
  prayer: {
    id: 'prayer',
    labelRu: 'Молитва и поклонение',
    labelEn: 'Prayer & Worship',
    labelZh: '祷告与敬拜',
  },
  teaching: {
    id: 'teaching',
    labelRu: 'Наставление и притчи',
    labelEn: 'Teaching & Wisdom',
    labelZh: '教导与智慧',
  },
  prophecy: {
    id: 'prophecy',
    labelRu: 'Пророчество и видение',
    labelEn: 'Prophecy & Vision',
    labelZh: '先知与异象',
  },
  law: {
    id: 'law',
    labelRu: 'Заповеди и завет',
    labelEn: 'Law & Covenant',
    labelZh: '律法与圣约',
  },
  theology: {
    id: 'theology',
    labelRu: 'Богословское рассуждение',
    labelEn: 'Theological Reasoning',
    labelZh: '神学论述',
  },
};

interface KnownFigureSpec {
  id: string;
  testament?: 'OT' | 'NT';
  booksOnly?: number[];
  nameRu: string;
  nameStressed: string;
  nameEn: string;
  nameZh: string;
  kind: 'divine' | 'person' | 'group';
  roleRu: string;
  roleEn: string;
  roleZh: string;
  bioRu: string;
  bioEn: string;
  bioZh: string;
  ruPattern: RegExp;
  enPattern?: RegExp;
}

const CYR_LEFT = '(?<![А-Яа-яЁё])';
const CYR_RIGHT = '(?![А-Яа-яЁё])';

function compileCyrillicRegex(re: RegExp, flags = 'giu'): RegExp {
  const src = re.source
    .replace(/\\w/g, '[А-Яа-яЁё]')
    .replace(/^\\b/, CYR_LEFT)
    .replace(/\\b$/, CYR_RIGHT)
    .replace(/\\b(?=[а-яёА-ЯЁ(])/g, CYR_LEFT)
    .replace(/(?<=[а-яёА-ЯЁ)\]*+?])\\b/g, CYR_RIGHT);
  return new RegExp(src, flags);
}

const KNOWN_FIGURES: KnownFigureSpec[] = [
  {
    id: 'jesus',
    testament: 'NT',
    nameRu: 'Иисус Христос',
    nameStressed: 'Иису́с Христо́с',
    nameEn: 'Jesus Christ',
    nameZh: '耶稣基督',
    kind: 'divine',
    roleRu: 'Мессия и Сын Божий',
    roleEn: 'Messiah & Son of God',
    roleZh: '弥赛亚与神的儿子',
    bioRu: 'Центральная личность Нового Завета: Спаситель, Учитель из Назарета, распятый и воскресший Царь.',
    bioEn: 'Central figure of the New Testament—Savior, Teacher from Nazareth, crucified and risen King.',
    bioZh: '新约核心人物：拿撒勒的拉比、应许的弥赛亚、受难并复活的救主。',
    ruPattern: /\b(иисус[ауео]?м?|христ[ауое]?с?[ауео]?м?|месси[яюеи])\b/iu,
    enPattern: /\b(jesus|christ|messiah)\b/i,
  },
  {
    id: 'yahweh',
    nameRu: 'Яхве (Бог / Господь)',
    nameStressed: 'Я́хве (Бог / Госпо́дь)',
    nameEn: 'Yahweh (God / LORD)',
    nameZh: '雅伟（神 / 耶和华）',
    kind: 'divine',
    roleRu: 'Творец и Бог Завета',
    roleEn: 'Creator & Covenant God',
    roleZh: '造物主与立约之神',
    bioRu: 'Личное имя Бога Израиля («Я Есмь Сущий»), Творца неба и земли, верного Своим обетованиям.',
    bioEn: 'The covenant name of Israel’s God (“I AM”), Creator of heaven and earth, faithful to His promises.',
    bioZh: '以色列立约之神的圣名（自有永有者），天地万物的创造主与信实拯救者。',
    ruPattern: /\b(яхве|иегов[аыуе]|бог[ауеи]?м?|боже|господ[ьауеи]?м?|всевышн\w+|вседержител\w+)\b/iu,
    enPattern: /\b(yahweh|lord|god|almighty)\b/i,
  },
  {
    id: 'holy_spirit',
    nameRu: 'Дух Святой',
    nameStressed: 'Дух Свято́й',
    nameEn: 'Holy Spirit',
    nameZh: '圣灵',
    kind: 'divine',
    roleRu: 'Присутствие и сила Бога',
    roleEn: 'God’s Empowering Presence',
    roleZh: '神的同在与大能',
    bioRu: 'Живое присутствие Бога, дающее жизнь, пророческое вдохновение, утешение и обновление сердца.',
    bioEn: 'God’s active presence bringing creation to life, inspiring prophets, and renewing believers’ hearts.',
    bioZh: '神活泼的同在，赐下生命、感动先知、安慰并更新信徒的生命。',
    ruPattern: /\b(свят\w+\s+дух\w*|дух\w*\s+(свят\w+|божи\w+|господ\w+)|утешител\w+)\b/iu,
    enPattern: /\b(holy spirit|spirit of god|spirit of the lord)\b/i,
  },
  {
    id: 'adam',
    nameRu: 'Адам',
    nameStressed: 'Ада́м',
    nameEn: 'Adam',
    nameZh: '亚当',
    kind: 'person',
    roleRu: 'Первый человек',
    roleEn: 'First Human',
    roleZh: '人类始祖',
    bioRu: 'Первый человек, сотворённый по образу Божьему в Эдеме (ивр. «адам» — человек / земля).',
    bioEn: 'The first human formed in God’s image in Eden (Hebrew adam means “humanity / earth”).',
    bioZh: '神按自己形象在伊甸园造的第一个人（希伯来语意为“人类/泥土”）。',
    ruPattern: /\bадам[ауео]?м?\b/iu,
  },
  {
    id: 'eve',
    nameRu: 'Ева',
    nameStressed: 'Е́ва',
    nameEn: 'Eve',
    nameZh: '夏娃',
    kind: 'person',
    roleRu: 'Мать всех живущих',
    roleEn: 'Mother of All Living',
    roleZh: '众生之母',
    bioRu: 'Первая женщина, спутница Адама в Эдеме; её имя означает «жизнь».',
    bioEn: 'The first woman and partner to Adam in Eden; her name means “living.”',
    bioZh: '第一位女性，亚当的伴侣，名字意为“生命”。',
    ruPattern: /\bев[аыуеой]+\b/iu,
  },
  {
    id: 'noah',
    nameRu: 'Ной',
    nameStressed: 'Ной',
    nameEn: 'Noah',
    nameZh: '挪亚',
    kind: 'person',
    roleRu: 'Праведник и строитель ковчега',
    roleEn: 'Builder of the Ark',
    roleZh: '义人与方舟建造者',
    bioRu: 'Праведник, построивший ковчег по слову Бога; после потопа Бог заключил с ним завет радуги.',
    bioEn: 'Righteous man who built the ark in obedience; God sealed the rainbow covenant with his family.',
    bioZh: '顺服神建造方舟的义人，洪水后神与他立下彩虹之约。',
    ruPattern: /\bно[йяюеё][м]?\b/iu,
  },
  {
    id: 'abraham',
    nameRu: 'Авраам (Аврам)',
    nameStressed: 'Авраа́м',
    nameEn: 'Abraham (Abram)',
    nameZh: '亚伯拉罕（亚伯兰）',
    kind: 'person',
    roleRu: 'Отец веры и завета',
    roleEn: 'Patriarch & Father of Faith',
    roleZh: '信心之父与立约族长',
    bioRu: 'Призван Богом из Ура в Ханаан; через его род Бог обещал благословить все народы земли.',
    bioEn: 'Called from Ur to Canaan; God promised to bless all families of the earth through his descendants.',
    bioZh: '蒙神呼召离开吾珥前往迦南，神应许万族要因他的后裔得福。',
    ruPattern: /\bавраа?м[ауео]?м?\b/iu,
  },
  {
    id: 'sarah',
    nameRu: 'Сарра (Сара)',
    nameStressed: 'Са́рра',
    nameEn: 'Sarah (Sarai)',
    nameZh: '撒拉（撒莱）',
    kind: 'person',
    roleRu: 'Жена Авраама, мать Исаака',
    roleEn: 'Matriarch, Wife of Abraham',
    roleZh: '亚伯拉罕之妻、以撒之母',
    bioRu: 'Мать обещанного сына Исаака в преклонном возрасте — знак того, что для Бога нет невозможного.',
    bioEn: 'Bore Isaac, the child of promise, in old age—a sign that nothing is too hard for God.',
    bioZh: '年迈时生下应许之子以撒，见证神凡事都能。',
    ruPattern: /\bсарр?[аыуеой]+\b/iu,
  },
  {
    id: 'isaac',
    nameRu: 'Исаак',
    nameStressed: 'Исаа́к',
    nameEn: 'Isaac',
    nameZh: '以撒',
    kind: 'person',
    roleRu: 'Сын обетования',
    roleEn: 'Son of Promise',
    roleZh: '应许之子',
    bioRu: 'Сын Авраама и Сарры (имя значит «смех»), наследник завета и отец Иакова и Исава.',
    bioEn: 'Son of Abraham and Sarah (meaning “laughter”), heir of the covenant and father of Jacob and Esau.',
    bioZh: '亚伯拉罕与撒拉的儿子（意为“欢笑”），圣约继承人，雅各与以扫之父。',
    ruPattern: /\bисаак[ауео]?м?\b/iu,
  },
  {
    id: 'jacob_ot',
    testament: 'OT',
    nameRu: 'Иаков (Израиль)',
    nameStressed: 'Иа́ков',
    nameEn: 'Jacob (Israel)',
    nameZh: '雅各（以色列）',
    kind: 'person',
    roleRu: 'Патриарх, отец 12 колен',
    roleEn: 'Patriarch of Twelve Tribes',
    roleZh: '十二支派之父',
    bioRu: 'Внук Авраама, после борьбы с Богом получил имя Израиль; от его двенадцати сыновей произошёл народ.',
    bioEn: 'Grandson of Abraham renamed Israel after wrestling with God; father of the twelve tribes.',
    bioZh: '亚伯拉罕之孙，与神摔跤后改名以色列，其十二子成为以色列十二支派先祖。',
    ruPattern: /\bиаков[ауео]?м?\b/iu,
  },
  {
    id: 'joseph_ot',
    testament: 'OT',
    nameRu: 'Иосиф',
    nameStressed: 'Ио́сиф',
    nameEn: 'Joseph (Son of Jacob)',
    nameZh: '约瑟（雅各之子）',
    kind: 'person',
    roleRu: 'Сын Иакова, правитель Египта',
    roleEn: 'Son of Jacob, Vizier of Egypt',
    roleZh: '雅各之子、埃及宰相',
    bioRu: 'Продан братьями в рабство, но возвышен в Египте, чтобы спасти семью и народы во время голода.',
    bioEn: 'Sold into slavery by his brothers yet raised to rule Egypt and save his family from famine.',
    bioZh: '被兄长卖往埃及为奴，却蒙神高升为宰相，在饥荒中保全家族。',
    ruPattern: /\bиосиф[ауео]?м?\b/iu,
  },
  {
    id: 'moses',
    nameRu: 'Моисей',
    nameStressed: 'Моисе́й',
    nameEn: 'Moses',
    nameZh: '摩西',
    kind: 'person',
    roleRu: 'Пророк и законодатель',
    roleEn: 'Prophet & Lawgiver',
    roleZh: '先知与律法颁布者',
    bioRu: 'Вывел Израиль из Египта, принял Закон на горе Синай и вёл народ через пустыню 40 лет.',
    bioEn: 'Led Israel out of Egypt, received the Law at Mount Sinai, and shepherded the nation for 40 years.',
    bioZh: '带领以色列人出埃及，在西奈山领受律法，牧养百姓在旷野行走四十年。',
    ruPattern: /\bмоисе[йяюеё][м]?\b/iu,
  },
  {
    id: 'aaron',
    nameRu: 'Аарон',
    nameStressed: 'Ааро́н',
    nameEn: 'Aaron',
    nameZh: '亚伦',
    kind: 'person',
    roleRu: 'Первый первосвященник',
    roleEn: 'First High Priest',
    roleZh: '首任大祭司',
    bioRu: 'Старший брат Моисея, помощник перед фараоном и родоначальник священства Израиля.',
    bioEn: 'Older brother of Moses, spokesman before Pharaoh, and Israel’s first high priest.',
    bioZh: '摩西的兄长，在法老面前代摩西发言，并成为以色列首位大祭司。',
    ruPattern: /\bаарон[ауео]?м?\b/iu,
  },
  {
    id: 'pharaoh',
    nameRu: 'Фараон',
    nameStressed: 'Фарао́н',
    nameEn: 'Pharaoh',
    nameZh: '法老',
    kind: 'person',
    roleRu: 'Правитель Египта',
    roleEn: 'Ruler of Egypt',
    roleZh: '埃及君王',
    bioRu: 'Титул царей древнего Египта; в Исходе — символ земной власти, противостоящей Божьему освобождению.',
    bioEn: 'Title of ancient Egypt’s monarchs; in Exodus, the earthly power resisting God’s deliverance.',
    bioZh: '古埃及君王称号；在出埃及记中代表抗拒神拯救旨意的地上强权。',
    ruPattern: /\bфараон[ауео]?м?\b/iu,
  },
  {
    id: 'joshua',
    testament: 'OT',
    nameRu: 'Иисус Навин',
    nameStressed: 'Иису́с Нави́н',
    nameEn: 'Joshua',
    nameZh: '约书亚',
    kind: 'person',
    roleRu: 'Преемник Моисея',
    roleEn: 'Successor of Moses',
    roleZh: '摩西接班人',
    bioRu: 'Верный разведчик и полководец, введший Израиль через Иордан в землю обетованную.',
    bioEn: 'Faithful spy and leader who brought Israel across the Jordan into the Promised Land.',
    bioZh: '忠心探子与军事领袖，率领以色列民渡过约旦河承受应许之地。',
    ruPattern: /\b(иисус[ауео]?м?\s+навин\w*|навин[ауео]?м?|\bиисус[ауео]?м?)\b/iu,
  },
  {
    id: 'samuel',
    nameRu: 'Самуил',
    nameStressed: 'Самуи́л',
    nameEn: 'Samuel',
    nameZh: '撒母耳',
    kind: 'person',
    roleRu: 'Последний судья и пророк',
    roleEn: 'Last Judge & Prophet',
    roleZh: '末代士师与先知',
    bioRu: 'Посвящён Богу матерью Анной; помазал на царство Саула, а затем Давида.',
    bioEn: 'Dedicated to God by his mother Hannah; anointed both Saul and David as kings.',
    bioZh: '自幼由母亲哈拿奉献给神，先后膏立扫罗和大卫作以色列王。',
    ruPattern: /\bсамуил[ауео]?м?\b/iu,
  },
  {
    id: 'saul_king',
    testament: 'OT',
    nameRu: 'Царь Саул',
    nameStressed: 'Сау́л',
    nameEn: 'King Saul',
    nameZh: '扫罗王',
    kind: 'person',
    roleRu: 'Первый царь Израиля',
    roleEn: 'First King of Israel',
    roleZh: '以色列第一位君王',
    bioRu: 'Первый царь из колена Вениамина; начал достойно, но потерял царство из-за непослушания и ревности к Давиду.',
    bioEn: 'Israel’s first king from Benjamin; started well but lost the throne through disobedience and jealousy.',
    bioZh: '便雅悯支派的首任君王，起初蒙恩，后因违命与嫉妒大卫而失去王位。',
    ruPattern: /\bсаул[ауео]?м?\b/iu,
  },
  {
    id: 'david',
    nameRu: 'Давид',
    nameStressed: 'Дави́д',
    nameEn: 'King David',
    nameZh: '大卫王',
    kind: 'person',
    roleRu: 'Царь и псалмопевец',
    roleEn: 'King & Psalmist',
    roleZh: '以色列君王与诗人',
    bioRu: 'Пастух из Вифлеема, ставший величайшим царём Израиля; с его домом Бог заключил вечный завет о Мессии.',
    bioEn: 'Shepherd from Bethlehem who became Israel’s greatest king and ancestor of the promised Messiah.',
    bioZh: '伯利恒牧童成长为以色列最伟大的君王，神与他立约建立永恒国度。',
    ruPattern: /\bдавид[ауео]?м?\b/iu,
  },
  {
    id: 'solomon',
    nameRu: 'Соломон',
    nameStressed: 'Соломо́н',
    nameEn: 'King Solomon',
    nameZh: '所罗门王',
    kind: 'person',
    roleRu: 'Мудрый царь, строитель Храма',
    roleEn: 'Wise King & Temple Builder',
    roleZh: '智慧君王与圣殿建造者',
    bioRu: 'Сын Давида, прославленный мудростью и постройкой Первого Храма в Иерусалиме.',
    bioEn: 'Son of David famed for divine wisdom, Proverbs, and building the First Temple in Jerusalem.',
    bioZh: '大卫之子，以神赐智慧、箴言书及建造耶路撒冷第一圣殿闻名。',
    ruPattern: /\bсоломон[ауео]?м?\b/iu,
  },
  {
    id: 'elijah',
    nameRu: 'Пророк Илия',
    nameStressed: 'Илия́',
    nameEn: 'Prophet Elijah',
    nameZh: '先知以利亚',
    kind: 'person',
    roleRu: 'Великий пророк огня',
    roleEn: 'Prophet of Israel',
    roleZh: '北国大先知',
    bioRu: 'Смело противостоял культу Ваала на горе Кармил; взят на небо в огненной колеснице.',
    bioEn: 'Boldly confronted Baal worship on Mount Carmel and was taken to heaven in a whirlwind.',
    bioZh: '在迦密山勇敢对抗巴力敬拜，后来乘火车火马升天。',
    ruPattern: /\bили[яиюей][й]?\b/iu,
  },
  {
    id: 'elisha',
    nameRu: 'Пророк Елисей',
    nameStressed: 'Елисе́й',
    nameEn: 'Prophet Elisha',
    nameZh: '先知以利沙',
    kind: 'person',
    roleRu: 'Преемник Илии',
    roleEn: 'Successor of Elijah',
    roleZh: '以利亚的接班人',
    bioRu: 'Ученик Илии, через которого Бог совершил множество чудес исцеления и заботы о простых людях.',
    bioEn: 'Elijah’s apprentice through whom God performed numerous miracles of healing and provision.',
    bioZh: '承接以利亚加倍灵感的先知，行了许多医治与供应的神迹。',
    ruPattern: /\bелисе[йяюеё][м]?\b/iu,
  },
  {
    id: 'isaiah',
    nameRu: 'Пророк Исаия',
    nameStressed: 'Иса́ия',
    nameEn: 'Prophet Isaiah',
    nameZh: '先知以赛亚',
    kind: 'person',
    roleRu: 'Пророк Иерусалима',
    roleEn: 'Prophet of Jerusalem',
    roleZh: '耶路撒冷先知',
    bioRu: 'Служил при царях Иудеи; оставил самые яркие ветхозаветные пророчества о Мессии.',
    bioEn: 'Ministered to Judah’s kings and delivered the clearest Old Testament prophecies of the Messiah.',
    bioZh: '在犹大四王时期服事，留下最丰富的弥赛亚预言。',
    ruPattern: /\bисаи[яиюе][мй]?\b/iu,
  },
  {
    id: 'jeremiah',
    nameRu: 'Пророк Иеремия',
    nameStressed: 'Иереми́я',
    nameEn: 'Prophet Jeremiah',
    nameZh: '先知耶利米',
    kind: 'person',
    roleRu: '«Плачущий пророк»',
    roleEn: 'The Weeping Prophet',
    roleZh: '流泪先知',
    bioRu: 'Предупреждал Иерусалим о плене Вавилона и возвестил Новый Завет, написанный в сердце.',
    bioEn: 'Warned Jerusalem of Babylonian exile and proclaimed the coming New Covenant written on the heart.',
    bioZh: '警告耶路撒冷将遭巴比伦掳掠，并宣告心版上的新约。',
    ruPattern: /\bиереми[яиюе][мй]?\b/iu,
  },
  {
    id: 'daniel',
    nameRu: 'Даниил',
    nameStressed: 'Дании́л',
    nameEn: 'Daniel',
    nameZh: '但以理',
    kind: 'person',
    roleRu: 'Пророк и советник в Вавилоне',
    roleEn: 'Prophet in Babylon',
    roleZh: '巴比伦时期的先知与大臣',
    bioRu: 'Сохранил верность Богу при дворах Вавилона и Персии; получил видения о вечном Царстве.',
    bioEn: 'Remained faithful in Babylonian and Persian courts and received visions of God’s eternal Kingdom.',
    bioZh: '在巴比伦与波斯朝廷持守忠心，领受关于神永恒国度的异象。',
    ruPattern: /\bданиил[ауео]?м?\b/iu,
  },
  {
    id: 'job',
    nameRu: 'Иов',
    nameStressed: 'И́ов',
    nameEn: 'Job',
    nameZh: '约伯',
    kind: 'person',
    roleRu: 'Праведник в испытаниях',
    roleEn: 'Righteous Sufferer',
    roleZh: '受苦的义人',
    bioRu: 'Человек из земли Уц, сохранивший живые отношения с Богом несмотря на потерю всего.',
    bioEn: 'A blameless man from Uz who wrestled honestly with God and held fast through devastating loss.',
    bioZh: '乌斯地的完全正直人，在失去一切后仍诚实面向神并蒙恢复。',
    ruPattern: /\bиов[ауео]?м?\b/iu,
  },
  {
    id: 'ruth',
    nameRu: 'Руфь',
    nameStressed: 'Руфь',
    nameEn: 'Ruth',
    nameZh: '路得',
    kind: 'person',
    roleRu: 'Моавитянка, прабабушка Давида',
    roleEn: 'Moabite Ancestor of David',
    roleZh: '摩押女子、大卫的曾祖母',
    bioRu: 'Проявила преданность свекрови Ноемини и Богу Израиля; вошла в родословную царя Давида и Христа.',
    bioEn: 'Showed steadfast loyalty to Naomi and Israel’s God, entering the lineage of David and Jesus.',
    bioZh: '忠心跟随婆母拿俄米归向以色列的神，进入大卫与耶稣的家谱。',
    ruPattern: /\bруф[ьию]\b/iu,
  },
  {
    id: 'esther',
    nameRu: 'Царица Есфирь',
    nameStressed: 'Есфи́рь',
    nameEn: 'Queen Esther',
    nameZh: '王后以斯帖',
    kind: 'person',
    roleRu: 'Спасительница народа в Персии',
    roleEn: 'Queen in Persia',
    roleZh: '波斯王后',
    bioRu: 'Рискнула жизнью перед царём Артаксерксом, чтобы спасти еврейский народ от замысла Амана.',
    bioEn: 'Risked her life before the Persian king to rescue the Jewish people from Haman’s decree.',
    bioZh: '冒死进见波斯王，拯救犹太民族脱离哈曼灭族的阴谋。',
    ruPattern: /\bесфир[ьию]\b/iu,
  },
  {
    id: 'john_baptist',
    testament: 'NT',
    nameRu: 'Иоанн Креститель',
    nameStressed: 'Иоа́нн Крести́тель',
    nameEn: 'John the Baptist',
    nameZh: '施洗约翰',
    kind: 'person',
    roleRu: 'Предтеча Мессии',
    roleEn: 'Forerunner of Jesus',
    roleZh: '基督的开路先锋',
    bioRu: 'Проповедовал покаяние и крестил у реки Иордан, указывая на Иисуса как Агнца Божьего.',
    bioEn: 'Preached repentance at the Jordan River and pointed Israel to Jesus as the Lamb of God.',
    bioZh: '在约旦河宣讲悔改的洗礼，指证耶稣是神的羔羊。',
    ruPattern: /\bиоанн[ауео]?м?\s+крестител\w*|\bкрестител[ьяюем]\b/iu,
  },
  {
    id: 'mary',
    testament: 'NT',
    nameRu: 'Мария',
    nameStressed: 'Мари́я',
    nameEn: 'Mary',
    nameZh: '马利亚',
    kind: 'person',
    roleRu: 'Мать Иисуса / ученица',
    roleEn: 'Mother of Jesus / Disciple',
    roleZh: '耶稣之母 / 女门徒',
    bioRu: 'Имя нескольких ключевых женщин Евангелий: Марии из Назарета (матери Иисуса), Марии из Вифании и Марии Магдалины.',
    bioEn: 'Name of pivotal Gospel women—Mary of Nazareth (Jesus’s mother), Mary of Bethany, and Mary Magdalene.',
    bioZh: '福音书中数位重要女性之名：拿撒勒的马利亚、伯大尼的马利亚及抹大拉的马利亚。',
    ruPattern: /\bмари[яиюей][й]?\b/iu,
  },
  {
    id: 'joseph_nt',
    testament: 'NT',
    nameRu: 'Иосиф',
    nameStressed: 'Ио́сиф',
    nameEn: 'Joseph',
    nameZh: '约瑟',
    kind: 'person',
    roleRu: 'Праведный муж Марии / из Аримафеи',
    roleEn: 'Husband of Mary / of Arimathea',
    roleZh: '马利亚之夫 / 亚利马太的约瑟',
    bioRu: 'В Евангелиях — земной отец Иисуса из Назарета (потомок Давида) или Иосиф Аримафейский, похоронивший Иисуса.',
    bioEn: 'In the Gospels, Jesus’s earthly father from Nazareth (of David’s line) or Joseph of Arimathea.',
    bioZh: '新约中多指拿撒勒的义人约瑟（耶稣养父），或安葬耶稣的亚利马太人约瑟。',
    ruPattern: /\bиосиф[ауео]?м?\b/iu,
  },
  {
    id: 'peter',
    testament: 'NT',
    nameRu: 'Пётр (Симон / Кифа)',
    nameStressed: 'Пётр',
    nameEn: 'Peter (Simon / Cephas)',
    nameZh: '彼得（西门 / 矶法）',
    kind: 'person',
    roleRu: 'Апостол и лидер Двенадцати',
    roleEn: 'Apostle & Leader of the Twelve',
    roleZh: '使徒与十二门徒之首',
    bioRu: 'Рыбак из Галилеи, первый исповедал Иисуса Христом; после отречения восстановлен и стал столпом ранней Церкви.',
    bioEn: 'Galilean fisherman who confessed Jesus as Messiah, was restored after denial, and led the early Church.',
    bioZh: '加利利渔夫，率先认信耶稣为基督；跌倒后蒙主坚固，成为早期教会柱石。',
    ruPattern: /\b(пётр|петр[ауео]?м?|симон[ауео]?м?|киф[аыуеой]+)\b/iu,
  },
  {
    id: 'john_apostle',
    testament: 'NT',
    nameRu: 'Апостол Иоанн',
    nameStressed: 'Иоа́нн',
    nameEn: 'John (Apostle / Baptist)',
    nameZh: '约翰',
    kind: 'person',
    roleRu: 'Апостол (или Предтеча)',
    roleEn: 'Apostle / Witness',
    roleZh: '使徒 / 见证人',
    bioRu: 'В Евангелиях и посланиях — «возлюбленный ученик» Иисуса (автор Евангелия и Откровения) либо Иоанн Креститель.',
    bioEn: 'Either the “beloved disciple” who authored John and Revelation, or John the Baptist in early Gospel scenes.',
    bioZh: '新约中指“主所爱的门徒”使徒约翰，或为主预备道路的施洗约翰。',
    ruPattern: /\bиоанн[ауео]?м?\b/iu,
  },
  {
    id: 'james_nt',
    testament: 'NT',
    nameRu: 'Иаков',
    nameStressed: 'Иа́ков',
    nameEn: 'James',
    nameZh: '雅各',
    kind: 'person',
    roleRu: 'Апостол / глава Иерусалимской церкви',
    roleEn: 'Apostle / Jerusalem Leader',
    roleZh: '使徒 / 耶路撒冷教会领袖',
    bioRu: 'Сын Зеведеев (брат Иоанна) либо Иаков, брат Господень — лидер Иерусалимской общины и автор Послания Иакова.',
    bioEn: 'Either James son of Zebedee (brother of John) or James the brother of Jesus, leader of the Jerusalem church.',
    bioZh: '西庇太之子使徒雅各，或耶路撒冷教会领袖、雅各书作者（主的兄弟雅各）。',
    ruPattern: /\bиаков[ауео]?м?\b/iu,
  },
  {
    id: 'paul',
    testament: 'NT',
    nameRu: 'Апостол Павел (Савл)',
    nameStressed: 'Па́вел',
    nameEn: 'Paul (Saul of Tarsus)',
    nameZh: '使徒保罗（扫罗）',
    kind: 'person',
    roleRu: 'Апостол язычников',
    roleEn: 'Apostle to the Gentiles',
    roleZh: '外邦人的使徒',
    bioRu: 'Бывший гонитель из Тарса, встретивший воскресшего Христа по дороге в Дамаск; основал церкви по всему Средиземноморью.',
    bioEn: 'Former persecutor from Tarsus met by the risen Christ on the Damascus road; planted churches across the Roman world.',
    bioZh: '原在大马士革路上逼迫教会的扫罗，遇见复活主后成为外邦使徒并撰写多卷新约书信。',
    ruPattern: /\b(павел|павл[ауео]?м?|савл[ауео]?м?)\b/iu,
  },
  {
    id: 'pilate',
    testament: 'NT',
    nameRu: 'Понтий Пилат',
    nameStressed: 'Пила́т',
    nameEn: 'Pontius Pilate',
    nameZh: '本丢·彼拉多',
    kind: 'person',
    roleRu: 'Римский префект Иудеи',
    roleEn: 'Roman Governor of Judea',
    roleZh: '罗马驻犹太总督',
    bioRu: 'Римский наместник (26–36 н.э.), который трижды признал невиновность Иисуса, но уступил давлению толпы.',
    bioEn: 'Roman governor (AD 26–36) who declared Jesus innocent yet yielded to political pressure to crucify Him.',
    bioZh: '公元26–36年罗马驻犹太总督，明知耶稣无罪却在政治压力下判处钉十字架。',
    ruPattern: /\bпилат[ауео]?м?\b/iu,
  },
  {
    id: 'herod',
    testament: 'NT',
    nameRu: 'Ирод',
    nameStressed: 'И́род',
    nameEn: 'Herod',
    nameZh: '希律',
    kind: 'person',
    roleRu: 'Правитель Иудеи / Галилеи',
    roleEn: 'Herodian Ruler',
    roleZh: '希律王朝统治者',
    bioRu: 'Династия вассальных царей Рима: Ирод Великий (Рождество), Ирод Антипа (Галилея) и Ирод Агриппа (Деяния).',
    bioEn: 'Rome’s client-king dynasty: Herod the Great (Nativity), Herod Antipas (Galilee), and Herod Agrippa (Acts).',
    bioZh: '罗马扶植的希律家族统治者：大希律、分封王希律安提帕及亚基帕王。',
    ruPattern: /\bирод[ауео]?м?\b/iu,
  },
  {
    id: 'judas',
    testament: 'NT',
    nameRu: 'Иуда',
    nameStressed: 'Иу́да',
    nameEn: 'Judas',
    nameZh: '犹大',
    kind: 'person',
    roleRu: 'Один из Двенадцати',
    roleEn: 'One of the Twelve',
    roleZh: '十二门徒之一',
    bioRu: 'Чаще всего в Евангелиях — Иуда Искариот, казначей общины, предавший Иисуса за тридцать сребреников.',
    bioEn: 'In the Gospels, usually Judas Iscariot, treasurer of the Twelve who betrayed Jesus for thirty silver coins.',
    bioZh: '福音书中常指加略人犹大，曾管钱囊，后以三十块钱出卖耶稣。',
    ruPattern: /\b(иуд[аыуеой]+\s+искариот\w*|искариот\w*|\bиуд[аыуеой]+\b)/iu,
  },
  {
    id: 'timothy',
    testament: 'NT',
    nameRu: 'Тимофей',
    nameStressed: 'Тимофе́й',
    nameEn: 'Timothy',
    nameZh: '提摩太',
    kind: 'person',
    roleRu: 'Духовный сын и соработник Павла',
    roleEn: 'Paul’s Coworker & Protege',
    roleZh: '保罗的属灵儿子与同工',
    bioRu: 'Молодой служитель из Листры, ближайший помощник апостола Павла и пастор церкви в Ефесе.',
    bioEn: 'Young disciple from Lystra who became Paul’s trusted envoy and pastoral leader in Ephesus.',
    bioZh: '来自路司得的年轻门徒，保罗最信赖的同工与以弗所教会牧者。',
    ruPattern: /\bтимофе[йяюеё][м]?\b/iu,
  },
  {
    id: 'barnabas',
    testament: 'NT',
    nameRu: 'Варнава',
    nameStressed: 'Варна́ва',
    nameEn: 'Barnabas',
    nameZh: '巴拿巴',
    kind: 'person',
    roleRu: '«Сын утешения», миссионер',
    roleEn: '“Son of Encouragement”',
    roleZh: '“劝慰子”与宣教同工',
    bioRu: 'Щедрый левит с Кипра, поверивший в обращение Павла и ставший его спутником в первой миссии.',
    bioEn: 'Generous Levite from Cyprus who vouched for Paul and partnered in the first missionary journey.',
    bioZh: '来自塞浦路斯的慷慨利未人，举荐保罗并同行第一次宣教旅程。',
    ruPattern: /\bварнав[аыуеой]+\b/iu,
  },
  {
    id: 'pharisees',
    testament: 'NT',
    nameRu: 'Фарисеи',
    nameStressed: 'фарисе́и',
    nameEn: 'Pharisees',
    nameZh: '法利赛人',
    kind: 'group',
    roleRu: 'Религиозная партия ревнителей Закона',
    roleEn: 'Strict Law-Observant Movement',
    roleZh: '严守律法与传统的教派',
    bioRu: 'Влиятельное движение мирян, ревновавших о чистоте и устном предании; часто спорили с Иисусом о сердце Закона.',
    bioEn: 'Influential lay renewal movement devoted to Torah and oral traditions; frequent interlocutors with Jesus.',
    bioZh: '注重律法洁净与口传传统的有影响力教派，常与耶稣辩论律法的真义。',
    ruPattern: /\bфарисе[ийяюеё]\w*\b/iu,
  },
  {
    id: 'sadducees',
    testament: 'NT',
    nameRu: 'Саддукеи',
    nameStressed: 'саддуке́и',
    nameEn: 'Sadducees',
    nameZh: '撒都该人',
    kind: 'group',
    roleRu: 'Храмовая аристократия',
    roleEn: 'Temple Aristocracy',
    roleZh: '圣殿祭司贵族派',
    bioRu: 'Священническая элита Иерусалима, признававшая только Пятикнижие и отрицавшая воскресение мёртвых.',
    bioEn: 'Jerusalem’s priestly aristocracy who accepted only the Pentateuch and denied the resurrection.',
    bioZh: '耶路撒冷祭司贵族阶层，只承认摩西五经并否认死人复活。',
    ruPattern: /\bсаддуке[ийяюеё]\w*\b/iu,
  },
  {
    id: 'scribes',
    testament: 'NT',
    nameRu: 'Книжники (законники)',
    nameStressed: 'кни́жники',
    nameEn: 'Scribes / Teachers of the Law',
    nameZh: '文士 / 律法师',
    kind: 'group',
    roleRu: 'Знатоки и переписчики Писания',
    roleEn: 'Experts in the Law',
    roleZh: '抄写与解释律法的学者',
    bioRu: 'Профессиональные толкователи Торы и переписчики свитков, заседавшие в Синедрионе.',
    bioEn: 'Trained legal scholars and copyists of Scripture who interpreted Mosaic Law for the people.',
    bioZh: '精通摩西律法的专业学者与抄经师。',
    ruPattern: /\b(книжник\w*|законник\w*)\b/iu,
  },
  {
    id: 'disciples',
    testament: 'NT',
    nameRu: 'Ученики / Апостолы',
    nameStressed: 'ученики́',
    nameEn: 'Disciples / Apostles',
    nameZh: '门徒 / 使徒',
    kind: 'group',
    roleRu: 'Последователи и посланники Христа',
    roleEn: 'Followers & Envoys of Jesus',
    roleZh: '耶稣的跟随者与受差遣者',
    bioRu: 'Ближайшие спутники Иисуса (Двенадцать и широкий круг учеников), призванные учиться у Него и нести весть миру.',
    bioEn: 'Jesus’s apprentices (the Twelve and wider circle) trained to carry His teaching to all nations.',
    bioZh: '跟随耶稣学习并受差遣向万民作见证的门徒群体。',
    ruPattern: /\b(ученик[ауио]?[вмх]?|апостол\w*)\b/iu,
  },
  {
    id: 'levites',
    nameRu: 'Левиты и священники',
    nameStressed: 'леви́ты',
    nameEn: 'Levites & Priests',
    nameZh: '利未人与祭司',
    kind: 'group',
    roleRu: 'Служители Скинии и Храма',
    roleEn: 'Ministers of Tabernacle & Temple',
    roleZh: '会幕与圣殿服事者',
    bioRu: 'Колено Левия, отделённое Богом для служения в Храме, пения псалмов и обучения народа Закону.',
    bioEn: 'The tribe of Levi set apart to lead worship, music, sacrifices, and teaching of the Law.',
    bioZh: '蒙神分别出来的利未支派，专职圣殿敬拜、献祭、诗歌与教导律法。',
    ruPattern: /\b(левит\w*|первосвященник\w*|священник\w*)\b/iu,
  },
  {
    id: 'philistines',
    testament: 'OT',
    nameRu: 'Филистимляне',
    nameStressed: 'филисти́мляне',
    nameEn: 'Philistines',
    nameZh: '非利士人',
    kind: 'group',
    roleRu: 'Прибрежный народ-соперник',
    roleEn: 'Coastal Rival Nation',
    roleZh: '沿海宿敌民族',
    bioRu: 'Морской народ пяти городов побережья (Газа, Ашдод, Геф и др.), главные соперники Израиля в эпоху Судей и Давида.',
    bioEn: 'Sea-faring people of five coastal cities (Gaza, Ashdod, Gath, etc.), Israel’s chief rivals under Judges and David.',
    bioZh: '居住在迦南西南沿海五城的强悍民族，士师与大卫时期以色列的主要劲敌。',
    ruPattern: /\bфилистимл\w*\b/iu,
  },
  {
    id: 'samaritans',
    nameRu: 'Самаряне',
    nameStressed: 'самаря́не',
    nameEn: 'Samaritans',
    nameZh: '撒马利亚人',
    kind: 'group',
    roleRu: 'Жители Самарии',
    roleEn: 'People of Samaria',
    roleZh: '撒马利亚居民',
    bioRu: 'Население центральной области между Иудеей и Галилеей, поклонявшееся Богу на горе Гаризим; Иисус сознательно разрушал вражду с ними.',
    bioEn: 'Inhabitants between Judea and Galilee who worshiped on Mount Gerizim; Jesus deliberately bridged hostility with them.',
    bioZh: '居于犹太与加利利之间的族群，在基利心山敬拜；耶稣特意打破民族隔阂向他们施恩。',
    ruPattern: /\bсамарян\w*\b/iu,
  },
  {
    id: 'gentiles',
    nameRu: 'Язычники (народы)',
    nameStressed: 'язы́чники',
    nameEn: 'Gentiles / Nations',
    nameZh: '外邦人（列国）',
    kind: 'group',
    roleRu: 'Неизраильские народы мира',
    roleEn: 'Non-Jewish Nations',
    roleZh: '以色列以外的万族',
    bioRu: 'Все народы за пределами Израиля; от завета с Авраамом до миссии Павла Божий замысел включает их в благословение.',
    bioEn: 'All non-Israelite peoples—included in God’s blessing from the covenant with Abraham through Paul’s mission.',
    bioZh: '以色列以外的世界万民，从亚伯拉罕之约到保罗宣教皆被纳入神的赐福计划。',
    ruPattern: /\bязычник\w*\b/iu,
  },
  {
    id: 'angels',
    nameRu: 'Ангелы (вестники)',
    nameStressed: 'а́нгелы',
    nameEn: 'Angels (Messengers)',
    nameZh: '天使（神的使者）',
    kind: 'divine',
    roleRu: 'Небесные посланники Бога',
    roleEn: 'Heavenly Messengers',
    roleZh: '天上的使者',
    bioRu: 'Духовные служители, возвещающие волю Бога, защищающие верующих и славящие Творца (греч. angelos — «вестник»).',
    bioEn: 'Spiritual servants who deliver God’s messages, guard believers, and worship around His throne.',
    bioZh: '传达神旨意、保护信徒并侍立宝座前敬拜的灵界使者。',
    ruPattern: /\b(ангел\w*|архангел\w*|херувим\w*|серафим\w*)\b/iu,
  },
  {
    id: 'satan',
    nameRu: 'Сатана / Дьявол',
    nameStressed: 'сатана́',
    nameEn: 'Satan / The Devil',
    nameZh: '撒但 / 魔鬼',
    kind: 'divine',
    roleRu: 'Противник и искуситель',
    roleEn: 'The Adversary / Accuser',
    roleZh: '抵挡者与控告者',
    bioRu: 'Духовный противник Бога и клеветник (ивр. «сатан» — обвинитель), побеждённый Христом.',
    bioEn: 'The spiritual adversary and accuser (Hebrew satan means “accuser”) decisively defeated by Christ.',
    bioZh: '抵挡神并控告信徒的恶者（希伯来语意为“控告者”），已被基督胜过。',
    ruPattern: /\b(сатан[аыуеой]+|дьявол\w*|диавол\w*|веельзевул\w*)\b/iu,
  },
  // High-frequency NT & OT biblical individuals (gives rich trilingual bios instead of generic discovered cards)
  {
    id: 'cain',
    testament: 'OT',
    nameRu: 'Каин',
    nameStressed: 'Ка́ин',
    nameEn: 'Cain',
    nameZh: '该隐',
    kind: 'person',
    roleRu: 'Старший сын Адама и Евы',
    roleEn: 'Firstborn of Adam & Eve',
    roleZh: '亚当与夏娃的长子',
    bioRu: 'Земледелец, из зависти убивший брата Авеля — первый образ того, куда ведёт неуправляемый грех.',
    bioEn: 'Farmer who killed his brother Abel in envy—a stark warning about unmastered sin.',
    bioZh: '因嫉妒杀害弟弟亚伯的农夫，成为罪欲失控的警示。',
    ruPattern: /\bкаин[ауео]?м?\b/iu,
  },
  {
    id: 'abel',
    nameRu: 'Авель',
    nameStressed: 'А́вель',
    nameEn: 'Abel',
    nameZh: '亚伯',
    kind: 'person',
    roleRu: 'Праведный пастух, сын Адама',
    roleEn: 'Righteous Shepherd, Son of Adam',
    roleZh: '亚当的义人儿子',
    bioRu: 'Принёс Богу жертву от чистого сердца и стал первым праведником, пострадавшим за веру.',
    bioEn: 'Offered an acceptable sacrifice in faith and is remembered as the first righteous martyr.',
    bioZh: '凭信心献上蒙神悦纳的祭物，被称为第一位因义受难者。',
    ruPattern: /\bавел[ьяюем]\b/iu,
  },
  {
    id: 'lot',
    nameRu: 'Лот',
    nameStressed: 'Лот',
    nameEn: 'Lot',
    nameZh: '罗得',
    kind: 'person',
    roleRu: 'Племянник Авраама',
    roleEn: 'Nephew of Abraham',
    roleZh: '亚伯拉罕的侄子',
    bioRu: 'Поселился в долине Содома и был чудесно выведен ангелами перед судом над городом.',
    bioEn: 'Settled near Sodom and was rescued by angels before the city’s destruction.',
    bioZh: '迁居所多玛平原，在城遭毁灭前蒙天使领出得救。',
    ruPattern: /\bлот[ауео]?м?\b/iu,
  },
  {
    id: 'esau',
    nameRu: 'Исав (Едом)',
    nameStressed: 'Иса́в',
    nameEn: 'Esau',
    nameZh: '以扫',
    kind: 'person',
    roleRu: 'Брат-близнец Иакова',
    roleEn: 'Twin Brother of Jacob',
    roleZh: '雅各的孪生兄长',
    bioRu: 'Первенец Исаака и Ревекки, продавший первородство за чечевичную похлёбку; предок едомитян.',
    bioEn: 'Firstborn of Isaac and Rebekah who traded his birthright for stew; ancestor of Edom.',
    bioZh: '以撒长子，为红豆汤轻看长子名分，以东人的先祖。',
    ruPattern: /\bисав[ауео]?м?\b/iu,
  },
  {
    id: 'rebekah',
    nameRu: 'Ревекка',
    nameStressed: 'Реве́кка',
    nameEn: 'Rebekah',
    nameZh: '利百加',
    kind: 'person',
    roleRu: 'Жена Исаака, мать Иакова и Исава',
    roleEn: 'Wife of Isaac, Mother of Jacob & Esau',
    roleZh: '以撒之妻、雅各与以扫之母',
    bioRu: 'Выбранная у колодца невеста Исаака, сыгравшая решающую роль в передаче благословения Иакову.',
    bioEn: 'Chosen at the well as Isaac’s wife; decisive in securing the patriarchal blessing for Jacob.',
    bioZh: '在井旁蒙选嫁给以撒，在雅各领受祝福一事上起关键作用。',
    ruPattern: /\bревекк[аыуеой]+\b/iu,
  },
  {
    id: 'rachel',
    nameRu: 'Рахиль',
    nameStressed: 'Рахи́ль',
    nameEn: 'Rachel',
    nameZh: '拉结',
    kind: 'person',
    roleRu: 'Любимая жена Иакова',
    roleEn: 'Beloved Wife of Jacob',
    roleZh: '雅各深爱的妻子',
    bioRu: 'Мать Иосифа и Вениамина, ради которой Иаков служил Лавану четырнадцать лет.',
    bioEn: 'Mother of Joseph and Benjamin, for whom Jacob served Laban fourteen years.',
    bioZh: '约瑟与便雅悯之母，雅各为她服事拉班十四年。',
    ruPattern: /\bрахил[ьию]\b/iu,
  },
  {
    id: 'gideon',
    nameRu: 'Гедеон',
    nameStressed: 'Гедео́н',
    nameEn: 'Gideon',
    nameZh: '基甸',
    kind: 'person',
    roleRu: 'Судья Израиля',
    roleEn: 'Judge of Israel',
    roleZh: '以色列士师',
    bioRu: 'С отрядом всего из 300 воинов разгромил мадианитян, показав, что победа принадлежит Богу.',
    bioEn: 'Defeated the Midianites with only 300 men so Israel would know victory came from God.',
    bioZh: '仅率三百勇士大败米甸大军，彰显胜败全在于神。',
    ruPattern: /\bгедеон[ауео]?м?\b/iu,
  },
  {
    id: 'samson',
    nameRu: 'Самсон',
    nameStressed: 'Самсо́н',
    nameEn: 'Samson',
    nameZh: '参孙',
    kind: 'person',
    roleRu: 'Назорей и судья Израиля',
    roleEn: 'Nazirite Judge of Israel',
    roleZh: '拿细耳人与士师',
    bioRu: 'Наделён сверхъестественной силой для защиты Израиля от филистимлян; пример дара и хрупкости человеческого сердца.',
    bioEn: 'Gifted with extraordinary strength against the Philistines; a poignant portrait of calling and weakness.',
    bioZh: '蒙赐超常神力抵挡非利士人，其一生折射出恩赐与人性软弱的张力。',
    ruPattern: /\bсамсон[ауео]?м?\b/iu,
  },
  {
    id: 'jonathan',
    testament: 'OT',
    nameRu: 'Ионафан',
    nameStressed: 'Ионафа́н',
    nameEn: 'Jonathan',
    nameZh: '约拿单',
    kind: 'person',
    roleRu: 'Сын Саула, верный друг Давида',
    roleEn: 'Son of Saul, Loyal Friend of David',
    roleZh: '扫罗之子、大卫的挚友',
    bioRu: 'Отважный воин и образец бескорыстной дружбы: добровольно поддержал Давида как Божьего избранника.',
    bioEn: 'Courageous prince who selflessly protected David and honored God’s anointing over his own throne.',
    bioZh: '英勇王子与无私友谊的典范，甘愿尊荣神所膏立的大卫。',
    ruPattern: /\bионафан[ауео]?м?\b/iu,
  },
  {
    id: 'goliath',
    testament: 'OT',
    nameRu: 'Голиаф',
    nameStressed: 'Голиа́ф',
    nameEn: 'Goliath',
    nameZh: '歌利亚',
    kind: 'person',
    roleRu: 'Филистимский великан из Гефа',
    roleEn: 'Philistine Giant of Gath',
    roleZh: '迦特的非利士巨人',
    bioRu: 'Бросал вызов войску Израиля сорок дней, пока юный Давид не победил его с пращой и верой в Бога.',
    bioEn: 'Taunted Israel’s army for forty days until young David defeated him with a sling and trust in God.',
    bioZh: '向以色列军队骂阵四十日，终被少年大卫凭信心以甩石机弦击倒。',
    ruPattern: /\bголиаф[ауео]?м?\b/iu,
  },
  {
    id: 'nebuchadnezzar',
    testament: 'OT',
    nameRu: 'Навуходоносор',
    nameStressed: 'Навуходоно́сор',
    nameEn: 'Nebuchadnezzar',
    nameZh: '尼布甲尼撒',
    kind: 'person',
    roleRu: 'Царь Вавилона',
    roleEn: 'King of Babylon',
    roleZh: '巴比伦王',
    bioRu: 'Разрушил Иерусалим в 586 г. до н.э. и увёл Иудею в плен; в книге Даниила пережил смирение перед Богом небес.',
    bioEn: 'Conquered Jerusalem in 586 BC and exiled Judah; humbled in Daniel to acknowledge the God of heaven.',
    bioZh: '公元前586年攻陷耶路撒冷并掳掠犹大，在但以理书中终得谦卑承认天上的神。',
    ruPattern: /\bнавуходоносор[ауео]?м?\b/iu,
  },
  {
    id: 'nehemiah',
    testament: 'OT',
    nameRu: 'Неемия',
    nameStressed: 'Нееми́я',
    nameEn: 'Nehemiah',
    nameZh: '尼希米',
    kind: 'person',
    roleRu: 'Правитель и восстановитель стен Иерусалима',
    roleEn: 'Governor & Rebuilder of Jerusalem’s Walls',
    roleZh: '重建耶路撒冷城墙的省长',
    bioRu: 'Виночерпий персидского царя, вернувшийся в Иерусалим и за 52 дня восстановивший стены города.',
    bioEn: 'Cupbearer to the Persian king who returned to rebuild Jerusalem’s walls in 52 days.',
    bioZh: '原任波斯王酒政，归回耶路撒冷并于五十二日内重修城墙。',
    ruPattern: /\bнееми[яиюе][мй]?\b/iu,
  },
  {
    id: 'ezra',
    testament: 'OT',
    nameRu: 'Ездра',
    nameStressed: 'Е́здра',
    nameEn: 'Ezra',
    nameZh: '以斯拉',
    kind: 'person',
    roleRu: 'Священник и книжник Закона',
    roleEn: 'Priest & Scribe of the Law',
    roleZh: '祭司与律法文士',
    bioRu: 'Привёл возвратившихся из Вавилона к обновлению духовной жизни и публичному чтению Писания.',
    bioEn: 'Led spiritual renewal among returning exiles through public reading and teaching of Scripture.',
    bioZh: '带领归回百姓诵读律法、认罪悔改并重建属灵生活。',
    ruPattern: /\bездр[аыуеой]+\b/iu,
  },
  {
    id: 'lazarus',
    testament: 'NT',
    nameRu: 'Лазарь',
    nameStressed: 'Ла́зарь',
    nameEn: 'Lazarus',
    nameZh: '拉撒路',
    kind: 'person',
    roleRu: 'Друг Иисуса из Вифании',
    roleEn: 'Friend of Jesus from Bethany',
    roleZh: '伯大尼的拉撒路',
    bioRu: 'Брат Марфы и Марии, воскрешённый Иисусом на четвёртый день после смерти (или нищий из притчи в Лк. 16).',
    bioEn: 'Brother of Martha and Mary raised from the dead by Jesus after four days (or the poor man in Luke 16).',
    bioZh: '马大与马利亚之弟，死后四日蒙耶稣叫他复活（或路加福音比喻中的讨饭人）。',
    ruPattern: /\bлазар[ьяюем]\b/iu,
  },
  {
    id: 'martha',
    testament: 'NT',
    nameRu: 'Марфа',
    nameStressed: 'Ма́рфа',
    nameEn: 'Martha',
    nameZh: '马大',
    kind: 'person',
    roleRu: 'Сестра Лазаря и Марии',
    roleEn: 'Sister of Lazarus & Mary',
    roleZh: '拉撒路与马利亚之姐',
    bioRu: 'Гостеприимная хозяйка дома в Вифании, исповедавшая Иисуса Христом, Сыном Божьим.',
    bioEn: 'Hospitable sister from Bethany who confessed Jesus as the Messiah, the Son of God.',
    bioZh: '热情接待耶稣的伯大尼女主人，并公开认信耶稣是基督、神的儿子。',
    ruPattern: /\bмарф[аыуеой]+\b/iu,
  },
  {
    id: 'nicodemus',
    testament: 'NT',
    nameRu: 'Никодим',
    nameStressed: 'Никоди́м',
    nameEn: 'Nicodemus',
    nameZh: '尼哥底母',
    kind: 'person',
    roleRu: 'Фарисей и член Синедриона',
    roleEn: 'Pharisee & Member of the Sanhedrin',
    roleZh: '法利赛人与公会成员',
    bioRu: 'Пришёл к Иисусу ночью и услышал весть о рождении свыше; позже защищал Его и помог с погребением.',
    bioEn: 'Visited Jesus at night to hear of new birth; later defended Him and assisted at His burial.',
    bioZh: '夜访耶稣聆听重生之道，后来为耶稣辩护并参与安葬。',
    ruPattern: /\bникодим[ауео]?м?\b/iu,
  },
  {
    id: 'zacchaeus',
    testament: 'NT',
    nameRu: 'Закхей',
    nameStressed: 'Закхе́й',
    nameEn: 'Zacchaeus',
    nameZh: '撒该',
    kind: 'person',
    roleRu: 'Начальник мытарей в Иерихоне',
    roleEn: 'Chief Tax Collector of Jericho',
    roleZh: '耶利哥的税吏长',
    bioRu: 'Залез на смоковницу, чтобы увидеть Иисуса; после встречи с Ним радикально покаялся и возместил обиженным.',
    bioEn: 'Climbed a sycamore tree to see Jesus and responded to grace with radical generosity and restitution.',
    bioZh: '爬上桑树仰望耶稣，蒙主造访后彻底悔改并加倍偿还。',
    ruPattern: /\bзакхе[йяюеё][м]?\b/iu,
  },
  {
    id: 'thomas',
    testament: 'NT',
    nameRu: 'Апостол Фома',
    nameStressed: 'Фома́',
    nameEn: 'Apostle Thomas',
    nameZh: '使徒多马',
    kind: 'person',
    roleRu: 'Один из Двенадцати (Близнец)',
    roleEn: 'One of the Twelve (Didymus)',
    roleZh: '十二门徒之一',
    bioRu: 'Искренний ученик, задававший прямые вопросы и исповедавший воскресшего Иисуса: «Господь мой и Бог мой!»',
    bioEn: 'Honest disciple whose doubts gave way to the soaring confession, “My Lord and my God!”',
    bioZh: '坦率追问的门徒，见到复活主后发出「我的主，我的神」的宣告。',
    ruPattern: /\bфом[аыуеой]+\b/iu,
  },
  {
    id: 'andrew',
    testament: 'NT',
    nameRu: 'Апостол Андрей',
    nameStressed: 'Андре́й',
    nameEn: 'Apostle Andrew',
    nameZh: '使徒安得烈',
    kind: 'person',
    roleRu: 'Брат Петра, один из первых учеников',
    roleEn: 'Brother of Peter, First-Called Disciple',
    roleZh: '彼得之弟、首批门徒',
    bioRu: 'Рыбак из Вифсаиды, приведший к Иисусу своего брата Симона Петра, а позже и мальчика с пятью хлебами.',
    bioEn: 'Fisherman from Bethsaida who brought his brother Peter—and later the boy with five loaves—to Jesus.',
    bioZh: '伯赛大渔夫，率先领哥哥彼得来见耶稣，后来又引荐献上五饼二鱼的孩童。',
    ruPattern: /\bандре[йяюеё][м]?\b/iu,
  },
  {
    id: 'philip',
    testament: 'NT',
    nameRu: 'Филипп',
    nameStressed: 'Фили́пп',
    nameEn: 'Philip',
    nameZh: '腓力',
    kind: 'person',
    roleRu: 'Апостол / благовестник',
    roleEn: 'Apostle / Evangelist',
    roleZh: '使徒 / 传福音者',
    bioRu: 'В Евангелиях — один из Двенадцати, позвавший Нафанаила; в Деяниях — диакон, благовествовавший в Самарии и эфиопскому вельможе.',
    bioEn: 'One of the Twelve in the Gospels, or the deacon-evangelist who preached in Samaria and to the Ethiopian official in Acts.',
    bioZh: '福音书中为十二使徒之一；使徒行传中为在撒马利亚与旷野传福音的执事。',
    ruPattern: /\bфилипп[ауео]?м?\b/iu,
  },
  {
    id: 'matthew',
    testament: 'NT',
    nameRu: 'Апостол Матфей (Левий)',
    nameStressed: 'Матфе́й',
    nameEn: 'Matthew (Levi)',
    nameZh: '使徒马太（利未）',
    kind: 'person',
    roleRu: 'Бывший мытарь, апостол',
    roleEn: 'Former Tax Collector & Apostle',
    roleZh: '原税吏、十二使徒之一',
    bioRu: 'Оставил сбор пошлин в Капернауме по первому зову Иисуса и стал евангелистом.',
    bioEn: 'Left his tax booth in Capernaum at Jesus’s call and became an apostle and Gospel writer.',
    bioZh: '在迦百农回应耶稣呼召撇下税关，成为使徒与福音书作者。',
    ruPattern: /\bматфе[йяюеё][м]?\b/iu,
  },
  {
    id: 'stephen',
    testament: 'NT',
    nameRu: 'Стефан',
    nameStressed: 'Стефа́н',
    nameEn: 'Stephen',
    nameZh: '司提反',
    kind: 'person',
    roleRu: 'Первый христианский мученик',
    roleEn: 'First Christian Martyr',
    roleZh: '首位殉道者',
    bioRu: 'Один из семи служителей Иерусалимской церкви, полный благодати и мудрости; погиб, молясь за своих гонителей.',
    bioEn: 'One of the seven deacons of Jerusalem, full of grace and wisdom, who died praying for his persecutors.',
    bioZh: '耶路撒冷教会七执事之一，满有圣灵与智慧，殉道时仍为逼迫者祷告。',
    ruPattern: /\bстефан[ауео]?м?\b/iu,
  },
  {
    id: 'cornelius',
    testament: 'NT',
    nameRu: 'Корнилий',
    nameStressed: 'Корни́лий',
    nameEn: 'Cornelius',
    nameZh: '哥尼流',
    kind: 'person',
    roleRu: 'Римский сотник в Кесарии',
    roleEn: 'Roman Centurion in Caesarea',
    roleZh: '凯撒利亚的罗马百夫长',
    bioRu: 'Богобоязненный римский офицер, чей дом стал первым языческим домом, принявшим Святого Духа через служение Петра.',
    bioEn: 'God-fearing Roman centurion whose household became the first Gentiles to receive the Holy Spirit through Peter.',
    bioZh: '敬畏神的罗马军官，经彼得传道成为首批领受圣灵的外邦家庭。',
    ruPattern: /\bкорнили[йяюе][м]?\b/iu,
  },
  {
    id: 'silas',
    testament: 'NT',
    nameRu: 'Сила (Силуан)',
    nameStressed: 'Си́ла',
    nameEn: 'Silas (Silvanus)',
    nameZh: '西拉（西拉瓦努）',
    kind: 'person',
    roleRu: 'Спутник Павла и пророк',
    roleEn: 'Paul’s Missionary Partner',
    roleZh: '保罗的宣教同工',
    bioRu: 'Посланник Иерусалимской церкви и соработник Павла во втором путешествии (Филиппы, Фессалоника, Коринф).',
    bioEn: 'Leader from Jerusalem who partnered with Paul across Philippi, Thessalonica, and Corinth.',
    bioZh: '耶路撒冷教会领袖，陪同保罗走遍腓立比、帖撒罗尼迦与哥林多。',
    ruPattern: /\b(силуан[ауео]?м?|павл\w*\s+и\s+сил[ауео]\w*|сил[ауео]\w*\s+и\s+(павл|тимофе|варнав|иуд)\w*)\b/iu,
    booksOnly: [44, 47, 52, 53, 60],
  },
  {
    id: 'apollos',
    testament: 'NT',
    nameRu: 'Аполлос',
    nameStressed: 'Аполло́с',
    nameEn: 'Apollos',
    nameZh: '亚波罗',
    kind: 'person',
    roleRu: 'Красноречивый учитель из Александрии',
    roleEn: 'Eloquent Teacher from Alexandria',
    roleZh: '亚历山大来的有学问讲员',
    bioRu: 'Знаток Писаний, наставленный Акилой и Прискиллой в Ефесе и мощно служивший церкви в Коринфе.',
    bioEn: 'Learned Alexandrian believer mentored by Aquila and Priscilla who strengthened the church in Corinth.',
    bioZh: '精通圣经的亚历山大信徒，经亚居拉与百基拉指点后在哥林多大力服事。',
    ruPattern: /\bаполлос[ауео]?м?\b/iu,
  },
  {
    id: 'caiaphas',
    testament: 'NT',
    nameRu: 'Каиафа',
    nameStressed: 'Каиа́фа',
    nameEn: 'Caiaphas',
    nameZh: '该亚法',
    kind: 'person',
    roleRu: 'Первосвященник в Иерусалиме',
    roleEn: 'High Priest in Jerusalem',
    roleZh: '耶路撒冷大祭司',
    bioRu: 'Возглавлял Синедрион во время суда над Иисусом и руководил допросом апостолов в Деяниях.',
    bioEn: 'Presided over the Sanhedrin during Jesus’s trial and later questioned Peter and John in Acts.',
    bioZh: '审判耶稣时任大祭司，后来亦在公会审讯使徒。',
    ruPattern: /\bкаиаф[аыуеой]+\b/iu,
  },
  {
    id: 'barabbas',
    testament: 'NT',
    nameRu: 'Варавва',
    nameStressed: 'Вара́вва',
    nameEn: 'Barabbas',
    nameZh: '巴拉巴',
    kind: 'person',
    roleRu: 'Узник, отпущенный вместо Иисуса',
    roleEn: 'Prisoner Released Instead of Jesus',
    roleZh: '代耶稣获释的囚犯',
    bioRu: 'Мятежник, которого толпа потребовала освободить на Пасху вместо невиновного Иисуса.',
    bioEn: 'Insurrectionist whom the crowd demanded Pilate release at Passover instead of Jesus.',
    bioZh: '逾越节时众人要求彼拉多释放以替代耶稣的叛乱囚犯。',
    ruPattern: /\bваравв[аыуеой]+\b/iu,
  },
];

const COMPILED_KNOWN_FIGURES = KNOWN_FIGURES.map((fig) => ({
  ...fig,
  ruGlobalRe: compileCyrillicRegex(fig.ruPattern, 'giu'),
}));

// Comprehensive non-person capitalized Russian words (all inflected pronouns, religious titles, feasts, places, common nouns)
const CAPITALIZED_NON_PERSONS = new Set([
  // Divine & religious titles / epithets / books / feasts
  'бог', 'бога', 'богу', 'богом', 'боге', 'боже', 'божий', 'божия', 'божие', 'божья', 'божье', 'божьего', 'божьему', 'божьим', 'божьей', 'божьи', 'божьих', 'божиего', 'божием', 'божию', 'божиим', 'божией', 'божиих',
  'господь', 'господа', 'господу', 'господом', 'господе', 'господи', 'господень', 'господня', 'господне', 'господнего', 'господнему', 'господним', 'господней', 'господни', 'господних',
  'яхве', 'иегова', 'всевышний', 'всевышнего', 'всевышнему', 'вседержитель', 'вседержителя', 'творец', 'творца', 'создатель', 'спаситель', 'спасителя', 'избавитель', 'искупитель', 'мессия', 'мессии', 'христос', 'христа', 'христу', 'христом', 'христе',
  'владыка', 'владыко', 'пастырь', 'судия', 'учитель', 'учителя', 'учителю', 'наставник', 'наставника', 'равви', 'раввуни', 'господин', 'господина', 'господину',
  'сын', 'сына', 'сыну', 'сыном', 'сыне', 'отец', 'отца', 'отцу', 'отцом', 'отче', 'мать', 'матери', 'брат', 'брата', 'братья', 'дух', 'духа', 'духу', 'духом', 'духе',
  'слово', 'слова', 'слову', 'словом', 'истина', 'истины', 'путь', 'пути', 'жизнь', 'жизни', 'свет', 'света', 'хлеб', 'агнец', 'агнца', 'премудрость', 'мудрость',
  'царь', 'царя', 'царю', 'царём', 'царем', 'царство', 'царства', 'царству', 'царстве', 'царствие', 'царствия', 'князь', 'князя', 'пророк', 'пророка', 'пророки', 'пророков', 'апостол', 'апостолы', 'ангел', 'ангелы', 'первосвященник', 'священник',
  'небо', 'неба', 'небе', 'небеса', 'небес', 'небесах', 'небесный', 'небесного', 'небесному', 'небесным', 'земля', 'земли', 'земле', 'землю', 'мир', 'мира', 'мире',
  'закон', 'закона', 'законе', 'завет', 'завета', 'завете', 'писание', 'писания', 'писании', 'книга', 'книги', 'свиток', 'псалтирь', 'евангелие', 'евангелия',
  'храм', 'храма', 'храме', 'святилище', 'жертвенник', 'церковь', 'церкви', 'синагога', 'синагоги', 'синедрион', 'синедриона', 'ковчег', 'скиния', 'скинии',
  'суббота', 'субботу', 'субботы', 'пасха', 'пасху', 'пасхи', 'пятидесятница', 'кущи', 'опресноки', 'жертва', 'кровь', 'крест', 'креста',
  'святой', 'святого', 'святому', 'святым', 'святом', 'святая', 'святые', 'святых', 'благий', 'великий', 'вечный', 'верховный', 'человеческий', 'человеческого',
  'аминь', 'аллилуйя', 'осанна', 'поистине', 'истинно', 'благословен', 'благословенны', 'блажен', 'блаженны', 'слава', 'горе', 'се', 'вот',
  // Common regions, peoples, places often capitalized in Russian text
  'израиль', 'израиля', 'израилю', 'израилем', 'израиле', 'израильтяне', 'иудеи', 'иудеев', 'иудеям', 'иудея', 'иудеи', 'иудею', 'иудейский', 'иерусалим', 'иерусалима', 'иерусалиме',
  'галилея', 'галилеи', 'галилею', 'галилее', 'самария', 'самарии', 'самарию', 'египет', 'египта', 'египте', 'египтяне', 'вавилон', 'вавилона', 'вавилоне',
  'рим', 'рима', 'риме', 'римляне', 'греция', 'греки', 'еллины', 'ассирия', 'персия', 'сирия', 'ханаан', 'моав', 'едом', 'аммон', 'мадиам', 'филистимляне',
  'сион', 'сиона', 'синай', 'хорив', 'иордан', 'евфрат', 'нил', 'вифлеем', 'назарет', 'капернаум', 'иерихон', 'дамаск', 'антиохия', 'ефес', 'коринф', 'афины', 'тарс', 'кесария', 'голгофа', 'эдем', 'геенна', 'преисподняя', 'ад', 'рай',
  // Pronouns (complete inflected coverage including н- prepositional forms & capitalized reverent forms)
  'я', 'меня', 'мне', 'мной', 'мною', 'мы', 'нас', 'нам', 'нами',
  'ты', 'тебя', 'тебе', 'тобой', 'тобою', 'вы', 'вас', 'вам', 'вами',
  'он', 'его', 'него', 'ему', 'нему', 'им', 'ним', 'нём', 'нем',
  'она', 'её', 'ее', 'неё', 'нее', 'ей', 'ней', 'ею', 'нею',
  'оно', 'они', 'их', 'них', 'ими', 'ними',
  'себя', 'себе', 'собой', 'собою',
  'мой', 'моя', 'моё', 'мое', 'мои', 'моего', 'моему', 'моим', 'моём', 'моем', 'моей', 'мою', 'моих', 'моими',
  'твой', 'твоя', 'твоё', 'твое', 'твои', 'твоего', 'твоему', 'твоим', 'твоём', 'твоем', 'твоей', 'твою', 'твоих', 'твоими',
  'свой', 'своя', 'своё', 'свое', 'свои', 'своего', 'своему', 'своим', 'своём', 'своем', 'своей', 'свою', 'своих', 'своими',
  'наш', 'наша', 'наше', 'наши', 'нашего', 'нашему', 'нашим', 'нашем', 'нашей', 'нашу', 'наших', 'нашими',
  'ваш', 'ваша', 'ваше', 'ваши', 'вашего', 'вашему', 'вашим', 'вашем', 'вашей', 'вашу', 'ваших', 'вашими',
  'сам', 'сама', 'само', 'сами', 'самого', 'самому', 'самим', 'самом', 'самой', 'саму', 'самих', 'самими',
  'весь', 'вся', 'всё', 'все', 'всего', 'всему', 'всем', 'всём', 'всей', 'всю', 'всех', 'всеми',
  'этот', 'эта', 'это', 'эти', 'этого', 'этому', 'этим', 'этом', 'этой', 'эту', 'этих', 'этими',
  'тот', 'та', 'то', 'те', 'того', 'тому', 'тем', 'том', 'той', 'ту', 'тех', 'теми',
  'кто', 'кого', 'кому', 'кем', 'ком', 'что', 'чего', 'чему', 'чем', 'чём',
  'какой', 'какая', 'какое', 'какие', 'который', 'которая', 'которое', 'которые', 'чей', 'чья', 'чьё', 'чьи',
  'всякий', 'каждый', 'иной', 'другой', 'такой', 'никто', 'ничто', 'некто', 'нечто', 'многие', 'некоторые',
  // Function words, conjunctions, adverbs, numerals, time words
  'и', 'а', 'но', 'да', 'или', 'либо', 'чтобы', 'чтоб', 'ибо', 'как', 'если', 'хотя', 'когда', 'пока', 'тогда', 'потому', 'поэтому', 'итак', 'однако', 'затем', 'потом', 'также', 'тоже',
  'не', 'ни', 'нет', 'ведь', 'же', 'ли', 'бы', 'уже', 'ещё', 'еще', 'лишь', 'только', 'даже', 'пусть', 'разве', 'неужели',
  'в', 'во', 'на', 'от', 'ото', 'из', 'изо', 'к', 'ко', 'с', 'со', 'у', 'по', 'о', 'об', 'обо', 'за', 'под', 'над', 'перед', 'пред', 'через', 'чрез', 'для', 'без', 'до', 'при', 'после', 'между', 'среди', 'против', 'ради', 'вокруг', 'возле',
  'где', 'куда', 'откуда', 'почему', 'зачем', 'здесь', 'тут', 'там', 'сюда', 'туда', 'ныне', 'теперь', 'всегда', 'никогда', 'вскоре', 'снова', 'опять', 'именно', 'очень', 'весьма', 'много', 'мало',
  'один', 'одна', 'одно', 'два', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять', 'двенадцать', 'сорок', 'сто', 'тысяча',
  'первый', 'второй', 'третий', 'четвёртый', 'пятый', 'шестой', 'седьмой', 'последний',
  'день', 'ночь', 'утро', 'вечер', 'время', 'час', 'год', 'век', 'начало', 'конец', 'альфа', 'омега', 'человек', 'люди', 'народ', 'народы', 'город', 'дом', 'сердце', 'душа', 'любовь', 'вера', 'надежда', 'правда', 'благодать', 'милость', 'грех', 'смерть',
]);

// Curated whitelist of genuine biblical proper names that end in -ий / -я / short 3-letter forms
const BIBLICAL_PROPER_NAME_WHITELIST = new Set([
  'лот', 'дан', 'гад', 'сим', 'хам', 'сиф', 'нун', 'лия', 'ева', 'ной', 'иов', 'аса', 'тит', 'ур', 'ир',
  'корнилий', 'левий', 'сергий', 'клавдий', 'тиберий', 'димитрий', 'матфий', 'гаий', 'гай', 'юлий', 'луций', 'тертий', 'кварт', 'вифиний',
  'захария', 'иеремия', 'неемия', 'езекия', 'иосия', 'манассия', 'осия', 'авдий', 'малахия', 'софония', 'анания', 'урия', 'азария', 'амасия', 'гофолия', 'охозия', 'гедалия', 'седекия', 'иехония', 'авдия', 'хелкия', 'шемаия',
  'акила', 'прискилла', 'приска', 'лидия', 'тавифа', 'сапфира', 'саломия', 'иоанна', 'сусанна', 'евника', 'лоида', 'фива', 'авигея', 'вирсавия', 'иезавель', 'далида', 'агарь', 'ноеминь', 'девора', 'раав', 'фамарь', 'мариам', 'мариамм',
  'мелхиседек', 'валаам', 'валак', 'навуходоносор', 'валтасар', 'кир', 'дарий', 'артаксеркс', 'мардохей', 'аман', 'вооз', 'нафан', 'иоав', 'авессалом', 'адония', 'ровоам', 'иеровоам', 'ахав', 'иосафат', 'нееман', 'гиезий', 'иегу', 'варух', 'зоровавель', 'аггей', 'амос', 'иоиль', 'иона', 'михей', 'наум', 'аввакум', 'иезекииль',
  'онисим', 'филимон', 'епафродит', 'епафрас', 'тихик', 'трофим', 'димас', 'гамалиил', 'феликс', 'фест', 'агриппа', 'вереника', 'климент', 'лука', 'марк', 'нафанаил', 'варфоломей', 'симеон', 'руф', 'александр', 'ирод', 'архелай', 'лисаний', 'анна', 'малахия', 'елисей', 'халев', 'лаван', 'потифар', 'иофор', 'иоиль', 'илий', 'офни', 'финеес', 'иессей', 'авенир', 'мемфивосфей', 'семей', 'ахитофел', 'хирам',
]);

// Morphological POS rejection patterns for unverified mid-sentence capitalized Russian words
const RU_PRONOUN_PREFIX_RE = /^(мо|тво|сво|наш|ваш|сам|вес|вс[еёяю]|эт[оаиу]|т[оаеу]|он[аои]?|ег|ем|е[ёею]|им|их|не[гмйёю]|ни[мх]|мен|мн|теб|тоб|себ|соб|как|котор|всяк|кажд|ино|друг|никт|ничт|нект|нечт)[а-яё]*$/;
const RU_VERB_PARTICIPLE_RE = /(ть|ться|ти|чь|ешь|ёшь|ишь|ете|ёте|ите|ют|ут|ят|ат|йте|тесь|ись|ясь|вшись|вший|вшая|вшее|вшие|вшего|вшему|вшим|вших|щий|щая|щее|щие|щего|щему|щим|щих|нный|нная|нное|нные|нного|нному|нным|нных|емый|емая|емое|емые|имый|имая|имое|имые|лся|лась|лось|лись)$/;
const RU_PAST_VERB_PREFIX_RE = /^(по|при|вы|за|на|от|до|у|раз|рас|пере|про|под|воз|вос|из|ис|об|со)[а-яё]{2,}[аяиеоу]л[аои]?$/;
const RU_ADJ_DEMONYM_RE = /(ский|ская|ское|ские|ского|скому|ским|ской|ских|скими|цкий|цкая|цкое|цкие|цкого|цкому|цким|цкой|цких|ого|его|ому|ему|ыми|ими|ых|их|ую|юю|ое|ее|ая|яя|ый|ий|ный|ная|ное|ные|овый|евый|ливый|чивый|янин|яне|янам|янами|янах|анин|ане|итянин|итяне|итян|итов|итам|ец|цы|цев|цам)$/;
const RU_ABSTRACT_NOUN_RE = /(ость|ости|остью|ение|ения|ению|ением|ении|ание|ания|анию|анием|ании|ство|ства|ству|ством|стве|тель|теля|телю|телем|тели|телей|ник|ника|нику|ником|ники|ников|щина|изм|ация|иция)$/;

function isLikelyRussianPersonName(
  clean: string,
  chapterLowerWords: Set<string>,
  chapterLowerStems: Set<string>
): boolean {
  const lower = clean.toLowerCase();
  if (CAPITALIZED_NON_PERSONS.has(lower) || RU_STOPWORDS.has(lower)) return false;

  const stem = normalizeStem(clean);
  if (stem.length < 2) return false;

  // Explicit biblical proper name whitelist (accepts inflected forms sharing stem with whitelisted names)
  if (BIBLICAL_PROPER_NAME_WHITELIST.has(lower)) return true;
  for (const knownName of BIBLICAL_PROPER_NAME_WHITELIST) {
    if (knownName.length >= 4 && normalizeStem(knownName) === stem) {
      return true;
    }
  }

  // Must be at least 4 letters if not explicitly whitelisted
  if (lower.length < 4) return false;

  // If this word (or its stem) ever appears in lowercase in the same chapter, it's a common word, NOT a proper name!
  if (chapterLowerWords.has(lower) || chapterLowerStems.has(stem)) return false;

  // Reject all Russian pronouns, verbs, participles, adjectives, demonyms, and abstract nouns
  if (RU_PRONOUN_PREFIX_RE.test(lower)) return false;
  if (RU_VERB_PARTICIPLE_RE.test(lower)) return false;
  if (RU_PAST_VERB_PREFIX_RE.test(lower)) return false;
  if (RU_ADJ_DEMONYM_RE.test(lower)) return false;
  if (RU_ABSTRACT_NOUN_RE.test(lower)) return false;

  return true;
}

// Russian stopwords for chapter keyword frequency extraction
const RU_STOPWORDS = new Set([
  'и', 'а', 'но', 'да', 'или', 'что', 'чтобы', 'чтоб', 'ибо', 'как', 'если', 'хотя', 'когда', 'пока', 'потому', 'поэтому',
  'также', 'тоже', 'однако', 'же', 'ли', 'бы', 'не', 'ни', 'нет', 'вот', 'ведь', 'уже', 'еще', 'ещё', 'лишь', 'только',
  'даже', 'пусть', 'итак', 'затем', 'потом', 'тогда', 'так', 'там', 'тут', 'здесь', 'туда', 'сюда', 'где', 'куда', 'откуда',
  'в', 'во', 'на', 'от', 'ото', 'из', 'изо', 'к', 'ко', 'с', 'со', 'у', 'по', 'о', 'об', 'обо', 'за', 'под', 'над', 'перед',
  'пред', 'через', 'чрез', 'для', 'без', 'до', 'при', 'после', 'между', 'среди', 'против', 'ради', 'вокруг', 'возле',
  'я', 'ты', 'он', 'она', 'оно', 'мы', 'вы', 'они', 'меня', 'мне', 'мной', 'мною', 'тебя', 'тебе', 'тобой', 'тобою',
  'его', 'него', 'ему', 'нему', 'им', 'ним', 'нём', 'нем', 'её', 'ее', 'неё', 'нее', 'ей', 'ней', 'нас', 'нам', 'нами',
  'вас', 'вам', 'вами', 'их', 'них', 'ими', 'ними', 'себя', 'себе', 'собой', 'собою',
  'мой', 'моя', 'моё', 'мое', 'мои', 'моих', 'моим', 'моей', 'моего', 'моему',
  'твой', 'твоя', 'твоё', 'твое', 'твои', 'твоих', 'твоим', 'твоей', 'твоего', 'твоему',
  'свой', 'своя', 'своё', 'свое', 'свои', 'своих', 'своим', 'своей', 'своего', 'своему',
  'наш', 'наша', 'наше', 'наши', 'наших', 'нашим', 'нашей', 'нашего', 'ваш', 'ваша', 'ваше', 'ваши', 'ваших', 'вашим',
  'этот', 'эта', 'это', 'эти', 'этого', 'этому', 'этим', 'этой', 'этих', 'тот', 'та', 'то', 'те', 'того', 'тому', 'тем', 'той', 'тех',
  'весь', 'вся', 'всё', 'все', 'всего', 'всему', 'всем', 'всей', 'всех', 'всеми', 'сам', 'сама', 'само', 'сами', 'самого',
  'кто', 'кого', 'кому', 'кем', 'чего', 'чему', 'чем', 'какой', 'какая', 'какое', 'какие', 'который', 'которая', 'которое', 'которые', 'которого', 'которых',
  'был', 'была', 'было', 'были', 'быть', 'есть', 'будет', 'будут', 'буду', 'будешь', 'будем', 'будете', 'стал', 'стала', 'стали',
  'сказал', 'сказали', 'говорит', 'говорил', 'говорили', 'ответил', 'ответили', 'спросил', 'пошёл', 'пошел', 'пришёл', 'пришел',
  'один', 'одна', 'одно', 'одни', 'два', 'две', 'три', 'много', 'мало', 'очень', 'всегда', 'ныне', 'теперь', 'снова', 'опять',
  'весьма', 'яко', 'дабы', 'истинно', 'поистине', 'именно', 'перед', 'между', 'подобно', 'словно', 'будто',
]);

function normalizeStem(word: string): string {
  const clean = stripStress(word).toLowerCase().replace(/ё/g, 'е').replace(/[^а-я]/g, '');
  if (clean.length <= 4) return clean;
  if (clean.length <= 6) return clean.slice(0, clean.length - 1);
  return clean.slice(0, Math.min(6, clean.length - 2));
}

function buildPlaceRuRegex(place: BibleMapPlace): RegExp | null {
  const raw = stripStress(place.ru).trim();
  if (!raw || raw.length < 3) return null;
  const words = raw.split(/\s+/).filter((w) => w.length >= 3);
  if (!words.length) return null;
  // Take primary distinctive word (e.g. "Гора Синай" -> "Синай", "Галилейское море" -> "Галилейск")
  const primary = words[words.length - 1].replace(/[^А-Яа-яЁё-]/g, '');
  if (primary.length < 3) return null;
  const stem = primary.length >= 6 ? primary.slice(0, primary.length - 2) : primary.length >= 4 ? primary.slice(0, primary.length - 1) : primary;
  const escaped = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`${CYR_LEFT}${escaped}[А-Яа-яЁё]{0,4}${CYR_RIGHT}`, 'iu');
}

function extractChapterPlaces(
  bookId: number,
  chapter: number,
  verses: BibleVerseItem[],
  mapPayload: BibleMapPayload | null
): ChapterPlaceCard[] {
  if (!mapPayload?.places?.length || !verses.length) return [];

  const found = new Map<string, {place: BibleMapPlace; verses: Set<number>; mentions: number}>();

  // 1. Exact pre-indexed coordinate matches from bible-map-index.json.gz
  for (const place of mapPayload.places) {
    if (place.allCoords?.length) {
      for (const packed of place.allCoords) {
        const [b, c, v] = unpackCoord(packed);
        if (b === bookId && c === chapter) {
          let entry = found.get(place.id);
          if (!entry) {
            entry = {place, verses: new Set(), mentions: 0};
            found.set(place.id, entry);
          }
          entry.verses.add(v);
          entry.mentions += 1;
        }
      }
    }
  }

  // 2. Live Russian + English chapter scan (ensures coverage across BTI/SYNOD/NRT even if spellings differ)
  for (const place of mapPayload.places) {
    const ruRe = buildPlaceRuRegex(place);
    const enClean = place.en.replace(/\s*\(.*?\)/g, '').trim();
    const enRe =
      enClean.length >= 4
        ? new RegExp(`\\b${enClean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
        : null;
    if (!ruRe && !enRe) continue;

    for (const verse of verses) {
      const ruPlain = stripStress(verse.ruText);
      const ruHit = ruRe ? ruRe.test(ruPlain) : false;
      const enHit = !ruHit && enRe ? enRe.test(verse.parallelText || '') : false;
      if (ruHit || enHit) {
        let entry = found.get(place.id);
        if (!entry) {
          entry = {place, verses: new Set(), mentions: 0};
          found.set(place.id, entry);
        }
        if (!entry.verses.has(verse.verse)) {
          entry.verses.add(verse.verse);
          entry.mentions += 1;
        }
      }
    }
  }

  return Array.from(found.values())
    .map(({place, verses: vSet, mentions}) => {
      const sortedVerses = Array.from(vSet).sort((a, b) => a - b);
      return {
        id: place.id,
        nameRu: place.ru,
        nameStressed: place.ruStressed || applyStressToSentence(place.ru),
        nameEn: place.en,
        nameZh: place.zh,
        region: place.region,
        descRu: place.descRu,
        descEn: place.descEn,
        descZh: place.descZh,
        verses: sortedVerses,
        mentions: Math.max(mentions, sortedVerses.length),
        mapPlaceId: place.id,
      };
    })
    .sort((a, b) => b.mentions - a.mentions || (a.verses[0] ?? 999) - (b.verses[0] ?? 999))
    .slice(0, 14);
}

function extractChapterPeople(
  bookId: number,
  verses: BibleVerseItem[],
  matchedPlaceStems: Set<string>
): ChapterPersonCard[] {
  const bookMeta = BOOK_MAP.get(bookId);
  const testament = bookMeta?.testament ?? 'OT';
  const results: ChapterPersonCard[] = [];
  const matchedKnownStems = new Set<string>();

  // 1. Curated prosopography knowledge graph (testament-aware)
  for (const fig of COMPILED_KNOWN_FIGURES) {
    if (fig.testament && fig.testament !== testament) continue;
    if (fig.booksOnly && !fig.booksOnly.includes(bookId)) continue;

    // Avoid double-matching "Иоанн" when "Иоанн Креститель" already matched in same verse
    const verseHits = new Set<number>();
    let totalMentions = 0;

    for (const v of verses) {
      const plainRu = stripStress(v.ruText);
      const ruMatches = plainRu.match(fig.ruGlobalRe);
      if (ruMatches && ruMatches.length > 0) {
        verseHits.add(v.verse);
        totalMentions += ruMatches.length;
        for (const m of ruMatches) {
          for (const part of m.split(/\s+/)) {
            if (part.length >= 3) matchedKnownStems.add(normalizeStem(part));
          }
        }
      } else if (fig.enPattern && v.parallelText && fig.enPattern.test(v.parallelText)) {
        verseHits.add(v.verse);
        totalMentions += 1;
      }
    }

    if (verseHits.size > 0) {
      results.push({
        id: fig.id,
        nameRu: fig.nameRu,
        nameStressed: fig.nameStressed,
        nameEn: fig.nameEn,
        nameZh: fig.nameZh,
        kind: fig.kind,
        roleRu: fig.roleRu,
        roleEn: fig.roleEn,
        roleZh: fig.roleZh,
        bioRu: fig.bioRu,
        bioEn: fig.bioEn,
        bioZh: fig.bioZh,
        verses: Array.from(verseHits).sort((a, b) => a - b),
        mentions: totalMentions,
      });
    }
  }

  // If John the Baptist matched every verse that generic John matched, merge/suppress duplicate generic John
  const jb = results.find((r) => r.id === 'john_baptist');
  const jaIdx = results.findIndex((r) => r.id === 'john_apostle');
  if (jb && jaIdx >= 0) {
    const ja = results[jaIdx];
    const jbSet = new Set(jb.verses);
    const remaining = ja.verses.filter((v) => !jbSet.has(v));
    if (remaining.length === 0) {
      results.splice(jaIdx, 1);
    } else {
      ja.verses = remaining;
    }
  }

  // 2. Algorithmic mid-sentence proper-noun discovery (strictly filters out pronouns, verbs, adjectives, titles & speech starters)
  // Collect all lowercase words & stems in the chapter so capitalized common words (e.g. Свет/свет, Сын/сын, Закон/закон) are never misclassified as people
  const chapterLowerWords = new Set<string>();
  const chapterLowerStems = new Set<string>();
  for (const v of verses) {
    for (const tok of v.ruTokens) {
      const clean = stripStress(tok.clean);
      if (/^[а-яё]{3,}$/.test(clean)) {
        chapterLowerWords.add(clean);
        chapterLowerStems.add(normalizeStem(clean));
      }
    }
  }

  const discovered = new Map<string, {display: string; verses: Set<number>; count: number}>();
  for (const v of verses) {
    const tokens = v.ruTokens;
    for (let i = 1; i < tokens.length; i++) {
      const prev = tokens[i - 1];
      const tok = tokens[i];
      const clean = stripStress(tok.clean);
      if (clean.length < 3) continue;
      // Must start with uppercase Russian letter followed by lowercase
      if (!/^[А-ЯЁ][а-яё]{2,}$/.test(clean)) continue;
      // Skip sentence starters, direct-speech openers, colons, dashes, quotes, parentheses, and poetic line breaks
      if (
        /[.!?…:;«»"„“—–(\[]/.test(prev.trailingPunct) ||
        /[«»"„“—–(\[]/.test(tok.leadingPunct) ||
        /^[—–-]+$/.test(prev.raw.trim())
      ) {
        continue;
      }

      if (!isLikelyRussianPersonName(clean, chapterLowerWords, chapterLowerStems)) continue;

      const stem = normalizeStem(clean);
      if (stem.length < 2) continue;
      if (matchedKnownStems.has(stem) || matchedPlaceStems.has(stem)) continue;

      let bucket = discovered.get(stem);
      if (!bucket) {
        bucket = {display: clean, verses: new Set(), count: 0};
        discovered.set(stem, bucket);
      }
      // Prefer shorter base-looking nominative form as display label
      if (clean.length < bucket.display.length) {
        bucket.display = clean;
      }
      bucket.verses.add(v.verse);
      bucket.count += 1;
    }
  }

  const discoveredCards: ChapterPersonCard[] = Array.from(discovered.entries())
    .sort((a, b) => b[1].count - a[1].count || (Array.from(a[1].verses)[0] ?? 999) - (Array.from(b[1].verses)[0] ?? 999))
    .slice(0, 8)
    .map(([stem, info]) => {
      const sortedV = Array.from(info.verses).sort((a, b) => a - b);
      const vPreview = sortedV.slice(0, 4).join(', ') + (sortedV.length > 4 ? '…' : '');
      return {
        id: `disc_${stem}`,
        nameRu: info.display,
        nameStressed: applyStressToSentence(info.display),
        nameEn: info.display,
        nameZh: info.display,
        kind: 'discovered',
        roleRu: 'Упоминается в этой главе',
        roleEn: 'Mentioned in this chapter',
        roleZh: '本章提及的人物或名称',
        bioRu: `Встречается в тексте этой главы (${info.count}×, ст. ${vPreview}). Нажмите на номер стиха, чтобы перейти к контексту.`,
        bioEn: `Appears ${info.count}× in this chapter (vv. ${vPreview}). Tap a verse number below to jump straight to the passage.`,
        bioZh: `在本章出现 ${info.count} 次（第 ${vPreview} 节）。点击下方节号可直接定位经文。`,
        verses: sortedV,
        mentions: info.count,
      };
    });

  // Sort: primary human/group actors & Christ first, Yahweh stays near top, then discovered
  const combined = [...results, ...discoveredCards];
  combined.sort((a, b) => {
    const prio = (c: ChapterPersonCard) => (c.kind === 'discovered' ? 1 : 0);
    if (prio(a) !== prio(b)) return prio(a) - prio(b);
    return b.mentions - a.mentions;
  });

  return combined.slice(0, 14);
}

function detectPassageMode(verses: BibleVerseItem[], book: BibleBookContext): PassageModeMeta {
  const fullText = verses.map((v) => stripStress(v.ruText)).join(' ');
  const lower = fullText.toLowerCase();
  const vCount = Math.max(1, verses.length);

  const scores: Record<PassageModeId, number> = {
    narrative: 0,
    dialogue: 0,
    prayer: 0,
    teaching: 0,
    prophecy: 0,
    law: 0,
    theology: 0,
  };

  // Gentle genre priors
  if (book.genreId === 'history' || book.genreId === 'acts_history') scores.narrative += 2;
  if (book.genreId === 'law') scores.law += 1.5;
  if (book.genreId === 'poetry_wisdom') scores.prayer += 1.5;
  if (book.genreId === 'major_prophet' || book.genreId === 'minor_prophet' || book.genreId === 'apocalyptic') scores.prophecy += 2;
  if (book.genreId === 'gospel') scores.dialogue += 1.2;
  if (book.genreId === 'pauline_epistle' || book.genreId === 'general_epistle') scores.theology += 2;

  // Live lexical signals across the actual chapter text
  const countMatches = (re: RegExp) => (lower.match(re) || []).length;

  const speechHits = countMatches(/(«|сказал|ответил|говорит|спросил|воскликнул|отвечал)/giu);
  const prayerHits = countMatches(compileCyrillicRegex(/\b(господи|боже|благодар\w+|хвал\w+|славь\w*|помилуй|молил\w*|молитв\w+|аминь|аллилуйя|взыва\w+)\b/));
  const lawHits = countMatches(compileCyrillicRegex(/\b(заповед\w+|закон\w*|устав\w*|повелел\w*|жертв\w+|не\s+убивай|не\s+кради|священник\w*|очищен\w+)\b/));
  const prophecyHits = countMatches(compileCyrillicRegex(/\b(видел\w*|видени\w+|так\s+говорит|пророчеств\w*|пророк\w*|день\s+господ\w+|ангел\w*|престол\w*|знамени\w+)\b/));
  const teachingHits = countMatches(compileCyrillicRegex(/\b(притч\w+|царств\w+|мудрост\w+|разум\w+|блаженн\w+|учил\w*|наставлен\w+|подобн\w+)\b/));
  const theologyHits = countMatches(compileCyrillicRegex(/\b(ибо|потому\s+что|итак|вера|веры|верою|благодат\w+|оправд\w+|грех\w*|спасени\w+|истин\w+|любов\w+)\b/));
  const actionHits = countMatches(compileCyrillicRegex(/\b(пошёл|пошел|пришёл|пришел|вышел|вошёл|вошел|отправил\w*|перешёл|перешел|собрал\w*|прибыл\w*|послал\w*)\b/));

  scores.dialogue += (speechHits / vCount) * 4.5;
  scores.prayer += (prayerHits / vCount) * 6.0;
  scores.law += (lawHits / vCount) * 5.5;
  scores.prophecy += (prophecyHits / vCount) * 5.5;
  scores.teaching += (teachingHits / vCount) * 5.0;
  scores.theology += (theologyHits / vCount) * 4.0;
  scores.narrative += (actionHits / vCount) * 4.5;

  let best: PassageModeId = 'narrative';
  let bestScore = -1;
  for (const [id, sc] of Object.entries(scores) as Array<[PassageModeId, number]>) {
    if (sc > bestScore) {
      bestScore = sc;
      best = id;
    }
  }
  return PASSAGE_MODES[best];
}

function extractChapterKeywords(
  verses: BibleVerseItem[],
  excludeStems: Set<string>
): ChapterKeyword[] {
  const buckets = new Map<string, {bestWord: string; count: number}>();

  for (const v of verses) {
    for (const tok of v.ruTokens) {
      const clean = stripStress(tok.clean).toLowerCase();
      if (clean.length < 4 || !/^[а-яё]+$/.test(clean)) continue;
      if (RU_STOPWORDS.has(clean)) continue;
      const stem = normalizeStem(clean);
      if (stem.length < 3 || excludeStems.has(stem)) continue;

      let entry = buckets.get(stem);
      if (!entry) {
        entry = {bestWord: clean, count: 0};
        buckets.set(stem, entry);
      }
      if (clean.length < entry.bestWord.length) {
        entry.bestWord = clean;
      }
      entry.count += 1;
    }
  }

  return Array.from(buckets.values())
    .filter((b) => b.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((b) => ({
      word: b.bestWord,
      stressed: applyStressToSentence(b.bestWord),
      count: b.count,
    }));
}

interface BiblicalMotifSpec {
  id: string;
  titleRu: string;
  titleEn: string;
  titleZh: string;
  insightRu: string;
  insightEn: string;
  insightZh: string;
  ruPattern: RegExp;
  enPattern?: RegExp;
}

const BIBLICAL_MOTIFS: BiblicalMotifSpec[] = [
  {
    id: 'covenant_promise',
    titleRu: 'Завет и обетование',
    titleEn: 'Covenant & Promise',
    titleZh: '圣约与应许',
    insightRu: 'Бог связывает Себя верным обещанием — обращайте внимание на то, что Он обещает и на какой отклик зовёт.',
    insightEn: 'God binds Himself by a faithful promise—notice what He commits to do and the response He invites.',
    insightZh: '神以信实之约立下应许——留意神主动承诺了什么，以及人当如何回应。',
    ruPattern: /\b(завет\w*|обетова\w+|обеща\w+|клятв\w*|поклял\w*|наслед\w+|благослов\w+|потомств\w*)\b/iu,
    enPattern: /\b(covenant|promise|oath|swear|inherit|bless|offspring)\b/i,
  },
  {
    id: 'faith_trust',
    titleRu: 'Вера и доверие',
    titleEn: 'Faith & Trust',
    titleZh: '信心与倚靠',
    insightRu: 'В центре — выбор доверять слову Бога даже в неизвестности или страхе.',
    insightEn: 'Highlights the call to trust God’s word amid uncertainty, risk, or fear.',
    insightZh: '核心在于面对未知或恐惧时，仍然选择信靠神的话语。',
    ruPattern: /\b(вер[аыуео]й?|верил\w*|веру\w+|уверова\w+|упова\w+|надежд\w*|довери\w*|не\s+бойся|не\s+бойтесь)\b/iu,
    enPattern: /\b(faith|believe|trust|do not fear|afraid|hope)\b/i,
  },
  {
    id: 'grace_mercy',
    titleRu: 'Благодать и милость',
    titleEn: 'Grace & Mercy',
    titleZh: '恩典与怜悯',
    insightRu: 'Подчёркнуто незаслуженное милосердие Бога к слабым, заблудшим и нуждающимся.',
    insightEn: 'Emphasizes God’s unmerited compassion toward the weak, straying, or needy.',
    insightZh: '凸显神对软弱、迷失或困苦之人白白赐下的怜悯与恩慈。',
    ruPattern: /\b(благодат\w*|милост\w*|милосерд\w*|сострада\w*|помилу\w*|щедр\w*|смиловал\w*|благоволен\w*)\b/iu,
    enPattern: /\b(grace|mercy|compassion|kindness|favor)\b/i,
  },
  {
    id: 'repentance_forgiveness',
    titleRu: 'Покаяние и прощение',
    titleEn: 'Repentance & Forgiveness',
    titleZh: '悔改与赦免',
    insightRu: 'Показан путь разворота сердца от греха к очищению и восстановлению отношений с Богом.',
    insightEn: 'Traces the turn from sin toward cleansing, forgiveness, and restored fellowship.',
    insightZh: '展现内心离弃罪恶、蒙神洁净与关系恢复的道路。',
    ruPattern: /\b(покая\w+|покай\w+|прости\w*|прощен\w*|грех\w*|согреш\w+|беззакон\w*|очист\w+|омы\w+)\b/iu,
    enPattern: /\b(repent|forgive|sin|iniquity|cleanse|transgression)\b/i,
  },
  {
    id: 'kingdom_reign',
    titleRu: 'Царство и власть Бога',
    titleEn: 'God’s Kingdom & Reign',
    titleZh: '神的国度与主权',
    insightRu: 'В фокусе вопрос: чьей власти подчинён мир и каков характер истинного Царства Божьего.',
    insightEn: 'Centers on true sovereignty—who really rules history and what God’s Kingdom looks like.',
    insightZh: '聚焦于真正的主权：谁掌管历史，以及神国度的样式。',
    ruPattern: /\b(царств\w*|царстви\w*|престол\w*|власт\w*|господств\w*|воцар\w+|царь\w*|царя\w*)\b/iu,
    enPattern: /\b(kingdom|throne|reign|authority|king)\b/i,
  },
  {
    id: 'worship_holiness',
    titleRu: 'Святость и поклонение',
    titleEn: 'Holiness & Worship',
    titleZh: '圣洁与敬拜',
    insightRu: 'Отрывок раскрывает благоговение перед святым Богом, подлинное поклонение и посвящение.',
    insightEn: 'Draws attention to reverence before a holy God, genuine worship, and consecration.',
    insightZh: '揭示在圣洁之神面前的敬畏之心、真实敬拜与分别为圣。',
    ruPattern: /\b(свят\w+|хвал\w+|слав[аыуео]й?|прослав\w+|поклон\w+|жертвенник\w*|храм\w*|святилищ\w*|псалм\w*|песн\w*)\b/iu,
    enPattern: /\b(holy|praise|glory|worship|altar|temple|sanctuary)\b/i,
  },
  {
    id: 'prayer_cry',
    titleRu: 'Молитва и обращение к Богу',
    titleEn: 'Prayer & Calling on God',
    titleZh: '祷告与呼求神',
    insightRu: 'Звучит честный разговор с Богом — просьба о помощи, заступничество или благодарность.',
    insightEn: 'Features honest prayer—crying out for help, interceding for others, or giving thanks.',
    insightZh: '呈现向神敞开心扉的对话——呼求帮助、代求或献上感恩。',
    ruPattern: /\b(молил\w*|молитв\w*|молю\w*|взыва\w+|воззвал\w*|услыш\w+|благодар\w+|прошен\w*|мольб\w*)\b/iu,
    enPattern: /\b(pray|prayer|cried out|hear me|thanksgiving)\b/i,
  },
  {
    id: 'wisdom_word',
    titleRu: 'Мудрость, слово и заповеди',
    titleEn: 'Wisdom, Word & Teaching',
    titleZh: '智慧、真道与教导',
    insightRu: 'Даны практические ориентиры: как Божье слово и мудрость формируют повседневные решения.',
    insightEn: 'Offers practical guidance on how God’s word and wisdom shape everyday choices.',
    insightZh: '提供切实的生活指引，说明神的话语与智慧如何塑造日常抉择。',
    ruPattern: /\b(мудрост\w*|мудр\w+|разум\w*|заповед\w+|закон\w*|устав\w*|наставлен\w*|притч\w*|истин\w+|учени\w+)\b/iu,
    enPattern: /\b(wisdom|wise|understanding|commandment|law|parable|truth|teaching)\b/i,
  },
  {
    id: 'love_care',
    titleRu: 'Любовь и забота о ближнем',
    titleEn: 'Love & Care for Others',
    titleZh: '爱与关怀邻舍',
    insightRu: 'Вера проверяется в отношениях — через любовь, единство и защиту уязвимых.',
    insightEn: 'Shows faith lived out through love, unity, generosity, and care for the vulnerable.',
    insightZh: '显明信心落实在关系之中——以爱、合一和怜悯扶持弱小者。',
    ruPattern: /\b(любов\w*|люби\w+|возлюб\w+|ближн\w+|милостын\w*|нищ\w+|бедн\w+|сирот\w*|вдов\w*|единств\w*)\b/iu,
    enPattern: /\b(love|neighbor|poor|orphan|widow|unity|brother)\b/i,
  },
  {
    id: 'trial_endurance',
    titleRu: 'Испытания и стойкость',
    titleEn: 'Trials & Perseverance',
    titleZh: '试炼与坚忍',
    insightRu: 'Конфликт, давление или страдание не выходят из-под контроля Бога, а закаляют верность.',
    insightEn: 'Opposition or suffering is not wasted—God sustains faithfulness through pressure.',
    insightZh: '逼迫、苦难或冲突并非失控，神在压力中保守并熬炼信徒的忠心。',
    ruPattern: /\b(скорб\w*|страда\w+|терпен\w*|испытан\w*|гонен\w*|враг\w*|темниц\w*|узы|слез\w*|слёз\w*|плач\w*)\b/iu,
    enPattern: /\b(affliction|suffer|endure|trial|persecut|prison|enemy|tears)\b/i,
  },
  {
    id: 'deliverance_power',
    titleRu: 'Избавление и Божья сила',
    titleEn: 'Deliverance & Divine Power',
    titleZh: '拯救与神的大能',
    insightRu: 'Бог вмешивается в историю, чтобы освободить, исцелить и подтвердить Своё присутствие.',
    insightEn: 'God steps in actively to rescue, heal, and demonstrate His living power.',
    insightZh: '神主动介入历史施行拯救与医治，彰显祂活泼的大能。',
    ruPattern: /\b(избав\w+|освобод\w+|исцел\w+|чудес\w*|чудо|знамен\w+|спасен\w*|спасител\w*|побед\w+|воскрес\w+)\b/iu,
    enPattern: /\b(deliver|rescue|heal|miracle|sign|salvation|victory|resurrection)\b/i,
  },
  {
    id: 'justice_judgment',
    titleRu: 'Справедливость и суд',
    titleEn: 'Justice & Judgment',
    titleZh: '公义与审判',
    insightRu: 'Зло и несправедливость не остаются без ответа — Бог судит правдой и защищает угнетённых.',
    insightEn: 'Evil and injustice do not go unanswered; God judges righteously and defends the oppressed.',
    insightZh: '罪恶与不公不会不了了之——神按公义施行审判，为受压者伸冤。',
    ruPattern: /\b(суд[ауео]?м?|судил\w*|судь\w+|праведн\w+|нечестив\w*|возда\w+|облича\w+|гнев\w*|правд\w+)\b/iu,
    enPattern: /\b(judge|judgment|righteous|wicked|justice|wrath)\b/i,
  },
  {
    id: 'mission_witness',
    titleRu: 'Свидетельство и миссия',
    titleEn: 'Witness & Mission',
    titleZh: '见证与宣教',
    insightRu: 'Весть о Боге выходит за прежние границы — к новым городам, людям и народам.',
    insightEn: 'God’s message crosses boundaries to reach new cities, households, and nations.',
    insightZh: '神的福音跨越疆界，临到新的城市、家庭与万民。',
    ruPattern: /\b(проповед\w+|благовест\w+|свидетел\w+|язычник\w*|народ\w+|крести\w+|церкв\w*|обратил\w*)\b/iu,
    enPattern: /\b(preach|gospel|witness|gentiles|nations|baptiz|church)\b/i,
  },
  {
    id: 'creation_life',
    titleRu: 'Творение, свет и жизнь',
    titleEn: 'Creation, Light & Life',
    titleZh: '创造、光与生命',
    insightRu: 'Образы света, воды, земли и дыхания напоминают о Боге как Источнике жизни.',
    insightEn: 'Imagery of light, water, earth, and breath points back to God as the Source of life.',
    insightZh: '光、水、大地与气息等意象指向赐生命之源的造物主。',
    ruPattern: /\b(сотвор\w+|создал\w*|творени\w+|свет[ауео]?м?|тьм[аыуеой]+|жизн\w+|дыхан\w+|живой|живую)\b/iu,
    enPattern: /\b(creat|light|darkness|life|breath|living)\b/i,
  },
  {
    id: 'sacrifice_redemption',
    titleRu: 'Жертва и искупление',
    titleEn: 'Sacrifice & Redemption',
    titleZh: '献祭与救赎',
    insightRu: 'Раскрывается цена примирения с Богом — через жертву, кровь завета и искупление.',
    insightEn: 'Illuminates the cost of reconciliation with God through sacrifice, blood, and redemption.',
    insightZh: '阐明与神和好所需的代价——藉着献祭、立约之血与代赎。',
    ruPattern: /\b(жертв\w+|кров\w+|агнец\w*|агнц\w*|распя\w+|крест\w*|искуп\w+|выкуп\w*|умер\w*|смерт\w*)\b/iu,
    enPattern: /\b(sacrifice|blood|lamb|crucif|cross|redeem|death)\b/i,
  },
  {
    id: 'hope_renewal',
    titleRu: 'Надежда и обновление',
    titleEn: 'Hope & Renewal',
    titleZh: '盼望与更新',
    insightRu: 'Взгляд устремлён вперёд — к Божьему утешению, радости и вечному обновлению.',
    insightEn: 'Lifts the horizon forward toward God’s comfort, joy, and lasting renewal.',
    insightZh: '将目光引向未来——神的安慰、喜乐与永恒的更新。',
    ruPattern: /\b(вечн\w+|грядущ\w+|небесн\w+|утеш\w+|радост\w+|радуй\w+|венец\w*|обнов\w+|новое\s+небо)\b/iu,
    enPattern: /\b(eternal|everlasting|comfort|joy|rejoice|crown|renew|heavenly)\b/i,
  },
];

const COMPILED_MOTIFS = BIBLICAL_MOTIFS.map((m) => ({
  ...m,
  ruGlobalRe: compileCyrillicRegex(m.ruPattern, 'giu'),
}));

const DISCOURSE_SHIFT_RE = compileCyrillicRegex(
  /^\s*(после\s+(этого|сего|того)|затем|тогда|между\s+тем|на\s+другой\s+день|в\s+то\s+время|в\s+те\s+дни|итак|поэтому|однако|но\s+вот|вот\b|и\s+было|и\s+сказал\s+господь|послушайте|слушайте|а\s+[А-ЯЁ])/i,
  'iu'
);

const ANCHOR_SIGNAL_RE = compileCyrillicRegex(
  /\b(ибо|потому\s+что|истинно|блаженн\w+|я\s+есмь|возлюби\w*|не\s+бойся|не\s+бойтесь|завет\w*|спасени\w+|благодат\w+|царств\w+|обеща\w+|заповед\w+|вер[аыуео]й?|любов\w+|истин\w+)\b/i,
  'giu'
);

const BEAT_ACTION_SIGNALS: Array<{
  id: 'prayer' | 'command' | 'promise' | 'warning' | 'dialogue' | 'teaching' | 'action';
  re: RegExp;
  labelRu: string;
  labelEn: string;
  labelZh: string;
}> = [
  {
    id: 'prayer',
    re: compileCyrillicRegex(/\b(господи|боже|молил\w*|молитв\w*|благодар\w+|хвал\w+|взыва\w+|помилуй)\b/),
    labelRu: 'Обращение к Богу и молитва',
    labelEn: 'Prayer & address to God',
    labelZh: '向神祷告与呼求',
  },
  {
    id: 'command',
    re: compileCyrillicRegex(/\b(повелел\w*|заповед\w+|должен|должны|не\s+делай|исполняй\w*|слушай\w*|соблюдай\w*)\b/),
    labelRu: 'Повеление и ориентир',
    labelEn: 'Command & instruction',
    labelZh: '吩咐与诫命指引',
  },
  {
    id: 'promise',
    re: compileCyrillicRegex(/\b(благослов\w+|обеща\w+|завет\w*|не\s+бойся|не\s+бойтесь|дам\s+тебе|спас\w+|утеш\w+)\b/),
    labelRu: 'Обетование и поддержка',
    labelEn: 'Promise & reassurance',
    labelZh: '应许与安慰扶持',
  },
  {
    id: 'warning',
    re: compileCyrillicRegex(/\b(горе\b|суд\w*|погиб\w*|берегитесь|остерегай\w*|гнев\w*|наказан\w*|облича\w+)\b/),
    labelRu: 'Предостережение и обличение',
    labelEn: 'Warning & confrontation',
    labelZh: '警戒与责备',
  },
  {
    id: 'teaching',
    re: compileCyrillicRegex(/\b(притч\w*|учил\w*|ибо|потому\s+что|итак|царств\w*|мудрост\w*|блаженн\w+|истин\w+)\b/),
    labelRu: 'Объяснение и наставление',
    labelEn: 'Teaching & explanation',
    labelZh: '教导与阐明真理',
  },
  {
    id: 'dialogue',
    re: /(«|сказал|ответил|спросил|говорит|обратился|воскликнул)/giu,
    labelRu: 'Живой диалог и прямая речь',
    labelEn: 'Dialogue & direct speech',
    labelZh: '对话与直接宣讲',
  },
  {
    id: 'action',
    re: compileCyrillicRegex(/\b(пришёл|пришел|пошёл|пошел|вышел|вошёл|вошел|прибыл\w*|отправил\w*|исцел\w*|собрал\w*|послал\w*|сделал\w*)\b/),
    labelRu: 'Развитие событий',
    labelEn: 'Key movement & action',
    labelZh: '事件推进与行动',
  },
];

function trimCleanExcerpt(text: string, maxLen = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen);
  const lastStop = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '), slice.lastIndexOf('; '));
  if (lastStop >= 60) return slice.slice(0, lastStop + 1).trim();
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > 45 ? slice.slice(0, lastSpace) : slice).replace(/[,:;\-–—]+$/, '').trim()}…`;
}

function detectChapterMotifs(verses: BibleVerseItem[]): ChapterMotifHit[] {
  if (!verses.length) return [];
  const hits: ChapterMotifHit[] = [];

  for (const motif of COMPILED_MOTIFS) {
    const matchedVerses: number[] = [];
    let totalMatches = 0;

    for (const v of verses) {
      const ruPlain = stripStress(v.ruText);
      const ruHits = ruPlain.match(motif.ruGlobalRe);
      if (ruHits && ruHits.length > 0) {
        matchedVerses.push(v.verse);
        totalMatches += ruHits.length;
      } else if (motif.enPattern && v.parallelText && motif.enPattern.test(v.parallelText)) {
        matchedVerses.push(v.verse);
        totalMatches += 1;
      }
    }

    if (matchedVerses.length > 0) {
      // Score favors breadth across multiple verses plus total intensity
      const score = matchedVerses.length * 1.6 + totalMatches * 0.7;
      hits.push({
        id: motif.id,
        titleRu: motif.titleRu,
        titleEn: motif.titleEn,
        titleZh: motif.titleZh,
        insightRu: motif.insightRu,
        insightEn: motif.insightEn,
        insightZh: motif.insightZh,
        verses: matchedVerses,
        score,
      });
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, 4);
}

function buildChapterBeats(
  verses: BibleVerseItem[],
  people: ChapterPersonCard[],
  places: ChapterPlaceCard[],
  keywords: ChapterKeyword[],
  motifs: ChapterMotifHit[]
): ChapterBeat[] {
  const n = verses.length;
  if (n === 0) return [];

  const targetBeats = n <= 5 ? 1 : n <= 14 ? 2 : n <= 32 ? 3 : 4;
  const splitIndices: number[] = [0];

  if (targetBeats > 1) {
    // Precompute actor/place sets per verse index to detect scene changes
    const verseEntitySets: Array<Set<string>> = verses.map((v) => {
      const s = new Set<string>();
      for (const p of people) {
        if (p.id !== 'yahweh' && p.verses.includes(v.verse)) s.add(p.id);
      }
      for (const pl of places) {
        if (pl.verses.includes(v.verse)) s.add(`pl_${pl.id}`);
      }
      return s;
    });

    for (let b = 1; b < targetBeats; b++) {
      const ideal = Math.round((n * b) / targetBeats);
      const minIdx = Math.max(splitIndices[splitIndices.length - 1] + 2, ideal - Math.max(2, Math.floor(n * 0.14)));
      const maxIdx = Math.min(n - 2, ideal + Math.max(2, Math.floor(n * 0.14)));

      let bestIdx = Math.min(maxIdx, Math.max(minIdx, ideal));
      let bestScore = -999;

      for (let i = minIdx; i <= maxIdx; i++) {
        let score = -Math.abs(i - ideal) * 0.35;
        const plain = stripStress(verses[i].ruText);
        if (DISCOURSE_SHIFT_RE.test(plain)) score += 3.0;
        // New entity entering scene
        const prevEntities = verseEntitySets[i - 1];
        for (const ent of verseEntitySets[i]) {
          if (!prevEntities.has(ent)) score += 1.4;
        }
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      splitIndices.push(bestIdx);
    }
  }
  splitIndices.push(n);

  const kwStems = new Set(keywords.map((k) => normalizeStem(k.word)));
  const motifVerseMap = new Map<number, ChapterMotifHit[]>();
  for (const m of motifs) {
    for (const vNum of m.verses) {
      const arr = motifVerseMap.get(vNum) || [];
      arr.push(m);
      motifVerseMap.set(vNum, arr);
    }
  }

  const stageLabels = (idx: number, total: number): {ru: string; en: string; zh: string} => {
    if (total === 1) return {ru: 'Весь отрывок', en: 'Full Passage', zh: '全章主线'};
    if (idx === 0) return {ru: 'Завязка', en: 'Opening', zh: '开篇引入'};
    if (idx === total - 1) return {ru: 'Итог главы', en: 'Resolution', zh: '收束与回应'};
    if (total === 3) return {ru: 'Ключевой поворот', en: 'Core Turning Point', zh: '核心展开'};
    return idx === 1
      ? {ru: 'Развитие', en: 'Development', zh: '脉络推进'}
      : {ru: 'Кульминация', en: 'Climax', zh: '高潮转折'};
  };

  const beats: ChapterBeat[] = [];
  const beatCount = splitIndices.length - 1;

  for (let b = 0; b < beatCount; b++) {
    const slice = verses.slice(splitIndices[b], splitIndices[b + 1]);
    if (!slice.length) continue;

    const startVerse = slice[0].verse;
    const endVerse = slice[slice.length - 1].verse;
    const verseNumSet = new Set(slice.map((v) => v.verse));

    // People & places specifically active in this beat
    const beatPeople = people
      .filter((p) => p.verses.some((vn) => verseNumSet.has(vn)))
      .sort((a, bCard) => (a.id === 'yahweh' ? 1 : 0) - (bCard.id === 'yahweh' ? 1 : 0) || bCard.mentions - a.mentions)
      .slice(0, 3);
    const beatPlaces = places.filter((pl) => pl.verses.some((vn) => verseNumSet.has(vn))).slice(0, 2);

    // Dominant action/discourse signal in this beat
    const joinedRu = slice.map((v) => stripStress(v.ruText)).join(' ');
    let bestAction = BEAT_ACTION_SIGNALS[BEAT_ACTION_SIGNALS.length - 1];
    let bestActionHits = 0;
    for (const sig of BEAT_ACTION_SIGNALS) {
      const hits = (joinedRu.match(sig.re) || []).length;
      const weighted = sig.id === 'dialogue' ? hits * 0.65 : hits;
      if (weighted > bestActionHits) {
        bestActionHits = weighted;
        bestAction = sig;
      }
    }

    // Top motif inside this beat
    const beatMotifCounts = new Map<string, {motif: ChapterMotifHit; count: number}>();
    for (const v of slice) {
      for (const m of motifVerseMap.get(v.verse) || []) {
        const cur = beatMotifCounts.get(m.id);
        if (cur) cur.count += 1;
        else beatMotifCounts.set(m.id, {motif: m, count: 1});
      }
    }
    const topBeatMotif = Array.from(beatMotifCounts.values()).sort((a, bC) => bC.count - a.count)[0]?.motif ?? null;

    // Pick highest-salience verse inside this beat as its anchor excerpt
    let bestVerse = slice[0];
    let bestVerseScore = -999;
    for (const v of slice) {
      const plain = stripStress(v.ruText).trim();
      let sc = 0;
      if (plain.length >= 45 && plain.length <= 210) sc += 3;
      else if (plain.length < 30) sc -= 2;
      else if (plain.length > 280) sc -= 1;

      for (const p of beatPeople) {
        if (p.verses.includes(v.verse)) sc += 1.4;
      }
      for (const pl of beatPlaces) {
        if (pl.verses.includes(v.verse)) sc += 1.2;
      }
      for (const tok of v.ruTokens) {
        const clean = stripStress(tok.clean);
        if (clean.length >= 4 && kwStems.has(normalizeStem(clean))) sc += 0.9;
      }
      sc += (motifVerseMap.get(v.verse)?.length ?? 0) * 1.5;
      sc += ((plain.match(ANCHOR_SIGNAL_RE) || []).length) * 1.1;

      if (sc > bestVerseScore) {
        bestVerseScore = sc;
        bestVerse = v;
      }
    }

    // Compose crisp trilingual cue for this beat
    const peopleRu = beatPeople.map((p) => p.nameRu).join(', ');
    const peopleEn = beatPeople.map((p) => p.nameEn).join(', ');
    const peopleZh = beatPeople.map((p) => p.nameZh).join('、');

    const placeRu = beatPlaces[0]?.nameRu;
    const placeEn = beatPlaces[0]?.nameEn;
    const placeZh = beatPlaces[0]?.nameZh;

    const cuePartsRu = [bestAction.labelRu];
    if (peopleRu) cuePartsRu.push(`участники: ${peopleRu}`);
    if (placeRu) cuePartsRu.push(`место: ${placeRu}`);
    if (topBeatMotif) cuePartsRu.push(`тема — ${topBeatMotif.titleRu.toLowerCase()}`);

    const cuePartsEn = [bestAction.labelEn];
    if (peopleEn) cuePartsEn.push(`focus: ${peopleEn}`);
    if (placeEn) cuePartsEn.push(`at ${placeEn}`);
    if (topBeatMotif) cuePartsEn.push(`theme: ${topBeatMotif.titleEn.toLowerCase()}`);

    const cuePartsZh = [bestAction.labelZh];
    if (peopleZh) cuePartsZh.push(`涉及：${peopleZh}`);
    if (placeZh) cuePartsZh.push(`地点：${placeZh}`);
    if (topBeatMotif) cuePartsZh.push(`主题：${topBeatMotif.titleZh}`);

    const stage = stageLabels(b, beatCount);
    beats.push({
      index: b,
      startVerse,
      endVerse,
      anchorVerse: bestVerse.verse,
      stageRu: stage.ru,
      stageEn: stage.en,
      stageZh: stage.zh,
      cueRu: cuePartsRu.join(' · '),
      cueEn: cuePartsEn.join(' · '),
      cueZh: cuePartsZh.join(' · '),
      excerptRu: trimCleanExcerpt(bestVerse.ruText, 165),
      excerptParallel: trimCleanExcerpt(bestVerse.parallelText || '', 165),
      peopleNamesRu: beatPeople.map((p) => p.nameRu),
      placeNamesRu: beatPlaces.map((pl) => pl.nameRu),
    });
  }

  return beats;
}

function pickChapterAnchorVerse(
  verses: BibleVerseItem[],
  motifs: ChapterMotifHit[],
  keywords: ChapterKeyword[],
  people: ChapterPersonCard[]
): ChapterAnchorVerse | null {
  if (!verses.length) return null;

  const kwStems = new Set(keywords.map((k) => normalizeStem(k.word)));
  const topPeopleIds = new Set(people.slice(0, 3).map((p) => p.id));

  let winner = verses[0];
  let winnerScore = -999;
  let winnerMotif: ChapterMotifHit | null = null;

  for (const v of verses) {
    const plain = stripStress(v.ruText).trim();
    let score = 0;

    // Prefer complete, quotable verse lengths
    if (plain.length >= 55 && plain.length <= 200) score += 4;
    else if (plain.length >= 35 && plain.length <= 260) score += 2;
    else score -= 2;

    // Avoid pure list/number verses
    if ((plain.match(/,/g) || []).length >= 5) score -= 2.5;

    let matchedTopMotif: ChapterMotifHit | null = null;
    for (const m of motifs) {
      if (m.verses.includes(v.verse)) {
        score += 2.6;
        if (!matchedTopMotif) matchedTopMotif = m;
      }
    }

    const signalHits = (plain.match(ANCHOR_SIGNAL_RE) || []).length;
    score += Math.min(4, signalHits) * 1.8;

    for (const tok of v.ruTokens) {
      const clean = stripStress(tok.clean);
      if (clean.length >= 4 && kwStems.has(normalizeStem(clean))) score += 1.0;
    }

    for (const p of people) {
      if (topPeopleIds.has(p.id) && p.verses.includes(v.verse)) score += 0.9;
    }

    if (score > winnerScore) {
      winnerScore = score;
      winner = v;
      winnerMotif = matchedTopMotif;
    }
  }

  const reasonRu = winnerMotif
    ? `Стих ${winner.verse} концентрирует главную тему главы — «${winnerMotif.titleRu}».`
    : `Стих ${winner.verse} точнее всего передаёт смысловой центр этой главы.`;
  const reasonEn = winnerMotif
    ? `Verse ${winner.verse} crystallizes the chapter’s core theme: ${winnerMotif.titleEn}.`
    : `Verse ${winner.verse} captures the thematic center of this chapter.`;
  const reasonZh = winnerMotif
    ? `第 ${winner.verse} 节集中体现了本章的核心主题——「${winnerMotif.titleZh}」。`
    : `第 ${winner.verse} 节最集中地概括了本章的核心信息。`;

  return {
    verse: winner.verse,
    textRu: trimCleanExcerpt(winner.ruText, 220),
    textParallel: trimCleanExcerpt(winner.parallelText || '', 220),
    reasonRu,
    reasonEn,
    reasonZh,
  };
}

function buildChapterBrief(params: {
  book: BibleBookContext;
  chapter: number;
  totalChapters: number;
  currentSection: BookSectionArc;
  prevSection: BookSectionArc | null;
  nextSection: BookSectionArc | null;
  passageMode: PassageModeMeta;
  verses: BibleVerseItem[];
  people: ChapterPersonCard[];
  places: ChapterPlaceCard[];
  keywords: ChapterKeyword[];
}): ChapterBrief {
  const {
    book,
    chapter,
    totalChapters,
    currentSection,
    prevSection,
    nextSection,
    passageMode,
    verses,
    people,
    places,
    keywords,
  } = params;

  const motifs = detectChapterMotifs(verses);
  const beats = buildChapterBeats(verses, people, places, keywords, motifs);
  const anchorVerse = pickChapterAnchorVerse(verses, motifs, keywords, people);

  const leadPeople = people.filter((p) => p.id !== 'yahweh').slice(0, 3);
  const leadPlaces = places.slice(0, 2);
  const topMotifs = motifs.slice(0, 2);

  // 1. Rich "What is happening in this chapter" narrative synthesis
  const actorsRu = leadPeople.length > 0 ? ` В центре событий — ${leadPeople.map((p) => p.nameRu).join(', ')}.` : '';
  const actorsEn = leadPeople.length > 0 ? ` Key figures here are ${leadPeople.map((p) => p.nameEn).join(', ')}.` : '';
  const actorsZh = leadPeople.length > 0 ? ` 本章核心人物包括${leadPeople.map((p) => p.nameZh).join('、')}。` : '';

  const settingRu = leadPlaces.length > 0 ? ` Действие разворачивается вокруг ${leadPlaces.map((p) => p.nameRu).join(' и ')}.` : '';
  const settingEn = leadPlaces.length > 0 ? ` The scene connects to ${leadPlaces.map((p) => p.nameEn).join(' and ')}.` : '';
  const settingZh = leadPlaces.length > 0 ? ` 场景关联地点为${leadPlaces.map((p) => p.nameZh).join('、')}。` : '';

  const motifLineRu = topMotifs.length > 0 ? ` Главный смысловой акцент — ${topMotifs.map((m) => m.titleRu.toLowerCase()).join(' и ')}.` : '';
  const motifLineEn = topMotifs.length > 0 ? ` Main spiritual focus: ${topMotifs.map((m) => m.titleEn.toLowerCase()).join(' & ')}.` : '';
  const motifLineZh = topMotifs.length > 0 ? ` 核心属灵重点在于${topMotifs.map((m) => m.titleZh).join('与')}。` : '';

  const happeningRu = `В главе ${chapter} раскрывается часть книги «${currentSection.titleRu}» — текст звучит как ${passageMode.labelRu.toLowerCase()}.${actorsRu}${settingRu}${motifLineRu}`;
  const happeningEn = `Chapter ${chapter} unfolds the book’s movement “${currentSection.titleEn}” through ${passageMode.labelEn.toLowerCase()}.${actorsEn}${settingEn}${motifLineEn}`;
  const happeningZh = `第 ${chapter} 章展开全卷「${currentSection.titleZh}」这一段落，以${passageMode.labelZh}为主线。${actorsZh}${settingZh}${motifLineZh}`;

  // 2. "Why this passage is here" — Chapter 1 introduces the book's purpose; Chapters 2..N NEVER repeat book boilerplate!
  const whyWrittenRu =
    totalChapters === 1
      ? `${book.purposeRu} Адресовано: ${book.audienceRu}.`
      : chapter === 1
        ? `Открывающая глава книги: ${book.purposeRu}`
        : chapter === totalChapters
          ? `Финальная глава книги — подводит смысловой итог раздела «${currentSection.titleRu}» и завершает повествование.`
          : chapter === currentSection.startCh && prevSection
            ? `Здесь начинается новый поворот книги — переход от раздела «${prevSection.titleRu}» к части «${currentSection.titleRu}».`
            : chapter === currentSection.endCh && nextSection
              ? `Завершающая глава раздела «${currentSection.titleRu}», подготавливающая переход к «${nextSection.titleRu}».`
              : `Развивает линию раздела «${currentSection.titleRu}» (гл. ${currentSection.startCh}–${currentSection.endCh}) через ${passageMode.labelRu.toLowerCase()}.`;

  const whyWrittenEn =
    totalChapters === 1
      ? `${book.purposeEn} Written for: ${book.audienceEn}.`
      : chapter === 1
        ? `Opening chapter of the book: ${book.purposeEn}`
        : chapter === totalChapters
          ? `Closing chapter of the book — brings “${currentSection.titleEn}” and the entire message to resolution.`
          : chapter === currentSection.startCh && prevSection
            ? `Marks a new turning point in the book, shifting from “${prevSection.titleEn}” into “${currentSection.titleEn}.”`
            : chapter === currentSection.endCh && nextSection
              ? `Wraps up “${currentSection.titleEn}” and bridges into the next movement, “${nextSection.titleEn}.”`
              : `Advances the movement “${currentSection.titleEn}” (Ch. ${currentSection.startCh}–${currentSection.endCh}) via ${passageMode.labelEn.toLowerCase()}.`;

  const whyWrittenZh =
    totalChapters === 1
      ? `${book.purposeZh} 最初读者：${book.audienceZh}。`
      : chapter === 1
        ? `全卷开篇第一章：${book.purposeZh}`
        : chapter === totalChapters
          ? `全卷终章——收束「${currentSection.titleZh}」并将整卷书的信息推向总结。`
          : chapter === currentSection.startCh && prevSection
            ? `本章开启新的段落转折，从「${prevSection.titleZh}」转入「${currentSection.titleZh}」。`
            : chapter === currentSection.endCh && nextSection
              ? `本章为「${currentSection.titleZh}」收尾，并引向下一段「${nextSection.titleZh}」。`
              : `本章在「${currentSection.titleZh}」（第 ${currentSection.startCh}–${currentSection.endCh} 章）中以${passageMode.labelZh}推进主线。`;

  // 3. 100% Chapter-Specific Insights (extracted directly from THIS chapter's actual verses — zero generic era/genre repetition!)
  const chapterInsights: ChapterInsight[] = [];

  // Insight A: Central question asked inside THIS chapter (if any verse contains a real question)
  const questionVerses = verses.filter((v) => /\?/.test(v.ruText) && stripStress(v.ruText).trim().length >= 25);
  if (questionVerses.length > 0) {
    // Pick the most substantive question verse (preferring mid-length questions with actors/motifs)
    const bestQ = questionVerses.reduce((best, cur) => {
      const lenScore = (t: string) => (t.length >= 35 && t.length <= 160 ? 3 : 1);
      return lenScore(cur.ruText) > lenScore(best.ruText) ? cur : best;
    }, questionVerses[0]);
    const qRu = trimCleanExcerpt(bestQ.ruText, 125);
    const qPar = trimCleanExcerpt(bestQ.parallelText || bestQ.ruText, 125);
    chapterInsights.push({
      id: 'chapter_question',
      labelRu: questionVerses.length > 1 ? `Ключевой вопрос главы (всего ${questionVerses.length})` : 'Ключевой вопрос главы',
      labelEn: questionVerses.length > 1 ? `Key Question (${questionVerses.length} in chapter)` : 'Key Question in Chapter',
      labelZh: questionVerses.length > 1 ? `本章核心发问（共 ${questionVerses.length} 处）` : '本章核心发问',
      textRu: `«${qRu}»`,
      textEn: `“${/[A-Za-z]{4,}/.test(qPar) ? qPar : qRu}”`,
      textZh: `「${/[\u4e00-\u9fff]/.test(qPar) ? qPar : qRu}」`,
      verse: bestQ.verse,
    });
  }

  // Insight B: Turning-point / contrast verse inside THIS chapter (e.g. "Но...", "А Я говорю вам...", "Однако...")
  const pivotRe = compileCyrillicRegex(/\b(а\s+я\s+говорю\s+вам|но\s+(бог|господь|иисус|он|они|вы|я)|однако|вдруг|внезапно|напротив|вместо)\b/i, 'iu');
  const pivotVerse = verses.find(
    (v) =>
      v.verse !== anchorVerse?.verse &&
      v.verse !== questionVerses[0]?.verse &&
      pivotRe.test(stripStress(v.ruText)) &&
      stripStress(v.ruText).length >= 35
  );
  if (pivotVerse) {
    const pRu = trimCleanExcerpt(pivotVerse.ruText, 125);
    const pPar = trimCleanExcerpt(pivotVerse.parallelText || pivotVerse.ruText, 125);
    chapterInsights.push({
      id: 'chapter_pivot',
      labelRu: 'Поворотный момент в тексте',
      labelEn: 'Turning Point in Passage',
      labelZh: '本章关键转折',
      textRu: `«${pRu}»`,
      textEn: `“${/[A-Za-z]{4,}/.test(pPar) ? pPar : pRu}”`,
      textZh: `「${/[\u4e00-\u9fff]/.test(pPar) ? pPar : pRu}」`,
      verse: pivotVerse.verse,
    });
  }

  // Insight C: Direct speech / dialogue ratio OR concrete opening-to-closing arc of THIS chapter
  const speechCount = verses.filter((v) => /[«"]|сказал|ответил|говорит|воскликнул/iu.test(stripStress(v.ruText))).length;
  const speechPct = Math.round((speechCount / Math.max(1, verses.length)) * 100);
  if (speechPct >= 45 && chapterInsights.length < 3) {
    chapterInsights.push({
      id: 'chapter_speech_ratio',
      labelRu: 'Структура главы',
      labelEn: 'Chapter Structure',
      labelZh: '本章结构特点',
      textRu: `Почти половина главы (${speechPct}% стихов) — живая прямая речь и диалог.`,
      textEn: `Direct speech and dialogue carry ${speechPct}% of the verses in this chapter.`,
      textZh: `本章约 ${speechPct}% 的经节为直接对话或讲论。`,
    });
  }

  // Insight D: Most repeated Russian words in THIS chapter (concrete lexical fingerprint of this chapter)
  if (keywords.length >= 2 && chapterInsights.length < 3) {
    const topKw = keywords.slice(0, 4).map((k) => `${k.stressed} (${k.count}×)`).join(', ');
    chapterInsights.push({
      id: 'chapter_lexicon',
      labelRu: 'Слова-магниты этой главы',
      labelEn: 'Repeated Words in This Chapter',
      labelZh: '本章高频核心词',
      textRu: `Чаще всего повторяются: ${topKw}.`,
      textEn: `Most repeated words here: ${topKw}.`,
      textZh: `本章反复出现的关键词：${topKw}。`,
    });
  }

  return {
    happeningRu,
    happeningEn,
    happeningZh,
    whyWrittenRu,
    whyWrittenEn,
    whyWrittenZh,
    chapterInsights: chapterInsights.slice(0, 3),
    beats,
    motifs,
    anchorVerse,
  };
}

export function analyzeChapterContext(
  bookId: number,
  chapter: number,
  verses: BibleVerseItem[],
  mapPayload: BibleMapPayload | null
): ChapterContextAnalysis {
  const bookMeta = BOOK_MAP.get(bookId);
  const totalChapters = bookMeta?.chapters ?? 1;
  const book = getBookContext(bookId);
  const genre = BIBLE_GENRES[book.genreId];
  const era = BIBLE_TIMELINE_ERA_MAP.get(book.eraId)!;
  const contemporaryBookIds = getBooksInEra(book.eraId).filter((id) => id !== bookId);

  // Locate current literary division within the book
  let secIdx = book.sections.findIndex((s) => chapter >= s.startCh && chapter <= s.endCh);
  if (secIdx < 0) secIdx = 0;
  const currentSection = book.sections[secIdx];
  const prevSection = secIdx > 0 ? book.sections[secIdx - 1] : null;
  const nextSection = secIdx < book.sections.length - 1 ? book.sections[secIdx + 1] : null;

  const places = extractChapterPlaces(bookId, chapter, verses, mapPayload);
  const placeStems = new Set<string>();
  for (const p of places) {
    for (const part of stripStress(p.nameRu).split(/\s+/)) {
      if (part.length >= 3) placeStems.add(normalizeStem(part));
    }
  }

  const people = extractChapterPeople(bookId, verses, placeStems);
  const excludeForKeywords = new Set<string>(placeStems);
  for (const p of people) {
    for (const part of stripStress(p.nameRu).split(/[\s()/]+/)) {
      if (part.length >= 3) excludeForKeywords.add(normalizeStem(part));
    }
  }

  const keywords = extractChapterKeywords(verses, excludeForKeywords);
  const passageMode = detectPassageMode(verses, book);

  const brief = buildChapterBrief({
    book,
    chapter,
    totalChapters,
    currentSection,
    prevSection,
    nextSection,
    passageMode,
    verses,
    people,
    places,
    keywords,
  });

  const wordCount = verses.reduce((acc, v) => acc + v.ruTokens.filter((t) => Boolean(t.clean)).length, 0);
  const readingMinutes = Math.max(1, Math.round(wordCount / 150));
  const progressPct = Math.round((chapter / Math.max(1, totalChapters)) * 100);

  // Synthesize a concise, grounded "What is happening in this chapter" brief
  const leadPeople = people
    .filter((p) => p.id !== 'yahweh')
    .slice(0, 3);
  const leadPlaces = places.slice(0, 2);

  const peopleRu = leadPeople.length > 0 ? ` В центре внимания: ${leadPeople.map((p) => p.nameRu).join(', ')}.` : '';
  const peopleEn = leadPeople.length > 0 ? ` Key figures: ${leadPeople.map((p) => p.nameEn).join(', ')}.` : '';
  const peopleZh = leadPeople.length > 0 ? ` 本章核心人物：${leadPeople.map((p) => p.nameZh).join('、')}。` : '';

  const placesRu = leadPlaces.length > 0 ? ` Место действия: ${leadPlaces.map((p) => p.nameRu).join(', ')}.` : '';
  const placesEn = leadPlaces.length > 0 ? ` Setting: ${leadPlaces.map((p) => p.nameEn).join(', ')}.` : '';
  const placesZh = leadPlaces.length > 0 ? ` 涉及地点：${leadPlaces.map((p) => p.nameZh).join('、')}。` : '';

  const summaryRu = `Глава ${chapter} относится к разделу «${currentSection.titleRu}» (${passageMode.labelRu.toLowerCase()}).${peopleRu}${placesRu}`;
  const summaryEn = `Chapter ${chapter} belongs to “${currentSection.titleEn}” (${passageMode.labelEn.toLowerCase()}).${peopleEn}${placesEn}`;
  const summaryZh = `第 ${chapter} 章属于「${currentSection.titleZh}」部分（${passageMode.labelZh}）。${peopleZh}${placesZh}`;

  return {
    bookId,
    chapter,
    totalChapters,
    progressPct,
    verseCount: verses.length,
    wordCount,
    readingMinutes,
    book,
    genre,
    era,
    contemporaryBookIds,
    currentSection,
    currentSectionIndex: secIdx,
    prevSection,
    nextSection,
    passageMode,
    summaryRu,
    summaryEn,
    summaryZh,
    brief,
    people,
    places,
    keywords,
  };
}
