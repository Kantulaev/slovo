import {ParsedWordToken} from '../types';
import {getRuMorph, isRuNlpLoaded} from '../services/ruNlpEngine';
import {addRussianStress, stripStress} from './russianLinguistics';

export type RussianCase = 'nom' | 'gen' | 'dat' | 'acc' | 'ins' | 'loc' | 'voc';
export type VerbAspect = 'pf' | 'ipf';
export type VerbTense = 'past' | 'pres' | 'fut' | 'imp' | 'inf';
export type GrammarCategory =
  | 'case_nom'
  | 'case_gen'
  | 'case_dat'
  | 'case_acc'
  | 'case_ins'
  | 'case_loc'
  | 'case_voc'
  | 'verb_pf'
  | 'verb_ipf'
  | 'prep'
  | 'other';

export type GrammarFocusLayer = 'all' | 'cases' | 'verbs' | 'preps';

export interface GrammarTriggerLink {
  tokenIndex: number;
  word: string;
  role: 'preposition' | 'verb' | 'noun' | 'negation' | 'agreement';
}

export interface TokenGrammarAnnotation {
  tokenIndex: number;
  clean: string;
  stressed: string;
  lemma: string;
  category: GrammarCategory;
  pos: 'noun' | 'verb' | 'adj' | 'pron' | 'prep' | 'participle' | 'adv' | 'conj' | 'particle' | 'num' | 'other';
  gramCase?: RussianCase;
  aspect?: VerbAspect;
  tense?: VerbTense;
  number?: 'sg' | 'pl';
  gender?: 'm' | 'f' | 'n';
  person?: '1' | '2' | '3';
  shortTagRu: string;
  shortTagEn: string;
  shortTagZh: string;
  labelRu: string;
  labelEn: string;
  labelZh: string;
  questionRu?: string;
  questionEn?: string;
  questionZh?: string;
  whyRu: string;
  whyEn: string;
  whyZh: string;
  aspectPairRu?: string;
  governedBy?: GrammarTriggerLink;
  governsIndices?: number[];
  confidence: 'high' | 'medium' | 'low';
}

export interface GrammarCategoryStyle {
  id: GrammarCategory;
  shortRu: string;
  shortEn: string;
  shortZh: string;
  nameRu: string;
  nameEn: string;
  nameZh: string;
  questionRu: string;
  questionEn: string;
  questionZh: string;
  swatchClass: string;
  /** Subtle, legible inline text styling (light & dark balanced) */
  tokenClass: string;
  /** Stronger badge/header styling inside explanation popover */
  badgeClass: string;
}

export const GRAMMAR_STYLES: Record<GrammarCategory, GrammarCategoryStyle> = {
  case_nom: {
    id: 'case_nom',
    shortRu: 'Им.',
    shortEn: 'Nom',
    shortZh: '主格',
    nameRu: 'Именительный падеж',
    nameEn: 'Nominative Case',
    nameZh: '主格',
    questionRu: 'Кто? Что?',
    questionEn: 'Who? What? (Subject)',
    questionZh: '谁？什么？（主语）',
    swatchClass: 'bg-[#475569] dark:bg-[#94A3B8]',
    tokenClass:
      'underline decoration-[#475569]/70 dark:decoration-[#94A3B8]/75 decoration-[1.5px] underline-offset-[4px] bg-[#F1F5F9]/70 dark:bg-[#1E293B]/65 text-[#1E293B] dark:text-[#E2E8F0]',
    badgeClass:
      'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#334155] dark:text-[#CBD5E1] border-[#CBD5E1] dark:border-[#475569]',
  },
  case_gen: {
    id: 'case_gen',
    shortRu: 'Род.',
    shortEn: 'Gen',
    shortZh: '属格',
    nameRu: 'Родительный падеж',
    nameEn: 'Genitive Case',
    nameZh: '属格（二格）',
    questionRu: 'Кого? Чего? Чей?',
    questionEn: 'Of whom? Of what?',
    questionZh: '谁的？什么的？',
    swatchClass: 'bg-[#B45309] dark:bg-[#F59E0B]',
    tokenClass:
      'underline decoration-[#D97706]/85 dark:decoration-[#FBBF24]/85 decoration-2 underline-offset-[4px] bg-[#FEF3C7]/65 dark:bg-[#451A03]/55 text-[#78350F] dark:text-[#FDE68A]',
    badgeClass:
      'bg-[#FEF3C7] dark:bg-[#451A03]/70 text-[#92400E] dark:text-[#FCD34D] border-[#F59E0B]/40',
  },
  case_dat: {
    id: 'case_dat',
    shortRu: 'Дат.',
    shortEn: 'Dat',
    shortZh: '与格',
    nameRu: 'Дательный падеж',
    nameEn: 'Dative Case',
    nameZh: '与格（三格）',
    questionRu: 'Кому? Чему?',
    questionEn: 'To whom? For whom?',
    questionZh: '给谁？向谁？',
    swatchClass: 'bg-[#047857] dark:bg-[#34D399]',
    tokenClass:
      'underline decoration-[#059669]/85 dark:decoration-[#34D399]/85 decoration-2 underline-offset-[4px] bg-[#D1FAE5]/65 dark:bg-[#064E3B]/55 text-[#065F46] dark:text-[#A7F3D0]',
    badgeClass:
      'bg-[#D1FAE5] dark:bg-[#064E3B]/70 text-[#065F46] dark:text-[#6EE7B7] border-[#10B981]/40',
  },
  case_acc: {
    id: 'case_acc',
    shortRu: 'Вин.',
    shortEn: 'Acc',
    shortZh: '宾格',
    nameRu: 'Винительный падеж',
    nameEn: 'Accusative Case',
    nameZh: '宾格（四格）',
    questionRu: 'Кого? Что? Куда?',
    questionEn: 'Whom? What? (Direct object)',
    questionZh: '谁？什么？（直接宾语）',
    swatchClass: 'bg-[#1D4ED8] dark:bg-[#60A5FA]',
    tokenClass:
      'underline decoration-[#2563EB]/85 dark:decoration-[#60A5FA]/85 decoration-2 underline-offset-[4px] bg-[#DBEAFE]/65 dark:bg-[#1E3A8A]/50 text-[#1E40AF] dark:text-[#BFDBFE]',
    badgeClass:
      'bg-[#DBEAFE] dark:bg-[#1E3A8A]/65 text-[#1D4ED8] dark:text-[#93C5FD] border-[#3B82F6]/40',
  },
  case_ins: {
    id: 'case_ins',
    shortRu: 'Твор.',
    shortEn: 'Ins',
    shortZh: '工具格',
    nameRu: 'Творительный падеж',
    nameEn: 'Instrumental Case',
    nameZh: '工具格（五格）',
    questionRu: 'Кем? Чем? С кем?',
    questionEn: 'With whom? By means of what?',
    questionZh: '同谁？用什么？',
    swatchClass: 'bg-[#7E22CE] dark:bg-[#C084FC]',
    tokenClass:
      'underline decoration-[#9333EA]/85 dark:decoration-[#C084FC]/85 decoration-2 underline-offset-[4px] bg-[#F3E8FF]/70 dark:bg-[#3B0764]/55 text-[#6B21A8] dark:text-[#E9D5FF]',
    badgeClass:
      'bg-[#F3E8FF] dark:bg-[#3B0764]/70 text-[#7E22CE] dark:text-[#D8B4FE] border-[#A855F7]/40',
  },
  case_loc: {
    id: 'case_loc',
    shortRu: 'Предл.',
    shortEn: 'Prep',
    shortZh: '前置格',
    nameRu: 'Предложный падеж',
    nameEn: 'Prepositional Case',
    nameZh: '前置格（六格）',
    questionRu: 'О ком? В чём? Где?',
    questionEn: 'In / on / about whom or what?',
    questionZh: '在何处？关于什么？',
    swatchClass: 'bg-[#BE123C] dark:bg-[#FB7185]',
    tokenClass:
      'underline decoration-[#E11D48]/85 dark:decoration-[#FB7185]/85 decoration-2 underline-offset-[4px] bg-[#FFE4E6]/65 dark:bg-[#4C0519]/55 text-[#9F1239] dark:text-[#FECDD3]',
    badgeClass:
      'bg-[#FFE4E6] dark:bg-[#4C0519]/70 text-[#BE123C] dark:text-[#FDA4AF] border-[#F43F5E]/40',
  },
  case_voc: {
    id: 'case_voc',
    shortRu: 'Зват.',
    shortEn: 'Voc',
    shortZh: '呼格',
    nameRu: 'Звательная форма',
    nameEn: 'Vocative Address',
    nameZh: '呼格（祷告呼求）',
    questionRu: 'Обращение!',
    questionEn: 'Direct address / prayer',
    questionZh: '直接呼唤 / 祷告',
    swatchClass: 'bg-[#A16207] dark:bg-[#FACC15]',
    tokenClass:
      'underline decoration-[#CA8A04] dark:decoration-[#FACC15] decoration-wavy decoration-[1.5px] underline-offset-[4px] bg-[#FEF9C3]/75 dark:bg-[#422006]/60 text-[#854D0E] dark:text-[#FEF08A]',
    badgeClass:
      'bg-[#FEF9C3] dark:bg-[#422006]/70 text-[#854D0E] dark:text-[#FDE047] border-[#EAB308]/45',
  },
  verb_pf: {
    id: 'verb_pf',
    shortRu: 'СВ',
    shortEn: 'Perf',
    shortZh: '完成体',
    nameRu: 'Глагол · Совершенный вид',
    nameEn: 'Verb · Perfective Aspect',
    nameZh: '动词 · 完成体',
    questionRu: 'Что сделать? (результат)',
    questionEn: 'Completed action / result',
    questionZh: '已完成 / 一次性结果',
    swatchClass: 'bg-[#0F766E] dark:bg-[#2DD4BF]',
    tokenClass:
      'border-b-2 border-solid border-[#0D9488] dark:border-[#2DD4BF] bg-[#CCFBF1]/55 dark:bg-[#134E4A]/45 text-[#115E59] dark:text-[#99F6E4] rounded-b-none',
    badgeClass:
      'bg-[#CCFBF1] dark:bg-[#134E4A]/70 text-[#0F766E] dark:text-[#5EEAD4] border-[#14B8A6]/45',
  },
  verb_ipf: {
    id: 'verb_ipf',
    shortRu: 'НСВ',
    shortEn: 'Impf',
    shortZh: '未完成体',
    nameRu: 'Глагол · Несовершенный вид',
    nameEn: 'Verb · Imperfective Aspect',
    nameZh: '动词 · 未完成体',
    questionRu: 'Что делать? (процесс)',
    questionEn: 'Ongoing process / habit',
    questionZh: '持续过程 / 反复动作',
    swatchClass: 'bg-[#0369A1] dark:bg-[#38BDF8]',
    tokenClass:
      'border-b-2 border-dashed border-[#0284C7] dark:border-[#38BDF8] bg-[#E0F2FE]/55 dark:bg-[#0C4A6E]/45 text-[#075985] dark:text-[#BAE6FD] rounded-b-none',
    badgeClass:
      'bg-[#E0F2FE] dark:bg-[#0C4A6E]/70 text-[#0369A1] dark:text-[#7DD3FC] border-[#0EA5E9]/45',
  },
  prep: {
    id: 'prep',
    shortRu: 'Предл.',
    shortEn: 'Prep.',
    shortZh: '介词',
    nameRu: 'Предлог (управляет падежом)',
    nameEn: 'Preposition (governs case)',
    nameZh: '前置词（支配后续格位）',
    questionRu: 'Задаёт падеж',
    questionEn: 'Triggers case on next noun',
    questionZh: '决定后面名词的格',
    swatchClass: 'bg-[#C2410C] dark:bg-[#FB923C]',
    tokenClass:
      'bg-[#FFEDD5]/80 dark:bg-[#7C2D12]/45 text-[#9A3412] dark:text-[#FDBA74] border border-dotted border-[#EA580C]/55 dark:border-[#FB923C]/50 font-semibold',
    badgeClass:
      'bg-[#FFEDD5] dark:bg-[#7C2D12]/65 text-[#9A3412] dark:text-[#FDBA74] border-[#EA580C]/45',
  },
  other: {
    id: 'other',
    shortRu: '',
    shortEn: '',
    shortZh: '',
    nameRu: 'Служебное слово',
    nameEn: 'Function Word',
    nameZh: '虚词',
    questionRu: '',
    questionEn: '',
    questionZh: '',
    swatchClass: 'bg-[#94A3B8]',
    tokenClass: '',
    badgeClass:
      'bg-[#F3ECD9] dark:bg-[#222C26] text-[#4F5B52] dark:text-[#B1BDB4] border-[#DFD4BC] dark:border-[#2E3C34]',
  },
};

export const TENSE_LABELS: Record<VerbTense, {ru: string; en: string; zh: string; shortRu: string; shortEn: string; shortZh: string}> = {
  past: {ru: 'Прошедшее время', en: 'Past tense', zh: '过去时', shortRu: 'Прош.', shortEn: 'Past', shortZh: '过去'},
  pres: {ru: 'Настоящее время', en: 'Present tense', zh: '现在时', shortRu: 'Наст.', shortEn: 'Pres', shortZh: '现在'},
  fut: {ru: 'Будущее время', en: 'Future tense', zh: '将来时', shortRu: 'Буд.', shortEn: 'Fut', shortZh: '将来'},
  imp: {ru: 'Повелительное наклонение', en: 'Imperative mood', zh: '命令式', shortRu: 'Повел.', shortEn: 'Imp', shortZh: '命令'},
  inf: {ru: 'Инфинитив', en: 'Infinitive', zh: '不定式', shortRu: 'Инф.', shortEn: 'Inf', shortZh: '不定式'},
};

interface PrepositionRule {
  cases: RussianCase[];
  defaultCase: RussianCase;
  meaningRu: string;
  meaningEn: string;
  meaningZh: string;
  whySingleRu?: string;
  whySingleEn?: string;
  whySingleZh?: string;
}

const PREPOSITIONS: Record<string, PrepositionRule> = {
  // Pure Genitive
  от: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'от (источник, отдаление)', meaningEn: 'from / away from', meaningZh: '从 / 源于'},
  ото: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'от (фонетический вариант)', meaningEn: 'from', meaningZh: '从'},
  из: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'из (изнутри, происхождение)', meaningEn: 'out of / from', meaningZh: '从……里面'},
  изо: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'из (фонетический вариант)', meaningEn: 'out of / from', meaningZh: '从……里面'},
  до: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'до (предел, время)', meaningEn: 'until / up to', meaningZh: '直到'},
  у: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'у (рядом / принадлежность)', meaningEn: 'by / at / possessing', meaningZh: '在……旁 / 拥有'},
  без: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'без (отсутствие)', meaningEn: 'without', meaningZh: '没有'},
  безо: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'без', meaningEn: 'without', meaningZh: '没有'},
  для: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'для (цель, назначение)', meaningEn: 'for (purpose)', meaningZh: '为了'},
  ради: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'ради (во имя, по причине)', meaningEn: 'for the sake of', meaningZh: '为了……的缘故'},
  после: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'после (время)', meaningEn: 'after', meaningZh: '在……之后'},
  прежде: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'прежде (раньше)', meaningEn: 'before', meaningZh: '在……之前'},
  кроме: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'кроме (исключение)', meaningEn: 'except / besides', meaningZh: '除了'},
  вместо: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'вместо (замена)', meaningEn: 'instead of', meaningZh: '代替'},
  против: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'против (напротив / вопреки)', meaningEn: 'against / opposite', meaningZh: '反对 / 对着'},
  среди: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'среди (в окружении)', meaningEn: 'among / in the midst of', meaningZh: '在……中间'},
  посреди: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'посреди (в центре)', meaningEn: 'in the middle of', meaningZh: '在……当中'},
  около: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'около (рядом / примерно)', meaningEn: 'near / around', meaningZh: '在……附近'},
  возле: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'возле (рядом)', meaningEn: 'beside / near', meaningZh: '在……旁边'},
  близ: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'близ (недалеко от)', meaningEn: 'near / close to', meaningZh: '靠近'},
  вокруг: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'вокруг', meaningEn: 'around', meaningZh: '在……周围'},
  мимо: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'мимо', meaningEn: 'past / by', meaningZh: '经过'},
  внутри: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'внутри', meaningEn: 'inside', meaningZh: '在……内部'},
  вне: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'вне (снаружи)', meaningEn: 'outside of', meaningZh: '在……之外'},
  свыше: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'свыше (сверху / более)', meaningEn: 'from above / beyond', meaningZh: '从上头 / 超过'},
  вдоль: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'вдоль', meaningEn: 'along', meaningZh: '沿着'},
  изза: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'из-за', meaningEn: 'because of / from behind', meaningZh: '因为 / 从……后面'},
  изпод: {cases: ['gen'], defaultCase: 'gen', meaningRu: 'из-под', meaningEn: 'from under', meaningZh: '从……下面'},

  // Pure Dative
  к: {cases: ['dat'], defaultCase: 'dat', meaningRu: 'к (направление к кому/чему)', meaningEn: 'toward / to', meaningZh: '朝向 / 到……那里'},
  ко: {cases: ['dat'], defaultCase: 'dat', meaningRu: 'ко (вариант «к»)', meaningEn: 'toward / to', meaningZh: '朝向 / 到……那里'},
  вопреки: {cases: ['dat'], defaultCase: 'dat', meaningRu: 'вопреки', meaningEn: 'contrary to', meaningZh: '违背'},
  благодаря: {cases: ['dat'], defaultCase: 'dat', meaningRu: 'благодаря', meaningEn: 'thanks to', meaningZh: '多亏'},
  согласно: {cases: ['dat'], defaultCase: 'dat', meaningRu: 'согласно (в соответствии)', meaningEn: 'according to', meaningZh: '按照'},
  навстречу: {cases: ['dat'], defaultCase: 'dat', meaningRu: 'навстречу', meaningEn: 'to meet / toward', meaningZh: '迎着'},
  подобно: {cases: ['dat'], defaultCase: 'dat', meaningRu: 'подобно (как)', meaningEn: 'like / similar to', meaningZh: '像……一样'},
  по: {cases: ['dat', 'acc', 'loc'], defaultCase: 'dat', meaningRu: 'по (по поверхности / согласно)', meaningEn: 'along / according to', meaningZh: '沿着 / 按照'},

  // Pure Accusative
  через: {cases: ['acc'], defaultCase: 'acc', meaningRu: 'через (сквозь / посредством)', meaningEn: 'through / via', meaningZh: '经过 / 藉着'},
  чрез: {cases: ['acc'], defaultCase: 'acc', meaningRu: 'чрез (книжн. «через»)', meaningEn: 'through / by means of', meaningZh: '藉着 / 经过'},
  сквозь: {cases: ['acc'], defaultCase: 'acc', meaningRu: 'сквозь', meaningEn: 'through', meaningZh: '穿过'},
  про: {cases: ['acc'], defaultCase: 'acc', meaningRu: 'про (о ком/чём)', meaningEn: 'about', meaningZh: '关于'},
  спустя: {cases: ['acc'], defaultCase: 'acc', meaningRu: 'спустя (через время)', meaningEn: 'after (time)', meaningZh: '过了……之后'},

  // Pure Instrumental
  перед: {cases: ['ins'], defaultCase: 'ins', meaningRu: 'перед (лицом / до)', meaningEn: 'before / in front of', meaningZh: '在……面前'},
  передо: {cases: ['ins'], defaultCase: 'ins', meaningRu: 'передо (перед)', meaningEn: 'before / in front of', meaningZh: '在……面前'},
  пред: {cases: ['ins'], defaultCase: 'ins', meaningRu: 'пред (торж. «перед»)', meaningEn: 'before / in the presence of', meaningZh: '在……面前'},
  предо: {cases: ['ins'], defaultCase: 'ins', meaningRu: 'предо (перед)', meaningEn: 'before', meaningZh: '在……面前'},
  над: {cases: ['ins'], defaultCase: 'ins', meaningRu: 'над (сверху)', meaningEn: 'above / over', meaningZh: '在……之上'},
  надо: {cases: ['ins'], defaultCase: 'ins', meaningRu: 'надо (над)', meaningEn: 'above / over', meaningZh: '在……之上'},
  между: {cases: ['ins'], defaultCase: 'ins', meaningRu: 'между (посередине)', meaningEn: 'between / among', meaningZh: '在……之间'},
  меж: {cases: ['ins'], defaultCase: 'ins', meaningRu: 'меж (между)', meaningEn: 'between', meaningZh: '在……之间'},

  // Pure Prepositional
  о: {cases: ['loc', 'acc'], defaultCase: 'loc', meaningRu: 'о (тема речи / касание)', meaningEn: 'about / concerning', meaningZh: '关于'},
  об: {cases: ['loc', 'acc'], defaultCase: 'loc', meaningRu: 'об (о чём-либо)', meaningEn: 'about / concerning', meaningZh: '关于'},
  обо: {cases: ['loc'], defaultCase: 'loc', meaningRu: 'обо (о)', meaningEn: 'about', meaningZh: '关于'},
  при: {cases: ['loc'], defaultCase: 'loc', meaningRu: 'при (рядом / во время)', meaningEn: 'at / during / in the presence of', meaningZh: '在……时 / 在……旁'},

  // Dual-case workhorses
  в: {cases: ['loc', 'acc'], defaultCase: 'loc', meaningRu: 'в (где? — Предл. / куда? — Вин.)', meaningEn: 'in (Prep.) or into (Acc.)', meaningZh: '在……里（前置格）/ 进入（宾格）'},
  во: {cases: ['loc', 'acc'], defaultCase: 'loc', meaningRu: 'во (где? — Предл. / куда? — Вин.)', meaningEn: 'in (Prep.) or into (Acc.)', meaningZh: '在……里（前置格）/ 进入（宾格）'},
  на: {cases: ['loc', 'acc'], defaultCase: 'loc', meaningRu: 'на (где? — Предл. / куда? — Вин.)', meaningEn: 'on (Prep.) or onto (Acc.)', meaningZh: '在……上（前置格）/ 朝向（宾格）'},
  с: {cases: ['ins', 'gen'], defaultCase: 'ins', meaningRu: 'с (вместе с — Твор. / откуда — Род.)', meaningEn: 'with (Ins.) or from off (Gen.)', meaningZh: '与……一起（工具格）/ 从……下来（属格）'},
  со: {cases: ['ins', 'gen'], defaultCase: 'ins', meaningRu: 'со (вместе с — Твор. / откуда — Род.)', meaningEn: 'with (Ins.) or from (Gen.)', meaningZh: '与……一起（工具格）/ 从（属格）'},
  за: {cases: ['acc', 'ins'], defaultCase: 'acc', meaningRu: 'за (за кого/куда — Вин. / позади — Твор.)', meaningEn: 'for / behind (motion: Acc., static: Ins.)', meaningZh: '为了/向后（宾格）/ 在……后面（工具格）'},
  под: {cases: ['ins', 'acc'], defaultCase: 'ins', meaningRu: 'под (где? — Твор. / куда? — Вин.)', meaningEn: 'under (static: Ins., motion: Acc.)', meaningZh: '在……下（工具格）/ 到……下（宾格）'},
  подо: {cases: ['ins', 'acc'], defaultCase: 'ins', meaningRu: 'подо (под)', meaningEn: 'under', meaningZh: '在……下'},
};

const CONJUNCTIONS_AND_PARTICLES = new Set([
  'и', 'а', 'но', 'да', 'или', 'либо', 'что', 'чтобы', 'чтоб', 'ибо', 'как', 'если', 'хотя', 'хоть',
  'когда', 'пока', 'потому', 'поэтому', 'также', 'тоже', 'однако', 'зато', 'же', 'ли', 'ль', 'бы', 'б',
  'не', 'ни', 'вот', 'вон', 'ведь', 'уже', 'уж', 'еще', 'ещё', 'лишь', 'только', 'даже', 'пусть', 'пускай',
  'разве', 'неужели', 'именно', 'словно', 'будто', 'точно', 'яко', 'дабы', 'егда', 'аще', 'се', 'итак',
  'затем', 'потом', 'тогда', 'так', 'там', 'тут', 'здесь', 'туда', 'сюда', 'оттуда', 'отсюда', 'где',
  'куда', 'откуда', 'всегда', 'никогда', 'иногда', 'ныне', 'теперь', 'снова', 'опять', 'очень', 'весьма',
  'зело', 'вовек', 'вовеки', 'навеки', 'аминь', 'аллилуйя', 'осанна',
]);

const INDECLINABLE_NAMES = new Set([
  'яхве', 'иегова', 'элохим', 'саваоф', 'иммануил', 'нои', 'левий', 'иессей', 'мария',
]);

// High-precision closed-class pronoun map (handles syncretism like его/её/их/мне/им cleanly)
interface PronounSpec {
  lemma: string;
  cases: RussianCase[];
  defaultCase: RussianCase;
  number: 'sg' | 'pl';
  person?: '1' | '2' | '3';
}

const PRONOUN_TABLE: Record<string, PronounSpec> = {
  я: {lemma: 'я', cases: ['nom'], defaultCase: 'nom', number: 'sg', person: '1'},
  меня: {lemma: 'я', cases: ['gen', 'acc'], defaultCase: 'acc', number: 'sg', person: '1'},
  мне: {lemma: 'я', cases: ['dat', 'loc'], defaultCase: 'dat', number: 'sg', person: '1'},
  мной: {lemma: 'я', cases: ['ins'], defaultCase: 'ins', number: 'sg', person: '1'},
  мною: {lemma: 'я', cases: ['ins'], defaultCase: 'ins', number: 'sg', person: '1'},
  ты: {lemma: 'ты', cases: ['nom'], defaultCase: 'nom', number: 'sg', person: '2'},
  тебя: {lemma: 'ты', cases: ['gen', 'acc'], defaultCase: 'acc', number: 'sg', person: '2'},
  тебе: {lemma: 'ты', cases: ['dat', 'loc'], defaultCase: 'dat', number: 'sg', person: '2'},
  тобой: {lemma: 'ты', cases: ['ins'], defaultCase: 'ins', number: 'sg', person: '2'},
  тобою: {lemma: 'ты', cases: ['ins'], defaultCase: 'ins', number: 'sg', person: '2'},
  он: {lemma: 'он', cases: ['nom'], defaultCase: 'nom', number: 'sg', person: '3'},
  она: {lemma: 'она', cases: ['nom'], defaultCase: 'nom', number: 'sg', person: '3'},
  оно: {lemma: 'оно', cases: ['nom'], defaultCase: 'nom', number: 'sg', person: '3'},
  его: {lemma: 'он', cases: ['gen', 'acc'], defaultCase: 'gen', number: 'sg', person: '3'},
  него: {lemma: 'он', cases: ['gen', 'acc'], defaultCase: 'gen', number: 'sg', person: '3'},
  ему: {lemma: 'он', cases: ['dat'], defaultCase: 'dat', number: 'sg', person: '3'},
  нему: {lemma: 'он', cases: ['dat'], defaultCase: 'dat', number: 'sg', person: '3'},
  им: {lemma: 'он', cases: ['ins', 'dat'], defaultCase: 'dat', number: 'pl', person: '3'},
  ним: {lemma: 'он', cases: ['ins', 'dat'], defaultCase: 'ins', number: 'sg', person: '3'},
  нем: {lemma: 'он', cases: ['loc'], defaultCase: 'loc', number: 'sg', person: '3'},
  нём: {lemma: 'он', cases: ['loc'], defaultCase: 'loc', number: 'sg', person: '3'},
  ее: {lemma: 'она', cases: ['gen', 'acc'], defaultCase: 'gen', number: 'sg', person: '3'},
  её: {lemma: 'она', cases: ['gen', 'acc'], defaultCase: 'gen', number: 'sg', person: '3'},
  нее: {lemma: 'она', cases: ['gen', 'acc'], defaultCase: 'gen', number: 'sg', person: '3'},
  неё: {lemma: 'она', cases: ['gen', 'acc'], defaultCase: 'gen', number: 'sg', person: '3'},
  ей: {lemma: 'она', cases: ['dat', 'ins'], defaultCase: 'dat', number: 'sg', person: '3'},
  ней: {lemma: 'она', cases: ['loc', 'dat', 'ins'], defaultCase: 'loc', number: 'sg', person: '3'},
  ею: {lemma: 'она', cases: ['ins'], defaultCase: 'ins', number: 'sg', person: '3'},
  нею: {lemma: 'она', cases: ['ins'], defaultCase: 'ins', number: 'sg', person: '3'},
  мы: {lemma: 'мы', cases: ['nom'], defaultCase: 'nom', number: 'pl', person: '1'},
  нас: {lemma: 'мы', cases: ['gen', 'acc', 'loc'], defaultCase: 'acc', number: 'pl', person: '1'},
  нам: {lemma: 'мы', cases: ['dat'], defaultCase: 'dat', number: 'pl', person: '1'},
  нами: {lemma: 'мы', cases: ['ins'], defaultCase: 'ins', number: 'pl', person: '1'},
  вы: {lemma: 'вы', cases: ['nom'], defaultCase: 'nom', number: 'pl', person: '2'},
  вас: {lemma: 'вы', cases: ['gen', 'acc', 'loc'], defaultCase: 'acc', number: 'pl', person: '2'},
  вам: {lemma: 'вы', cases: ['dat'], defaultCase: 'dat', number: 'pl', person: '2'},
  вами: {lemma: 'вы', cases: ['ins'], defaultCase: 'ins', number: 'pl', person: '2'},
  они: {lemma: 'они', cases: ['nom'], defaultCase: 'nom', number: 'pl', person: '3'},
  их: {lemma: 'они', cases: ['gen', 'acc', 'loc'], defaultCase: 'gen', number: 'pl', person: '3'},
  них: {lemma: 'они', cases: ['gen', 'acc', 'loc'], defaultCase: 'loc', number: 'pl', person: '3'},
  ими: {lemma: 'они', cases: ['ins'], defaultCase: 'ins', number: 'pl', person: '3'},
  ними: {lemma: 'они', cases: ['ins'], defaultCase: 'ins', number: 'pl', person: '3'},
  себя: {lemma: 'себя', cases: ['gen', 'acc'], defaultCase: 'acc', number: 'sg'},
  себе: {lemma: 'себя', cases: ['dat', 'loc'], defaultCase: 'dat', number: 'sg'},
  собой: {lemma: 'себя', cases: ['ins'], defaultCase: 'ins', number: 'sg'},
  собою: {lemma: 'себя', cases: ['ins'], defaultCase: 'ins', number: 'sg'},
  кто: {lemma: 'кто', cases: ['nom'], defaultCase: 'nom', number: 'sg'},
  кого: {lemma: 'кто', cases: ['gen', 'acc'], defaultCase: 'acc', number: 'sg'},
  кому: {lemma: 'кто', cases: ['dat'], defaultCase: 'dat', number: 'sg'},
  кем: {lemma: 'кто', cases: ['ins'], defaultCase: 'ins', number: 'sg'},
  ком: {lemma: 'кто', cases: ['loc'], defaultCase: 'loc', number: 'sg'},
  чего: {lemma: 'что', cases: ['gen'], defaultCase: 'gen', number: 'sg'},
  чему: {lemma: 'что', cases: ['dat'], defaultCase: 'dat', number: 'sg'},
  чем: {lemma: 'что', cases: ['ins', 'loc'], defaultCase: 'ins', number: 'sg'},
  чём: {lemma: 'что', cases: ['loc'], defaultCase: 'loc', number: 'sg'},
  никто: {lemma: 'никто', cases: ['nom'], defaultCase: 'nom', number: 'sg'},
  никого: {lemma: 'никто', cases: ['gen', 'acc'], defaultCase: 'gen', number: 'sg'},
  никому: {lemma: 'никто', cases: ['dat'], defaultCase: 'dat', number: 'sg'},
  ничего: {lemma: 'ничто', cases: ['gen'], defaultCase: 'gen', number: 'sg'},
  все: {lemma: 'весь', cases: ['nom', 'acc'], defaultCase: 'nom', number: 'pl'},
  всё: {lemma: 'весь', cases: ['nom', 'acc'], defaultCase: 'acc', number: 'sg'},
  весь: {lemma: 'весь', cases: ['nom', 'acc'], defaultCase: 'nom', number: 'sg'},
  вся: {lemma: 'весь', cases: ['nom'], defaultCase: 'nom', number: 'sg'},
  всю: {lemma: 'весь', cases: ['acc'], defaultCase: 'acc', number: 'sg'},
  всего: {lemma: 'весь', cases: ['gen', 'acc'], defaultCase: 'gen', number: 'sg'},
  всему: {lemma: 'весь', cases: ['dat'], defaultCase: 'dat', number: 'sg'},
  всем: {lemma: 'весь', cases: ['ins', 'dat', 'loc'], defaultCase: 'dat', number: 'pl'},
  всём: {lemma: 'весь', cases: ['loc'], defaultCase: 'loc', number: 'sg'},
  всеми: {lemma: 'весь', cases: ['ins'], defaultCase: 'ins', number: 'pl'},
  всех: {lemma: 'весь', cases: ['gen', 'acc', 'loc'], defaultCase: 'gen', number: 'pl'},
  всей: {lemma: 'весь', cases: ['gen', 'dat', 'ins', 'loc'], defaultCase: 'gen', number: 'sg'},
  этот: {lemma: 'этот', cases: ['nom', 'acc'], defaultCase: 'nom', number: 'sg'},
  эта: {lemma: 'этот', cases: ['nom'], defaultCase: 'nom', number: 'sg'},
  это: {lemma: 'этот', cases: ['nom', 'acc'], defaultCase: 'nom', number: 'sg'},
  эти: {lemma: 'этот', cases: ['nom', 'acc'], defaultCase: 'nom', number: 'pl'},
  этого: {lemma: 'этот', cases: ['gen', 'acc'], defaultCase: 'gen', number: 'sg'},
  этому: {lemma: 'этот', cases: ['dat'], defaultCase: 'dat', number: 'sg'},
  этим: {lemma: 'этот', cases: ['ins', 'dat'], defaultCase: 'ins', number: 'sg'},
  этом: {lemma: 'этот', cases: ['loc'], defaultCase: 'loc', number: 'sg'},
  эту: {lemma: 'этот', cases: ['acc'], defaultCase: 'acc', number: 'sg'},
  этой: {lemma: 'этот', cases: ['gen', 'dat', 'ins', 'loc'], defaultCase: 'loc', number: 'sg'},
  этих: {lemma: 'этот', cases: ['gen', 'acc', 'loc'], defaultCase: 'gen', number: 'pl'},
  этими: {lemma: 'этот', cases: ['ins'], defaultCase: 'ins', number: 'pl'},
  тот: {lemma: 'тот', cases: ['nom', 'acc'], defaultCase: 'nom', number: 'sg'},
  та: {lemma: 'тот', cases: ['nom'], defaultCase: 'nom', number: 'sg'},
  то: {lemma: 'тот', cases: ['nom', 'acc'], defaultCase: 'nom', number: 'sg'},
  те: {lemma: 'тот', cases: ['nom', 'acc'], defaultCase: 'nom', number: 'pl'},
  того: {lemma: 'тот', cases: ['gen', 'acc'], defaultCase: 'gen', number: 'sg'},
  тому: {lemma: 'тот', cases: ['dat'], defaultCase: 'dat', number: 'sg'},
  тем: {lemma: 'тот', cases: ['ins', 'dat'], defaultCase: 'ins', number: 'sg'},
  том: {lemma: 'тот', cases: ['loc'], defaultCase: 'loc', number: 'sg'},
  ту: {lemma: 'тот', cases: ['acc'], defaultCase: 'acc', number: 'sg'},
  той: {lemma: 'тот', cases: ['gen', 'dat', 'ins', 'loc'], defaultCase: 'loc', number: 'sg'},
  тех: {lemma: 'тот', cases: ['gen', 'acc', 'loc'], defaultCase: 'gen', number: 'pl'},
  теми: {lemma: 'тот', cases: ['ins'], defaultCase: 'ins', number: 'pl'},
};

const VOCATIVE_FORMS: Record<string, string> = {
  боже: 'Бог',
  господи: 'Господь',
  отче: 'Отец',
  сыне: 'Сын',
  учителю: 'Учитель',
  владыко: 'Владыка',
  царю: 'Царь',
  друже: 'Друг',
  человече: 'Человек',
  старче: 'Старец',
  брате: 'Брат',
  княже: 'Князь',
  душе: 'Дух',
  христе: 'Христос',
  иисусе: 'Иисус',
};

// High-frequency Biblical verb valency & aspect pairs (lemma-based, works across every chapter!)
const DATIVE_GOVERNING_VERBS = new Set([
  'сказать', 'говорить', 'ответить', 'отвечать', 'дать', 'давать', 'отдать', 'отдавать', 'передать',
  'повелеть', 'повелевать', 'приказать', 'приказывать', 'велеть', 'явиться', 'являться',
  'поклониться', 'поклоняться', 'служить', 'послужить', 'помочь', 'помогать', 'верить', 'поверить', 'уверовать',
  'доверять', 'обещать', 'показать', 'показывать', 'написать', 'писать', 'послать', 'посылать',
  'простить', 'прощать', 'молиться', 'помолиться', 'возвестить', 'возвещать', 'проповедовать',
  'принадлежать', 'следовать', 'последовать', 'повиноваться', 'покориться', 'покоряться',
  'радоваться', 'порадоваться', 'удивиться', 'удивляться', 'завидовать', 'мстить', 'отмстить',
  'учить', 'научить', 'объяснить', 'объяснять', 'открыть', 'открывать', 'предложить', 'принести', 'приносить',
  'подарить', 'даровать', 'воздать', 'воздавать', 'благоволить', 'угодить', 'угождать', 'противиться',
]);

const INSTRUMENTAL_GOVERNING_VERBS = new Set([
  'стать', 'становиться', 'быть', 'бывать', 'являться', 'оказаться', 'оказываться', 'сделаться',
  'назвать', 'называть', 'называться', 'именоваться', 'считать', 'считаться', 'признать',
  'исполниться', 'исполняться', 'наполниться', 'наполняться', 'овладеть', 'владеть', 'обладать',
  'править', 'управлять', 'руководить', 'начальствовать', 'царствовать', 'распоряжаться',
  'пользоваться', 'воспользоваться', 'наслаждаться', 'гордиться', 'хвалиться', 'восхищаться',
  'клясться', 'поклясться', 'дышать', 'питаться', 'жертвовать', 'пожертвовать', 'заниматься',
  'покрыть', 'покрывать', 'помазать', 'окропить', 'увенчать', 'поразить', 'поражать',
]);

const GENITIVE_GOVERNING_VERBS = new Set([
  'бояться', 'убояться', 'побояться', 'опасаться', 'искать', 'желать', 'пожелать', 'жаждать', 'алкать',
  'просить', 'попросить', 'требовать', 'потребовать', 'ждать', 'ожидать', 'достичь', 'достигнуть', 'достигать',
  'лишиться', 'лишаться', 'избежать', 'избегать', 'стыдиться', 'постыдиться', 'чуждаться', 'удаляться',
  'касаться', 'коснуться', 'прикоснуться', 'держаться', 'придерживаться', 'слушаться', 'послушаться',
  'удостоиться', 'насытиться', 'напиться', 'вкусить', 'испытать', 'стоить', 'заслуживать',
]);

const MOTION_INTO_VERBS = new Set([
  'идти', 'пойти', 'войти', 'входить', 'прийти', 'приходить', 'выходить', 'выйти', 'взойти', 'восходить',
  'сойти', 'сходить', 'спуститься', 'подняться', 'бежать', 'побежать', 'прибежать', 'лететь',
  'послать', 'посылать', 'отправить', 'отправлять', 'вести', 'привести', 'ввести', 'отвести',
  'бросить', 'бросать', 'ввергнуть', 'положить', 'класть', 'поставить', 'ставить', 'посадить', 'сесть',
  'пасть', 'падать', 'упасть', 'обратиться', 'обращаться', 'вернуться', 'возвратиться', 'возвращаться',
  'смотреть', 'посмотреть', 'взглянуть', 'воззреть', 'верить', 'уверовать', 'веровать', 'направиться',
  'принести', 'внести', 'попасть', 'погрузить', 'крестить', 'превратить', 'превратиться',
]);

const ASPECT_PAIRS: Record<string, string> = {
  говорить: 'говори́ть (НСВ) ↔ сказа́ть (СВ)',
  сказать: 'сказа́ть (СВ) ↔ говори́ть (НСВ)',
  видеть: 'ви́деть (НСВ) ↔ уви́деть (СВ)',
  увидеть: 'уви́деть (СВ) ↔ ви́деть (НСВ)',
  слышать: 'слы́шать (НСВ) ↔ услы́шать (СВ)',
  услышать: 'услы́шать (СВ) ↔ слы́шать (НСВ)',
  давать: 'дава́ть (НСВ) ↔ дать (СВ)',
  дать: 'дать (СВ) ↔ дава́ть (НСВ)',
  отдавать: 'отдава́ть (НСВ) ↔ отда́ть (СВ)',
  отдать: 'отда́ть (СВ) ↔ отдава́ть (НСВ)',
  брать: 'брать (НСВ) ↔ взять (СВ)',
  взять: 'взять (СВ) ↔ брать (НСВ)',
  делать: 'де́лать (НСВ) ↔ сде́лать (СВ)',
  сделать: 'сде́лать (СВ) ↔ де́лать (НСВ)',
  творить: 'твори́ть (НСВ) ↔ сотвори́ть (СВ)',
  сотворить: 'сотвори́ть (СВ) ↔ твори́ть (НСВ)',
  создавать: 'создава́ть (НСВ) ↔ созда́ть (СВ)',
  создать: 'созда́ть (СВ) ↔ создава́ть (НСВ)',
  любить: 'люби́ть (НСВ) ↔ возлюби́ть / полюби́ть (СВ)',
  возлюбить: 'возлюби́ть (СВ) ↔ люби́ть (НСВ)',
  полюбить: 'полюби́ть (СВ) ↔ люби́ть (НСВ)',
  идти: 'идти́ (НСВ) ↔ пойти́ (СВ)',
  пойти: 'пойти́ (СВ) ↔ идти́ (НСВ)',
  приходить: 'приходи́ть (НСВ) ↔ прийти́ (СВ)',
  прийти: 'прийти́ (СВ) ↔ приходи́ть (НСВ)',
  входить: 'входи́ть (НСВ) ↔ войти́ (СВ)',
  войти: 'войти́ (СВ) ↔ входи́ть (НСВ)',
  выходить: 'выходи́ть (НСВ) ↔ вы́йти (СВ)',
  выйти: 'вы́йти (СВ) ↔ выходи́ть (НСВ)',
  знать: 'знать (НСВ) ↔ узна́ть (СВ)',
  узнать: 'узна́ть (СВ) ↔ знать (НСВ)',
  верить: 'ве́рить (НСВ) ↔ пове́рить / уве́ровать (СВ)',
  поверить: 'пове́рить (СВ) ↔ ве́рить (НСВ)',
  уверовать: 'уве́ровать (СВ) ↔ ве́рить (НСВ)',
  спасать: 'спаса́ть (НСВ) ↔ спасти́ (СВ)',
  спасти: 'спасти́ (СВ) ↔ спаса́ть (НСВ)',
  прощать: 'проща́ть (НСВ) ↔ прости́ть (СВ)',
  простить: 'прости́ть (СВ) ↔ проща́ть (НСВ)',
  благословлять: 'благословля́ть (НСВ) ↔ благослови́ть (СВ)',
  благословить: 'благослови́ть (СВ) ↔ благословля́ть (НСВ)',
  отвечать: 'отвеча́ть (НСВ) ↔ отве́тить (СВ)',
  ответить: 'отве́тить (СВ) ↔ отвеча́ть (НСВ)',
  посылать: 'посыла́ть (НСВ) ↔ посла́ть (СВ)',
  послать: 'посла́ть (СВ) ↔ посыла́ть (НСВ)',
  принимать: 'принима́ть (НСВ) ↔ приня́ть (СВ)',
  принять: 'приня́ть (СВ) ↔ принима́ть (НСВ)',
  понимать: 'понима́ть (НСВ) ↔ поня́ть (СВ)',
  понять: 'поня́ть (СВ) ↔ понима́ть (НСВ)',
  писать: 'писа́ть (НСВ) ↔ написа́ть (СВ)',
  написать: 'написа́ть (СВ) ↔ писа́ть (НСВ)',
  исцелять: 'исцеля́ть (НСВ) ↔ исцели́ть (СВ)',
  исцелить: 'исцели́ть (СВ) ↔ исцеля́ть (НСВ)',
  судить: 'суди́ть (НСВ) ↔ осуди́ть (СВ)',
  осудить: 'осуди́ть (СВ) ↔ суди́ть (НСВ)',
  хранить: 'храни́ть (НСВ) ↔ сохрани́ть (СВ)',
  сохранить: 'сохрани́ть (СВ) ↔ храни́ть (НСВ)',
  умирать: 'умира́ть (НСВ) ↔ умере́ть (СВ)',
  умереть: 'умере́ть (СВ) ↔ умира́ть (НСВ)',
  воскресать: 'воскреса́ть (НСВ) ↔ воскре́снуть (СВ)',
  воскреснуть: 'воскре́снуть (СВ) ↔ воскреса́ть (НСВ)',
  открывать: 'открыва́ть (НСВ) ↔ откры́ть (СВ)',
  открыть: 'откры́ть (СВ) ↔ открыва́ть (НСВ)',
  называть: 'называ́ть (НСВ) ↔ назва́ть (СВ)',
  назвать: 'назва́ть (СВ) ↔ называ́ть (НСВ)',
  призывать: 'призыва́ть (НСВ) ↔ призва́ть (СВ)',
  призвать: 'призва́ть (СВ) ↔ призыва́ть (НСВ)',
  исполнять: 'исполня́ть (НСВ) ↔ испо́лнить (СВ)',
  исполнить: 'испо́лнить (СВ) ↔ исполня́ть (НСВ)',
};

const CASE_TO_CATEGORY: Record<RussianCase, GrammarCategory> = {
  nom: 'case_nom',
  gen: 'case_gen',
  dat: 'case_dat',
  acc: 'case_acc',
  ins: 'case_ins',
  loc: 'case_loc',
  voc: 'case_voc',
};

const CASE_NAME_RU: Record<RussianCase, string> = {
  nom: 'Именительный падеж',
  gen: 'Родительный падеж',
  dat: 'Дательный падеж',
  acc: 'Винительный падеж',
  ins: 'Творительный падеж',
  loc: 'Предложный падеж',
  voc: 'Звательная форма',
};

const CASE_NAME_EN: Record<RussianCase, string> = {
  nom: 'Nominative',
  gen: 'Genitive',
  dat: 'Dative',
  acc: 'Accusative',
  ins: 'Instrumental',
  loc: 'Prepositional',
  voc: 'Vocative',
};

const CASE_NAME_ZH: Record<RussianCase, string> = {
  nom: '主格',
  gen: '属格',
  dat: '与格',
  acc: '宾格',
  ins: '工具格',
  loc: '前置格',
  voc: '呼格',
};

function parseFeats(feats: string) {
  const parts = new Set(feats.split(',').filter(Boolean));
  let gramCase: RussianCase | undefined;
  for (const c of ['nom', 'gen', 'dat', 'acc', 'ins', 'loc', 'voc'] as const) {
    if (parts.has(c)) {
      gramCase = c;
      break;
    }
  }
  const aspect: VerbAspect | undefined = parts.has('pf') ? 'pf' : parts.has('ipf') ? 'ipf' : undefined;
  let tense: VerbTense | undefined;
  if (parts.has('imp')) tense = 'imp';
  else if (parts.has('past')) tense = 'past';
  else if (parts.has('fut')) tense = 'fut';
  else if (parts.has('pres')) tense = 'pres';

  const number: 'sg' | 'pl' | undefined = parts.has('pl') ? 'pl' : parts.has('sg') ? 'sg' : undefined;
  const gender: 'm' | 'f' | 'n' | undefined = parts.has('m') ? 'm' : parts.has('f') ? 'f' : parts.has('n') ? 'n' : undefined;
  const person: '1' | '2' | '3' | undefined = parts.has('1per')
    ? '1'
    : parts.has('2per')
      ? '2'
      : parts.has('3per')
        ? '3'
        : undefined;

  return {gramCase, aspect, tense, number, gender, person};
}

function guessAspectHeuristic(lower: string, lemma: string): VerbAspect {
  const base = (lemma || lower).replace(/ё/g, 'е');
  if (/(ывать|ивать|ываться|иваться|вать|ваться|ывал|ивал|ывает|ивает)$/.test(base) && !/^(дать|стать|звать|взять)/.test(base)) {
    return 'ipf';
  }
  if (/(нуть|нуться|нул|нула|нуло|нули)$/.test(base) && !/^(тянут|тонут|гнут|мерзнут|сохнут)/.test(base)) {
    return 'pf';
  }
  if (/^(сказа|да[лвть]|взя|ста[лнть]|прий|приш|вой|вош|сой|сош|вый|выш|пой|пош|увид|услыш|найд|наш[её]л|поня|приня|умер|спас|прост[ия]|реш[иа]|брос|конч|лечь|лег|сест|сел|паст|пал|посла|созда|отда|назва|сотвор|возлюб|повел|благослов[ия]|ответил|ответи|сказал)/.test(base)) {
    return 'pf';
  }
  if (/^(бы[лвть]|буд|жи[лвть]|зна[люет]|люб[ию]|вид[еи]|слыш|говор|дела|ид[ует]|ход[и]|нос[и]|вод[и]|пис[а]|чит[а]|пе[лть]|пи[лть]|есть|спа[лть]|сто[яи]|сид[еи]|леж[аи]|мол[и]|вер[и]|жд[ау]|иск[а]|хран[и]|служ[и]|уч[и]|суд[и]|твор[и]|име[люет]|мо[гч]|хот[е]|бо[яи]|рад[оу])/.test(base)) {
    return 'ipf';
  }
  if (
    /^(воз|вос|из|ис|раз|рас|пере|при|про|от|под|над|об|обо|вы|за|на|по|со|у|с)/.test(base) &&
    base.length >= 6 &&
    !/(ать|ять)$/.test(base)
  ) {
    return 'pf';
  }
  return 'ipf';
}

function guessTenseHeuristic(lower: string, aspect: VerbAspect): VerbTense {
  const norm = lower.replace(/ё/g, 'е');
  if (/(ть|ться|ти|чь)$/.test(norm)) return 'inf';
  if (
    /(лся|лась|лось|лись|[аяиеуыо]л|[аяиеуыо]ла|[аяиеуыо]ло|[аяиеуыо]ли)$/.test(norm) &&
    norm.length >= 3
  ) {
    return 'past';
  }
  if (/^(шел|шла|шло|шли|вошел|сошел|пришел|вышел|ушел|пошел|мог|могла|могло|могли|рек)$/.test(norm)) {
    return 'past';
  }
  if (/^(буду|будешь|будет|будем|будете|будут)$/.test(norm)) return 'fut';
  if (/(ай|яй|ей|ой|уй|айте|яйте|ейте|ойте|уйте)$/.test(norm)) return 'imp';
  if (/(ешь|ишь|ет|ит|ем|им|ете|ите|ут|ют|ат|ят|у|ю)$/.test(norm)) {
    return aspect === 'pf' ? 'fut' : 'pres';
  }
  return 'pres';
}

/** Checks whether a Russian ending is morphologically compatible with a given case */
function endingFitsCase(lower: string, target: RussianCase): boolean {
  if (INDECLINABLE_NAMES.has(lower)) return true;
  if (PRONOUN_TABLE[lower]) return PRONOUN_TABLE[lower].cases.includes(target);
  switch (target) {
    case 'ins':
      return /(ом|ем|ём|ой|ей|ёй|ою|ею|ью|ами|ями|ым|им|ыми|ими|мя)$/.test(lower);
    case 'loc':
      return /(е|и|у|ю|ах|ях|ом|ем|ой|ей|ых|их)$/.test(lower);
    case 'dat':
      return /(у|ю|е|и|ам|ям|ому|ему|ой|ей|ым|им)$/.test(lower);
    case 'gen':
      return /(а|я|ы|и|ов|ев|ёв|ей|ого|его|ой|ей|ых|их|[бвгджзклмнпрстфхцчшщь])$/.test(lower);
    case 'acc':
      return /(у|ю|а|я|о|е|ы|и|ь|ого|его|ую|юю|ое|ее|ые|ие|ый|ий|ой|ых|их|[бвгджзклмнпрстфхцчшщ])$/.test(lower);
    case 'nom':
      return true;
    case 'voc':
      return Boolean(VOCATIVE_FORMS[lower]);
  }
}

function guessCaseFromSuffix(lower: string): {pos: TokenGrammarAnnotation['pos']; gramCase: RussianCase; number?: 'sg' | 'pl'} | null {
  if (lower.length < 3) return null;
  if (/(ами|ями)$/.test(lower) && lower.length > 4) return {pos: 'noun', gramCase: 'ins', number: 'pl'};
  if (/(ах|ях)$/.test(lower) && lower.length > 4) return {pos: 'noun', gramCase: 'loc', number: 'pl'};
  if (/(ам|ям)$/.test(lower) && lower.length > 4) return {pos: 'noun', gramCase: 'dat', number: 'pl'};
  if (/(ыми|ими)$/.test(lower) && lower.length > 4) return {pos: 'adj', gramCase: 'ins', number: 'pl'};
  if (/(ому|ему)$/.test(lower) && lower.length > 4) return {pos: 'adj', gramCase: 'dat', number: 'sg'};
  if (/(ого|его)$/.test(lower) && lower.length > 4) return {pos: 'adj', gramCase: 'gen', number: 'sg'};
  if (/(ых|их)$/.test(lower) && lower.length > 4) return {pos: 'adj', gramCase: 'gen', number: 'pl'};
  if (/(ую|юю)$/.test(lower) && lower.length > 4) return {pos: 'adj', gramCase: 'acc', number: 'sg'};
  if (/(ый|ий|ой|ая|яя|ое|ее|ые|ие)$/.test(lower) && lower.length > 4) {
    return {pos: 'adj', gramCase: 'nom', number: /(ые|ие)$/.test(lower) ? 'pl' : 'sg'};
  }
  if (/(ом|ем|ём|ою|ею|ью)$/.test(lower) && lower.length > 3) return {pos: 'noun', gramCase: 'ins', number: 'sg'};
  if (/(ов|ев|ёв)$/.test(lower) && lower.length > 4) return {pos: 'noun', gramCase: 'gen', number: 'pl'};
  if (/(у|ю)$/.test(lower) && lower.length > 3) return {pos: 'noun', gramCase: 'acc', number: 'sg'};
  if (/(е)$/.test(lower) && lower.length > 3) return {pos: 'noun', gramCase: 'loc', number: 'sg'};
  if (/(и|ы)$/.test(lower) && lower.length > 3) return {pos: 'noun', gramCase: 'gen', number: 'sg'};
  return {pos: 'noun', gramCase: 'nom', number: 'sg'};
}

interface DraftToken {
  idx: number;
  clean: string;
  lower: string;
  stressed: string;
  leadingPunct: string;
  trailingPunct: string;
  lemma: string;
  pos: TokenGrammarAnnotation['pos'];
  gramCase?: RussianCase;
  aspect?: VerbAspect;
  tense?: VerbTense;
  number?: 'sg' | 'pl';
  gender?: 'm' | 'f' | 'n';
  person?: '1' | '2' | '3';
  confidence: 'high' | 'medium' | 'low';
  isDeclinable: boolean;
  governedBy?: GrammarTriggerLink;
  governsIndices: number[];
  whyOverride?: {ru: string; en: string; zh: string};
}

function isClauseBreakAfter(punct: string): boolean {
  return /[,;:.!?—–]/.test(punct);
}

function buildWhyExplanation(draft: DraftToken, allDrafts: DraftToken[]): {ru: string; en: string; zh: string} {
  if (draft.whyOverride) return draft.whyOverride;

  if (draft.pos === 'prep') {
    const rule = PREPOSITIONS[draft.lower];
    const targetNames = draft.governsIndices
      .map((i) => allDrafts[i]?.stressed || allDrafts[i]?.clean)
      .filter(Boolean)
      .slice(0, 2);
    const targetSuffixRu = targetNames.length > 0 ? ` → управляет «${targetNames.join(' ')}»` : '';
    const targetSuffixEn = targetNames.length > 0 ? ` → governs «${targetNames.join(' ')}»` : '';
    const targetSuffixZh = targetNames.length > 0 ? ` → 支配 «${targetNames.join(' ')}»` : '';
    if (rule) {
      const caseListRu = rule.cases.map((c) => CASE_NAME_RU[c]).join(' / ');
      const caseListEn = rule.cases.map((c) => CASE_NAME_EN[c]).join(' / ');
      const caseListZh = rule.cases.map((c) => CASE_NAME_ZH[c]).join(' / ');
      return {
        ru: `Предлог «${draft.clean}» (${rule.meaningRu}) требует: ${caseListRu}${targetSuffixRu}.`,
        en: `Preposition «${draft.clean}» (${rule.meaningEn}) requires ${caseListEn}${targetSuffixEn}.`,
        zh: `前置词 «${draft.clean}»（${rule.meaningZh}）支配 ${caseListZh}${targetSuffixZh}。`,
      };
    }
  }

  if (draft.pos === 'verb') {
    const asp = draft.aspect ?? 'ipf';
    const tense = draft.tense ?? 'pres';
    if (tense === 'imp') {
      return {
        ru: `Повелительное наклонение (${asp === 'pf' ? 'совершенный вид — однократное действие' : 'несовершенный вид — постоянный призыв/процесс'}).`,
        en: `Imperative mood (${asp === 'pf' ? 'Perfective — single decisive action' : 'Imperfective — ongoing invitation or principle'}).`,
        zh: `命令式（${asp === 'pf' ? '完成体：强调一次性完成或结果' : '未完成体：强调持续遵行或过程'}）。`,
      };
    }
    if (tense === 'fut' && asp === 'pf') {
      return {
        ru: `Глагол совершенного вида с личным окончанием в русском языке выражает Будущее время (завершённое действие впереди).`,
        en: `A conjugated Perfective verb expresses the Future tense in Russian (a completed action ahead).`,
        zh: `俄语中完成体动词的变位形式直接表达将来时（表示将来必定完成的结果）。`,
      };
    }
    if (tense === 'past') {
      return asp === 'pf'
        ? {
            ru: `Прошедшее время, совершенный вид: действие завершилось и принесло конкретный результат.`,
            en: `Past tense, Perfective aspect: a completed event with a concrete outcome.`,
            zh: `过去时完成体：动作已经彻底完成并产生了明确结果。`,
          }
        : {
            ru: `Прошедшее время, несовершенный вид: фоновое состояние, длительный процесс или повторявшееся действие.`,
            en: `Past tense, Imperfective aspect: ongoing background state, process, or repeated action.`,
            zh: `过去时未完成体：描述持续的状态、过程或反复发生的动作。`,
          };
    }
    if (tense === 'inf') {
      return {
        ru: `Инфинитив (${asp === 'pf' ? 'совершенный вид — нацелен на результат' : 'несовершенный вид — называет сам процесс'}).`,
        en: `Infinitive (${asp === 'pf' ? 'Perfective — focused on completion' : 'Imperfective — names the ongoing action'}).`,
        zh: `动词不定式（${asp === 'pf' ? '完成体：侧重达成结果' : '未完成体：侧重动作本身与过程'}）。`,
      };
    }
    return {
      ru: `Настоящее время, несовершенный вид: действие происходит сейчас или является постоянной истиной.`,
      en: `Present tense, Imperfective aspect: happening now or expressing an enduring truth.`,
      zh: `现在时未完成体：表示正在进行或永恒不变的真理。`,
    };
  }

  // Case-based fallback explanations when no explicit external trigger was linked
  switch (draft.gramCase) {
    case 'voc':
      return {
        ru: `Звательная форма: прямое, молитвенное или торжественное обращение в Библии.`,
        en: `Vocative form: direct solemn or prayerful address in Scripture.`,
        zh: `呼格形式：圣经中用于直接呼唤或祷告呼求的庄重形式。`,
      };
    case 'nom':
      return {
        ru: `Именительный падеж (кто? что?): подлежащее — главный деятель или тема этого высказывания.`,
        en: `Nominative case (who? what?): the grammatical subject performing the action or being described.`,
        zh: `主格（谁？什么？）：句子中的主语，表示动作的发出者或被描述的主体。`,
      };
    case 'gen':
      return {
        ru: `Родительный падеж (кого? чего?): выражает принадлежность, происхождение, количество или отрицание.`,
        en: `Genitive case (of whom? of what?): expresses possession, origin, quantity, or absence.`,
        zh: `属格（谁的？什么的？）：常表示所属关系、来源、数量或否定。`,
      };
    case 'dat':
      return {
        ru: `Дательный падеж (кому? чему?): указывает на адресата, получателя действия или направление.`,
        en: `Dative case (to whom?): marks the recipient, beneficiary, or direction of an action.`,
        zh: `与格（给谁？向谁？）：表示动作的接收者、对象或朝向。`,
      };
    case 'acc':
      return {
        ru: `Винительный падеж (кого? что?): прямой объект, на который непосредственно направлено действие.`,
        en: `Accusative case (whom? what?): the direct object receiving the verb's action.`,
        zh: `宾格（谁？什么？）：动作直接施加的直接宾语。`,
      };
    case 'ins':
      return {
        ru: `Творительный падеж (кем? чем?): инструмент, способ действия, сопровождение или роль/состояние.`,
        en: `Instrumental case (with/by what?): marks the means, accompaniment, or role/status.`,
        zh: `工具格（用什么？同谁？）：表示手段、方式、伴随或身份状态。`,
      };
    case 'loc':
      return {
        ru: `Предложный падеж (где? о ком?): всегда используется с предлогом для указания места или темы.`,
        en: `Prepositional case (where? about what?): used after prepositions for location or topic.`,
        zh: `前置格（在何处？关于什么？）：固定与前置词连用，表示地点或谈论的主题。`,
      };
    default:
      return {
        ru: `Служебное слово связывает части предложения и задаёт интонацию.`,
        en: `Function word connecting clauses or shading sentence meaning.`,
        zh: `连接句子成分或表达语气的虚词。`,
      };
  }
}

/**
 * Context-aware algorithmic Russian morphosyntactic analyzer for any Bible verse.
 * Combines 16,000+ pymorphy3 Biblical wordforms with live clause-level preposition/verb government,
 * dual-case disambiguation, genitive-chain detection, and adjective-noun agreement.
 */
export function analyzeVerseGrammar(tokens: ParsedWordToken[]): TokenGrammarAnnotation[] {
  // PASS 1: Base lexical & morphological tagging
  const drafts: DraftToken[] = tokens.map((tok, idx) => {
    const clean = stripStress(tok.clean).trim();
    const lower = clean.toLowerCase();
    const stressed = addRussianStress(clean);

    const base: DraftToken = {
      idx,
      clean,
      lower,
      stressed,
      leadingPunct: tok.leadingPunct || '',
      trailingPunct: tok.trailingPunct || '',
      lemma: lower,
      pos: 'other',
      confidence: 'low',
      isDeclinable: false,
      governsIndices: [],
    };

    if (!lower || !/[а-яё]/.test(lower)) return base;

    // 1. Prepositions
    if (PREPOSITIONS[lower]) {
      base.pos = 'prep';
      base.confidence = 'high';
      return base;
    }

    // 2. Vocative forms
    if (VOCATIVE_FORMS[lower]) {
      base.pos = 'noun';
      base.lemma = VOCATIVE_FORMS[lower];
      base.gramCase = 'voc';
      base.isDeclinable = true;
      base.confidence = 'high';
      return base;
    }

    // 3. Conjunctions & particles (except 'что' when preceded by a preposition like 'за что' / 'во что')
    if (CONJUNCTIONS_AND_PARTICLES.has(lower)) {
      base.pos = lower === 'не' || lower === 'ни' || lower === 'бы' || lower === 'ли' || lower === 'же' ? 'particle' : 'conj';
      base.confidence = 'high';
      return base;
    }

    // 4. Indeclinable Biblical names (e.g. Яхве) — wait for syntactic pass to assign exact case!
    if (INDECLINABLE_NAMES.has(lower)) {
      base.pos = 'noun';
      base.lemma = clean;
      base.gramCase = 'nom';
      base.number = 'sg';
      base.isDeclinable = true;
      base.confidence = 'high';
      return base;
    }

    // 5. Closed-class pronouns
    const pron = PRONOUN_TABLE[lower];
    if (pron) {
      base.pos = 'pron';
      base.lemma = pron.lemma;
      base.gramCase = pron.defaultCase;
      base.number = pron.number;
      base.person = pron.person;
      base.isDeclinable = true;
      base.confidence = 'high';
      return base;
    }

    // 6. Full 16,000-wordform pymorphy3 Biblical index
    const nlp = getRuMorph(lower);
    if (nlp) {
      const f = parseFeats(nlp.feats);
      base.lemma = nlp.lemma || lower;
      if (nlp.stressed) base.stressed = nlp.stressed;
      base.number = f.number;
      base.gender = f.gender;
      base.person = f.person;
      base.confidence = 'high';

      if (nlp.posCode === 'V') {
        base.pos = 'verb';
        base.aspect = f.aspect ?? guessAspectHeuristic(lower, base.lemma);
        base.tense = f.tense ?? guessTenseHeuristic(lower, base.aspect);
        if (base.tense === 'pres' && base.aspect === 'pf') base.tense = 'fut';
        return base;
      }
      if (nlp.posCode === 'I') {
        base.pos = 'prep';
        return base;
      }
      if (nlp.posCode === 'C') {
        base.pos = 'conj';
        return base;
      }
      if (nlp.posCode === 'L') {
        base.pos = 'particle';
        return base;
      }
      if (nlp.posCode === 'D') {
        base.pos = 'adv';
        return base;
      }
      if (nlp.posCode === 'N' || nlp.posCode === 'A' || nlp.posCode === 'R' || nlp.posCode === 'P' || nlp.posCode === 'M') {
        base.pos =
          nlp.posCode === 'N'
            ? 'noun'
            : nlp.posCode === 'A'
              ? 'adj'
              : nlp.posCode === 'R'
                ? 'pron'
                : nlp.posCode === 'P'
                  ? 'participle'
                  : 'num';
        base.gramCase = f.gramCase ?? guessCaseFromSuffix(lower)?.gramCase ?? 'nom';
        base.isDeclinable = true;
        return base;
      }
    }

    // 7. Algorithmic Russian suffix/prefix morphological fallback (covers 100% of rare/modern/archaic words)
    const lowerNoYo = lower.replace(/ё/g, 'е');
    if (
      /^(был|была|было|были|буду|будешь|будет|будем|будете|будут|есть|жил|жила|жило|жили|дал|дала|дало|дали|стал|стала|стало|стали|шел|шла|шло|шли|вошел|вошла|вошли|сошел|сошла|сошли|пришел|пришла|пришли|вышел|вышла|вышли|ушел|ушла|ушли|пошел|пошла|пошли|мог|могла|могло|могли|рек)$/.test(
        lowerNoYo
      ) ||
      /(ть|ться|ти|чь|лся|лась|лось|лись|ешь|ишь|ете|ите|ают|яют|еют|уют|ает|яет|еет|ует|ала|ила|ела|ыла|ула|ало|ило|ело|ыло|уло|али|или|ели|ыли|ули)$/.test(
        lowerNoYo
      ) ||
      (/(ал|ял|ил|ел|ул)$/.test(lowerNoYo) &&
        lowerNoYo.length >= 4 &&
        !/^(стол|пол|зал|вал|дар|мир|сын|тело|дело|село|число|масло|русло|крыло|слово)$/.test(lowerNoYo))
    ) {
      base.pos = 'verb';
      base.aspect = guessAspectHeuristic(lower, lower);
      base.tense = guessTenseHeuristic(lower, base.aspect);
      base.confidence = 'medium';
      return base;
    }

    const guessed = guessCaseFromSuffix(lower);
    if (guessed) {
      base.pos = guessed.pos;
      base.gramCase = guessed.gramCase;
      base.number = guessed.number;
      base.isDeclinable = true;
      base.confidence = 'medium';
      return base;
    }

    return base;
  });

  // PASS 2: Clause-level context & government resolution
  let lastVerbInClause: DraftToken | null = null;
  let clauseHasNegation = false;

  for (let i = 0; i < drafts.length; i++) {
    const cur = drafts[i];

    // Reset clause tracking after punctuation boundaries
    if (i > 0 && isClauseBreakAfter(drafts[i - 1].trailingPunct)) {
      lastVerbInClause = null;
      clauseHasNegation = false;
    }

    if (cur.lower === 'не' || cur.lower === 'нет' || cur.lower === 'ни') {
      clauseHasNegation = true;
    }

    // Track analytical future: "будет/будут" + infinitive
    if (/^(буду|будешь|будет|будем|будете|будут)$/.test(cur.lower)) {
      cur.pos = 'verb';
      cur.aspect = 'ipf';
      cur.tense = 'fut';
      for (let k = i + 1; k <= Math.min(drafts.length - 1, i + 3); k++) {
        if (drafts[k].pos === 'verb' && drafts[k].tense === 'inf') {
          drafts[k].tense = 'fut';
          drafts[k].whyOverride = {
            ru: `Составное будущее время («${cur.clean} ${drafts[k].clean}»): несовершенный вид показывает длительное действие в будущем.`,
            en: `Compound Future («${cur.clean} ${drafts[k].clean}»): Imperfective aspect describes an ongoing future action.`,
            zh: `复合将来时（«${cur.clean} ${drafts[k].clean}»）：未完成体表达将来持续进行的动作。`,
          };
          break;
        }
      }
    }

    if (cur.pos === 'verb') {
      lastVerbInClause = cur;
      continue;
    }

    // A. Preposition Government Propagation (highest priority!)
    if (cur.pos === 'prep' && PREPOSITIONS[cur.lower]) {
      const rule = PREPOSITIONS[cur.lower];
      // Look ahead for governed adjectives/pronouns + head noun
      const npIndices: number[] = [];
      for (let k = i + 1; k < Math.min(drafts.length, i + 6); k++) {
        const cand = drafts[k];
        if (k > i + 1 && isClauseBreakAfter(drafts[k - 1].trailingPunct)) break;
        // Allow 'что' right after preposition (во что, за что, на что, от чего)
        if (k === i + 1 && cand.lower === 'что') {
          cand.pos = 'pron';
          cand.lemma = 'что';
          cand.isDeclinable = true;
          npIndices.push(k);
          break;
        }
        if (cand.pos === 'prep' || cand.pos === 'verb' || cand.pos === 'conj') break;
        if (cand.isDeclinable) {
          npIndices.push(k);
          // Stop after reaching the head noun (unless followed by a post-nominal possessive/adjective like "в слове Его" or "в Духе Святом")
          if (cand.pos === 'noun') {
            const after = drafts[k + 1];
            if (after && !isClauseBreakAfter(cand.trailingPunct) && (after.pos === 'adj' || after.pos === 'participle')) {
              if (rule.cases.some((c) => endingFitsCase(after.lower, c))) {
                npIndices.push(k + 1);
              }
            }
            break;
          }
          if (cand.pos === 'pron' && !/^(мой|твой|свой|наш|ваш|этот|тот|весь|всяк|кажд|друг|сам|его|её|их)/.test(cand.lemma)) {
            break;
          }
        } else if (cand.pos !== 'adv') {
          break;
        }
      }

      if (npIndices.length > 0) {
        // Choose exact case for dual-case prepositions
        let chosenCase: RussianCase = rule.defaultCase;
        const head = drafts[npIndices[npIndices.length - 1]];

        if (rule.cases.length > 1) {
          if (cur.lower === 'в' || cur.lower === 'во' || cur.lower === 'на') {
            const verbStem = (lastVerbInClause?.lower || '').replace(/ё/g, 'е');
            const verbMoves = Boolean(
              lastVerbInClause &&
                (MOTION_INTO_VERBS.has(lastVerbInClause.lemma) ||
                  /^(вошел|вошла|вошли|пришел|пришла|пришли|пошел|пошла|пошли|вышел|вышла|вышли|сошел|сошла|сошли|ушел|ушла|ушли|взошел|взошла|взошли|шел|шла|шли|идет|идут|иди|идите|послал|отправил|бросил|положил|поставил|ввел|привел|принес|обратил|повернул|верит|верят|веровал|уверовал|вступил|вознес|взглянул)/.test(
                    verbStem
                  ))
            );
            const canBeLoc = endingFitsCase(head.lower, 'loc');
            const canBeAcc = endingFitsCase(head.lower, 'acc');
            const hasStrongLocEnding =
              /(е|ах|ях|ом|ем|ой|ей|ых|их|нём|ней|ком|чём)$/.test(head.lower) &&
              !/^(небе|море|поле|сердце|слове|имени|времени)$/.test(head.lower)
                ? true
                : /(ах|ях|нём|чём)$/.test(head.lower);
            const hasStrongAccEnding =
              /(у|ю|ую|юю)$/.test(head.lower) &&
              !/(лесу|саду|раю|краю|берегу|дому|полу|углу|году|бою|плену|аду|снегу|ветру|дыму|огню|пиру|рву)$/.test(head.lower);

            if (!canBeLoc && canBeAcc) {
              chosenCase = 'acc';
            } else if (hasStrongAccEnding) {
              chosenCase = 'acc';
            } else if (head.gramCase === 'loc' && !verbMoves) {
              chosenCase = 'loc';
            } else if (head.gramCase === 'acc' && verbMoves) {
              chosenCase = 'acc';
            } else if (hasStrongLocEnding && !verbMoves) {
              chosenCase = 'loc';
            } else if (verbMoves && canBeAcc) {
              chosenCase = 'acc';
            } else {
              chosenCase = head.gramCase && rule.cases.includes(head.gramCase) ? head.gramCase : 'loc';
            }
          } else if (cur.lower === 'с' || cur.lower === 'со') {
            const fitsIns = endingFitsCase(head.lower, 'ins');
            const fitsGen = endingFitsCase(head.lower, 'gen') && !/(ом|ем|ём|ою|ею|ью|ами|ями|им|ым|ими|ыми)$/.test(head.lower);
            chosenCase = fitsIns ? 'ins' : fitsGen ? 'gen' : 'ins';
          } else if (cur.lower === 'за' || cur.lower === 'под' || cur.lower === 'подо') {
            const fitsIns = /(ом|ем|ём|ой|ей|ою|ею|ью|ами|ями|им|ым|ими|ыми)$/.test(head.lower);
            chosenCase = fitsIns ? 'ins' : 'acc';
          } else if (cur.lower === 'по') {
            chosenCase = head.gramCase && rule.cases.includes(head.gramCase) ? head.gramCase : 'dat';
          } else if (cur.lower === 'о' || cur.lower === 'об') {
            chosenCase = 'loc';
          }
        }

        cur.governsIndices = npIndices;
        for (const targetIdx of npIndices) {
          const target = drafts[targetIdx];
          target.gramCase = chosenCase;
          target.governedBy = {tokenIndex: cur.idx, word: cur.clean, role: 'preposition'};
          const isDual = rule.cases.length > 1;
          if (isDual && (cur.lower === 'в' || cur.lower === 'во' || cur.lower === 'на')) {
            target.whyOverride =
              chosenCase === 'loc'
                ? {
                    ru: `После предлога «${cur.clean}» для обозначения места («где?») используется Предложный падеж.`,
                    en: `After «${cur.clean}», static location (“where?”) requires the Prepositional case.`,
                    zh: `前置词 «${cur.clean}» 表示静态位置（“在哪里？”）时，必须使用前置格。`,
                  }
                : {
                    ru: `После предлога «${cur.clean}» при направлении или цели («куда? во что?») используется Винительный падеж.`,
                    en: `After «${cur.clean}», direction or target (“into / onto what?”) requires the Accusative case.`,
                    zh: `前置词 «${cur.clean}» 表示方向或目标（“进入/朝向哪里？”）时，使用宾格。`,
                  };
          } else if (isDual && (cur.lower === 'с' || cur.lower === 'со')) {
            target.whyOverride =
              chosenCase === 'ins'
                ? {
                    ru: `Предлог «${cur.clean}» в значении «вместе с кем/чем?» всегда требует Творительного падежа.`,
                    en: `Preposition «${cur.clean}» meaning “together with” always governs the Instrumental case.`,
                    zh: `前置词 «${cur.clean}» 表示“与……一起”时，固定支配工具格。`,
                  }
                : {
                    ru: `Предлог «${cur.clean}» в значении «откуда? (с поверхности)» требует Родительного падежа.`,
                    en: `Preposition «${cur.clean}» meaning “down from / off” governs the Genitive case.`,
                    zh: `前置词 «${cur.clean}» 表示“从……下来/离开”时，支配属格。`,
                  };
          } else {
            target.whyOverride = {
              ru: `Предлог «${cur.clean}» (${rule.meaningRu}) напрямую задаёт ${CASE_NAME_RU[chosenCase]}.`,
              en: `Preposition «${cur.clean}» (${rule.meaningEn}) directly governs the ${CASE_NAME_EN[chosenCase]} case.`,
              zh: `前置词 «${cur.clean}»（${rule.meaningZh}）直接支配${CASE_NAME_ZH[chosenCase]}。`,
            };
          }
        }
      }
      continue;
    }

    // B. Skip words already governed by a preposition or Vocative
    if (cur.governedBy || cur.gramCase === 'voc' || !cur.isDeclinable) continue;

    // C. Possessive pronouns его/её/их directly before a noun -> Genitive possessive
    if ((cur.lower === 'его' || cur.lower === 'ее' || cur.lower === 'её' || cur.lower === 'их') && drafts[i + 1]?.isDeclinable && !isClauseBreakAfter(cur.trailingPunct)) {
      const nextWord = drafts[i + 1];
      cur.gramCase = 'gen';
      cur.governedBy = {tokenIndex: nextWord.idx, word: nextWord.clean, role: 'noun'};
      cur.whyOverride = {
        ru: `Притяжательная форма «${cur.clean}» указывает на принадлежность к слову «${nextWord.stressed}» (чей?).`,
        en: `Possessive «${cur.clean}» shows belonging to «${nextWord.stressed}» (“whose?”).`,
        zh: `物主形式 «${cur.clean}» 表示归属关系（修饰 «${nextWord.stressed}»，“谁的？”）。`,
      };
      continue;
    }

    // D. Negation Genitive ("нет света", "нет ныне никакого осуждения", "не было тьмы")
    if (clauseHasNegation && endingFitsCase(cur.lower, 'gen') && /(а|я|ы|и|ов|ев|ёв|ей|ого|его|ой|ей|ых|их)$/.test(cur.lower)) {
      let negTrigger: DraftToken | null = null;
      for (let back = i - 1; back >= Math.max(0, i - 4); back--) {
        if (isClauseBreakAfter(drafts[back].trailingPunct)) break;
        const t = drafts[back];
        if (
          t.lower === 'нет' ||
          t.lower === 'нету' ||
          (t.pos === 'verb' && /^(быть|был|была|было|были|будет|будут)$/.test(t.lower))
        ) {
          negTrigger = t;
          break;
        }
      }
      if (negTrigger) {
        cur.gramCase = 'gen';
        cur.governedBy = {tokenIndex: negTrigger.idx, word: negTrigger.clean, role: 'negation'};
        negTrigger.governsIndices.push(cur.idx);
        cur.whyOverride = {
          ru: `Родительный падеж отрицания после «${negTrigger.clean}» (кого? чего нет?).`,
          en: `Genitive of negation after «${negTrigger.clean}» (“absence of what?”).`,
          zh: `否定属格：在 «${negTrigger.clean}» 之后表示“没有什么”时使用属格。`,
        };
        continue;
      }
    }

    // E. Verb Government (Dative / Instrumental / Genitive / Direct Object Accusative)
    if (lastVerbInClause) {
      const vLemma = lastVerbInClause.lemma;
      const vLower = lastVerbInClause.lower.replace(/ё/g, 'е');
      const isDativeVerb =
        DATIVE_GOVERNING_VERBS.has(vLemma) ||
        /^(говор|сказ|да[лв]|отда|переда|отвеч|ответ|вел[еи]|повел|возвест|яв[ия]|помог|служ|мол[ия]|поклон|обещ|приказ|науч|показ|вер[ия]|довер|благово)/.test(
          vLower
        );
      if (isDativeVerb && (cur.gramCase === 'dat' || /(у|ю|ам|ям|ому|ему)$/.test(cur.lower))) {
        cur.gramCase = 'dat';
        cur.governedBy = {tokenIndex: lastVerbInClause.idx, word: lastVerbInClause.clean, role: 'verb'};
        lastVerbInClause.governsIndices.push(cur.idx);
        cur.whyOverride = {
          ru: `Глагол «${lastVerbInClause.stressed}» требует Дательного падежа — показывает адресата («кому? чему?»).`,
          en: `Verb «${lastVerbInClause.stressed}» governs the Dative case to mark the recipient (“to whom?”).`,
          zh: `动词 «${lastVerbInClause.stressed}» 支配与格，指明动作的接收对象（“向谁/给谁？”）。`,
        };
        continue;
      }
      if (INSTRUMENTAL_GOVERNING_VERBS.has(vLemma) && cur.gramCase === 'ins') {
        cur.governedBy = {tokenIndex: lastVerbInClause.idx, word: lastVerbInClause.clean, role: 'verb'};
        lastVerbInClause.governsIndices.push(cur.idx);
        cur.whyOverride = {
          ru: `После глагола «${lastVerbInClause.stressed}» Творительный падеж обозначает роль, состояние или инструмент («кем? чем?»).`,
          en: `After «${lastVerbInClause.stressed}», the Instrumental case marks the role, state, or means (“as/with what?”).`,
          zh: `在动词 «${lastVerbInClause.stressed}» 之后，工具格表示身份、状态或手段（“成为什么/用什么？”）。`,
        };
        continue;
      }
      if (GENITIVE_GOVERNING_VERBS.has(vLemma) && (cur.gramCase === 'gen' || endingFitsCase(cur.lower, 'gen'))) {
        cur.gramCase = 'gen';
        cur.governedBy = {tokenIndex: lastVerbInClause.idx, word: lastVerbInClause.clean, role: 'verb'};
        lastVerbInClause.governsIndices.push(cur.idx);
        cur.whyOverride = {
          ru: `Глагол «${lastVerbInClause.stressed}» в русском языке управляет Родительным падежом («кого? чего?»).`,
          en: `Verb «${lastVerbInClause.stressed}» specifically governs the Genitive case in Russian.`,
          zh: `俄语动词 «${lastVerbInClause.stressed}» 固定要求搭配属格。`,
        };
        continue;
      }
      if (cur.gramCase === 'acc') {
        cur.governedBy = {tokenIndex: lastVerbInClause.idx, word: lastVerbInClause.clean, role: 'verb'};
        lastVerbInClause.governsIndices.push(cur.idx);
        cur.whyOverride = {
          ru: `Прямой объект действия глагола «${lastVerbInClause.stressed}» (кого? что?) — поэтому Винительный падеж.`,
          en: `Direct object of the verb «${lastVerbInClause.stressed}» (“whom? what?”) — requires the Accusative case.`,
          zh: `作为动词 «${lastVerbInClause.stressed}» 的直接宾语（“谁？什么？”），此处使用宾格。`,
        };
        continue;
      }
    }

    // F. Noun + Noun Genitive Chain ("слово Бога", "свет мира", "Сын Божий", "дух истины")
    if (i > 0 && !isClauseBreakAfter(drafts[i - 1].trailingPunct)) {
      const prev = drafts[i - 1];
      if ((prev.pos === 'noun' || prev.pos === 'pron') && cur.gramCase === 'gen' && cur.pos === 'noun') {
        cur.governedBy = {tokenIndex: prev.idx, word: prev.clean, role: 'noun'};
        cur.whyOverride = {
          ru: `Родительный принадлежности к слову «${prev.stressed}» («${prev.clean} кого? чего?»).`,
          en: `Genitive of possession linked to «${prev.stressed}» (“${prev.clean} of whom/what?”).`,
          zh: `所属属格：修饰前面的 «${prev.stressed}»（表示“……的”）。`,
        };
        continue;
      }
    }
  }

  // PASS 3: Adjective / Participle Agreement with adjacent head noun
  for (let i = 0; i < drafts.length; i++) {
    const cur = drafts[i];
    if ((cur.pos === 'adj' || cur.pos === 'participle') && !cur.governedBy) {
      const next = drafts[i + 1];
      const prev = drafts[i - 1];
      if (next && next.pos === 'noun' && next.gramCase && !isClauseBreakAfter(cur.trailingPunct)) {
        if (endingFitsCase(cur.lower, next.gramCase)) {
          cur.gramCase = next.gramCase;
        }
        cur.governedBy = {tokenIndex: next.idx, word: next.clean, role: 'agreement'};
        cur.whyOverride = {
          ru: `Согласуется с существительным «${next.stressed}» в падеже (${CASE_NAME_RU[cur.gramCase ?? next.gramCase]}), роде и числе.`,
          en: `Agrees with the noun «${next.stressed}» in case (${CASE_NAME_EN[cur.gramCase ?? next.gramCase]}), gender, and number.`,
          zh: `与名词 «${next.stressed}» 在格（${CASE_NAME_ZH[cur.gramCase ?? next.gramCase]}）、性、数上保持一致。`,
        };
      } else if (prev && prev.pos === 'noun' && prev.gramCase && !isClauseBreakAfter(prev.trailingPunct)) {
        if (endingFitsCase(cur.lower, prev.gramCase)) {
          cur.gramCase = prev.gramCase;
        }
        cur.governedBy = {tokenIndex: prev.idx, word: prev.clean, role: 'agreement'};
        cur.whyOverride = {
          ru: `Определение после существительного «${prev.stressed}» — согласуется в падеже (${CASE_NAME_RU[cur.gramCase ?? prev.gramCase]}).`,
          en: `Post-nominal modifier agreeing with «${prev.stressed}» in ${CASE_NAME_EN[cur.gramCase ?? prev.gramCase]}.`,
          zh: `后置定语，与名词 «${prev.stressed}» 保持${CASE_NAME_ZH[cur.gramCase ?? prev.gramCase]}一致。`,
        };
      }
    }
  }

  // Build final TokenGrammarAnnotation[]
  return drafts.map((d) => {
    let category: GrammarCategory = 'other';
    if (d.pos === 'prep') {
      category = 'prep';
    } else if (d.pos === 'verb') {
      category = d.aspect === 'pf' ? 'verb_pf' : 'verb_ipf';
    } else if (d.gramCase && d.isDeclinable) {
      category = CASE_TO_CATEGORY[d.gramCase];
    }

    const style = GRAMMAR_STYLES[category];
    const tenseInfo = d.pos === 'verb' && d.tense ? TENSE_LABELS[d.tense] : null;
    const why = buildWhyExplanation(d, drafts);

    const shortTagRu = tenseInfo ? `${style.shortRu}·${tenseInfo.shortRu}` : style.shortRu;
    const shortTagEn = tenseInfo ? `${style.shortEn}·${tenseInfo.shortEn}` : style.shortEn;
    const shortTagZh = tenseInfo ? `${style.shortZh}·${tenseInfo.shortZh}` : style.shortZh;

    const labelRu = tenseInfo ? `${style.nameRu} · ${tenseInfo.ru}` : style.nameRu;
    const labelEn = tenseInfo ? `${style.nameEn} · ${tenseInfo.en}` : style.nameEn;
    const labelZh = tenseInfo ? `${style.nameZh} · ${tenseInfo.zh}` : style.nameZh;

    return {
      tokenIndex: d.idx,
      clean: d.clean,
      stressed: d.stressed,
      lemma: d.lemma,
      category,
      pos: d.pos,
      gramCase: d.gramCase,
      aspect: d.aspect,
      tense: d.tense,
      number: d.number,
      gender: d.gender,
      person: d.person,
      shortTagRu,
      shortTagEn,
      shortTagZh,
      labelRu,
      labelEn,
      labelZh,
      questionRu: style.questionRu || undefined,
      questionEn: style.questionEn || undefined,
      questionZh: style.questionZh || undefined,
      whyRu: why.ru,
      whyEn: why.en,
      whyZh: why.zh,
      aspectPairRu: d.pos === 'verb' ? ASPECT_PAIRS[d.lemma] : undefined,
      governedBy: d.governedBy,
      governsIndices: d.governsIndices.length > 0 ? d.governsIndices : undefined,
      confidence: d.confidence,
    };
  });
}

/** Determines whether a token should be visually highlighted under the active layer & optional sub-filter */
export function shouldHighlightGrammarToken(
  ann: TokenGrammarAnnotation | undefined,
  layer: GrammarFocusLayer,
  activeFilter: GrammarCategory | VerbTense | null
): boolean {
  if (!ann || ann.category === 'other') return false;

  if (activeFilter) {
    if (activeFilter === 'past' || activeFilter === 'pres' || activeFilter === 'fut' || activeFilter === 'imp' || activeFilter === 'inf') {
      return ann.pos === 'verb' && ann.tense === activeFilter;
    }
    return ann.category === activeFilter;
  }

  switch (layer) {
    case 'all':
      // In "All" mode, highlight every case (except quiet Nominative unless hovered/filtered? No, subtle Nom is great, or keep all 6 cases + verbs + preps crisp!)
      return true;
    case 'cases':
      return ann.category.startsWith('case_');
    case 'verbs':
      return ann.category === 'verb_pf' || ann.category === 'verb_ipf';
    case 'preps':
      return ann.category === 'prep' || ann.governedBy?.role === 'preposition';
  }
}

export function computeChapterGrammarStats(
  chapterMap: Map<number, TokenGrammarAnnotation[]>
): Record<GrammarCategory, number> {
  const counts: Record<GrammarCategory, number> = {
    case_nom: 0,
    case_gen: 0,
    case_dat: 0,
    case_acc: 0,
    case_ins: 0,
    case_loc: 0,
    case_voc: 0,
    verb_pf: 0,
    verb_ipf: 0,
    prep: 0,
    other: 0,
  };
  for (const list of chapterMap.values()) {
    for (const ann of list) {
      counts[ann.category]++;
    }
  }
  return counts;
}

export function isGrammarNlpReady(): boolean {
  return isRuNlpLoaded();
}
