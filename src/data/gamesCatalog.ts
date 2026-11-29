import {MiniGameId} from '../types';

export interface GameMeta {
  id: MiniGameId;
  titleRu: string;
  titleEn: string;
  skillRu: string;
  skillEn: string;
  descRu: string;
  descEn: string;
  icon: string;
  accent: string;
}

export const GAMES_CATALOG: GameMeta[] = [
  {id: 'verse-mosaic', titleRu: 'Мозаика Стиха', titleEn: 'Verse Mosaic', skillRu: 'Сборка стиха', skillEn: 'Syntax', descRu: 'Соберите библейский стих из перемешанных русских слов.', descEn: 'Reconstruct the Russian Bible verse from shuffled word tiles.', icon: 'Puzzle', accent: '#145F57'},
  {id: 'audio-echo', titleRu: 'Эхо Слова', titleEn: 'Audio Echo', skillRu: 'Аудирование', skillEn: 'Listening', descRu: 'Прослушайте стих и определите точную русскую фразу на слух.', descEn: 'Listen to spoken Russian Scripture and pick the exact matching phrase.', icon: 'Headphones', accent: '#256787'},
  {id: 'meaning-flash', titleRu: 'Молния Смысла', titleEn: 'Meaning Flash', skillRu: 'Реакция', skillEn: 'Reaction', descRu: 'Быстро оцените: совпадает ли перевод слова? Набирайте комбо!', descEn: 'Rapid-fire True/False matching Russian words to meanings.', icon: 'Zap', accent: '#B87A24'},
  {id: 'memory-pairs', titleRu: 'Пары Памяти', titleEn: 'Memory Pairs', skillRu: 'Зрительная память', skillEn: 'Visual Memory', descRu: 'Переворачивайте карточки и соединяйте русские слова со значением.', descEn: 'Flip cards to pair Russian words with their meanings in fewest moves.', icon: 'Grid2X2', accent: '#5E4F87'},
  {id: 'scroll-cloze', titleRu: 'Пробел в Свитке', titleEn: 'Scroll Cloze', skillRu: 'Контекст и падежи', skillEn: 'Context', descRu: 'Восстановите стёршееся слово на древнем свитке по смыслу.', descEn: 'Fill the faded ink gap on the scroll with the right Russian form.', icon: 'ScrollText', accent: '#8E4B3E'},
  {id: 'root-tree', titleRu: 'Древо Корней', titleEn: 'Root Tree', skillRu: 'Корни и логика', skillEn: 'Etymology', descRu: 'Найдите «лишнее слово» вне библейской семьи однокоренных слов.', descEn: 'Spot the word that does not belong to the Slavic biblical root family.', icon: 'GitBranch', accent: '#2F6F4E'},
  {id: 'scribe-spelling', titleRu: 'Летописец', titleEn: 'Scribe Spelling', skillRu: 'Орфография', skillEn: 'Spelling', descRu: 'Соберите русское слово по буквам с удобной кириллической клавиатурой.', descEn: 'Spell Russian words letter-by-letter with built-in Cyrillic tiles.', icon: 'PenTool', accent: '#4C548E'},
  {id: 'stress-hunter', titleRu: 'Охотник за Ударением', titleEn: 'Stress Hunter', skillRu: 'Ударение и фонетика', skillEn: 'Stress', descRu: 'Нажмите на правильную ударную гласную в русском слове.', descEn: 'Tap the exact stressed vowel in Russian biblical vocabulary.', icon: 'Volume2', accent: '#A65F43'},
  {id: 'word-catcher', titleRu: 'Ловец Слов', titleEn: 'Word Catcher', skillRu: 'Реакция и внимание', skillEn: 'Focus', descRu: 'Ловите плывущие слова, которые действительно есть в целевом стихе.', descEn: 'Catch floating orbs that belong to the target verse and skip decoys.', icon: 'Target', accent: '#1D6E80'},
  {id: 'context-detective', titleRu: 'Следопыт Контекста', titleEn: 'Context Detective', skillRu: 'Внимание к смыслу', skillEn: 'Logic', descRu: 'Найдите слово, искажённое переписчиком, и верните верный смысл.', descEn: 'Spot the altered word in a Russian verse and restore its true meaning.', icon: 'SearchCheck', accent: '#946427'},
];

export const ALL_GAME_IDS: MiniGameId[] = GAMES_CATALOG.map((g) => g.id);

export function getDailyMixGames(dateStr: string): [MiniGameId, MiniGameId, MiniGameId] {
  const pool = [...ALL_GAME_IDS];
  let seed = 0x811c9dc5;
  for (let i = 0; i < dateStr.length; i++) {
    seed ^= dateStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  for (let i = pool.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [pool[0], pool[1], pool[2]];
}
