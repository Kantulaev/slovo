import {MiniGameId} from '../types';
import {BrainDomain, pickBrainWorkoutMix} from '../utils/gameLogic';

export interface GameMeta {
  id: MiniGameId;
  titleRu: string;
  titleEn: string;
  skillRu: string;
  skillEn: string;
  brainDomain: BrainDomain;
  brainDomainEn: string;
  brainRegionEn: string;
  cognitiveBenefitEn: string;
  descRu: string;
  descEn: string;
  icon: string;
  accent: string;
}

export const BRAIN_DOMAIN_META: Record<
  BrainDomain,
  {label: string; subtitle: string; color: string}
> = {
  memory: {
    label: 'Memory & Recall',
    subtitle: 'Spatial, orthographic & syntactic working memory',
    color: '#5E4F87',
  },
  attention: {
    label: 'Speed & Attention',
    subtitle: 'Rapid inhibition, visual scanning & focus',
    color: '#B87A24',
  },
  auditory: {
    label: 'Listening & Rhythm',
    subtitle: 'Auditory discrimination & Russian vowel stress',
    color: '#256787',
  },
  logic: {
    label: 'Logic & Language',
    subtitle: 'Case grammar, Slavic roots & critical proofreading',
    color: '#2D6A4F',
  },
};

export const GAMES_CATALOG: GameMeta[] = [
  {
    id: 'verse-mosaic',
    titleRu: 'Мозаика Стиха',
    titleEn: 'Verse Mosaic',
    skillRu: 'Сборка стиха',
    skillEn: 'Syntax',
    brainDomain: 'memory',
    brainDomainEn: 'Memory & Recall',
    brainRegionEn: 'Broca’s Area · Sequencing',
    cognitiveBenefitEn: 'Builds Russian word-order intuition & chunk memory',
    descRu: 'Соберите библейский стих из перемешанных русских слов.',
    descEn: 'Reconstruct real Russian verses from shuffled tiles across escalating rounds.',
    icon: 'Puzzle',
    accent: '#145F57',
  },
  {
    id: 'audio-echo',
    titleRu: 'Эхо Слова',
    titleEn: 'Audio Echo',
    skillRu: 'Аудирование',
    skillEn: 'Listening',
    brainDomain: 'auditory',
    brainDomainEn: 'Listening & Rhythm',
    brainRegionEn: 'Auditory Cortex · Phonology',
    cognitiveBenefitEn: 'Sharpens spoken comprehension & phonetic loop',
    descRu: 'Прослушайте стих и определите точную русскую фразу на слух.',
    descEn: 'Hear spoken Russian Scripture at full or slow pace and match the exact verse.',
    icon: 'Headphones',
    accent: '#256787',
  },
  {
    id: 'meaning-flash',
    titleRu: 'Молния Смысла',
    titleEn: 'Meaning Flash',
    skillRu: 'Реакция',
    skillEn: 'Reaction',
    brainDomain: 'attention',
    brainDomainEn: 'Speed & Attention',
    brainRegionEn: 'Prefrontal Cortex · Inhibition',
    cognitiveBenefitEn: 'Trains split-second lexical access & impulse control',
    descRu: 'Быстро оцените: совпадает ли перевод слова? Набирайте комбо!',
    descEn: 'Beat the live timer with rapid True/False matches and build 3x streak combos.',
    icon: 'Zap',
    accent: '#B87A24',
  },
  {
    id: 'memory-pairs',
    titleRu: 'Пары Памяти',
    titleEn: 'Memory Pairs',
    skillRu: 'Зрительная память',
    skillEn: 'Visual Memory',
    brainDomain: 'memory',
    brainDomainEn: 'Memory & Recall',
    brainRegionEn: 'Hippocampus · Spatial Grid',
    cognitiveBenefitEn: 'Strengthens visuospatial mapping & audio-visual pairing',
    descRu: 'Переворачивайте карточки и соединяйте русские слова со значением.',
    descEn: 'Flip cards on a 4–8 pair grid, hear each Russian word spoken, and minimize moves.',
    icon: 'Grid2X2',
    accent: '#5E4F87',
  },
  {
    id: 'scroll-cloze',
    titleRu: 'Пробел в Свитке',
    titleEn: 'Scroll Cloze',
    skillRu: 'Контекст и падежи',
    skillEn: 'Context',
    brainDomain: 'logic',
    brainDomainEn: 'Logic & Language',
    brainRegionEn: 'Wernicke’s Area · Semantics',
    cognitiveBenefitEn: 'Develops contextual inference & Russian case sensitivity',
    descRu: 'Восстановите стёршееся слово на древнем свитке по смыслу.',
    descEn: 'Restore faded words on ancient scrolls using meaning and grammatical cues.',
    icon: 'ScrollText',
    accent: '#8E4B3E',
  },
  {
    id: 'root-tree',
    titleRu: 'Древо Корней',
    titleEn: 'Root Tree',
    skillRu: 'Корни и логика',
    skillEn: 'Etymology',
    brainDomain: 'logic',
    brainDomainEn: 'Logic & Language',
    brainRegionEn: 'Temporal Lobe · Patterning',
    cognitiveBenefitEn: 'Unlocks Slavic root families so 1 root teaches 6 words',
    descRu: 'Найдите «лишнее слово» вне библейской семьи однокоренных слов.',
    descEn: 'Identify the semantic intruder outside each Slavic biblical root family.',
    icon: 'GitBranch',
    accent: '#2F6F4E',
  },
  {
    id: 'scribe-spelling',
    titleRu: 'Летописец',
    titleEn: 'Scribe Spelling',
    skillRu: 'Орфография',
    skillEn: 'Spelling',
    brainDomain: 'memory',
    brainDomainEn: 'Memory & Recall',
    brainRegionEn: 'Visual Word Form · Orthography',
    cognitiveBenefitEn: 'Locks in Cyrillic spelling via tactile taps or keyboard',
    descRu: 'Соберите русское слово по буквам с удобной кириллической клавиатурой.',
    descEn: 'Construct Russian vocabulary letter-by-letter using tiles or your keyboard.',
    icon: 'PenTool',
    accent: '#4C548E',
  },
  {
    id: 'stress-hunter',
    titleRu: 'Охотник за Ударением',
    titleEn: 'Stress Hunter',
    skillRu: 'Ударение и фонетика',
    skillEn: 'Stress',
    brainDomain: 'auditory',
    brainDomainEn: 'Listening & Rhythm',
    brainRegionEn: 'Prosodic Ear · Accentuation',
    cognitiveBenefitEn: 'Masters Russian movable stress & meaning-changing homographs',
    descRu: 'Нажмите на правильную ударную гласную в русском слове.',
    descEn: 'Pinpoint the exact stressed vowel in real context sentences & homographs.',
    icon: 'Volume2',
    accent: '#A65F43',
  },
  {
    id: 'word-catcher',
    titleRu: 'Ловец Слов',
    titleEn: 'Word Catcher',
    skillRu: 'Реакция и внимание',
    skillEn: 'Focus',
    brainDomain: 'attention',
    brainDomainEn: 'Speed & Attention',
    brainRegionEn: 'Parietal Lobe · Selective Focus',
    cognitiveBenefitEn: 'Trains rapid visual discrimination under gentle motion',
    descRu: 'Ловите плывущие слова, которые действительно есть в целевом стихе.',
    descEn: 'Track floating words across 2–3 waves, capturing verse words and dodging decoys.',
    icon: 'Target',
    accent: '#1D6E80',
  },
  {
    id: 'context-detective',
    titleRu: 'Следопыт Контекста',
    titleEn: 'Context Detective',
    skillRu: 'Внимание к смыслу',
    skillEn: 'Logic',
    brainDomain: 'logic',
    brainDomainEn: 'Logic & Language',
    brainRegionEn: 'Executive Function · Proofreading',
    cognitiveBenefitEn: 'Hones deep reading vigilance & semantic anomaly detection',
    descRu: 'Найдите слово, искажённое переписчиком, и верните верный смысл.',
    descEn: 'Investigate manuscripts, spot the copyist’s altered word, and restore Scripture.',
    icon: 'SearchCheck',
    accent: '#946427',
  },
];

export const ALL_GAME_IDS: MiniGameId[] = GAMES_CATALOG.map((g) => g.id);

export function getDailyMixGames(dateStr: string): [MiniGameId, MiniGameId, MiniGameId] {
  return pickBrainWorkoutMix(dateStr);
}
