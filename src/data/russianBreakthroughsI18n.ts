import {CEFRLevel, UILanguage} from '../types';
import {getBreakthroughForNode} from './russianBreakthroughs';

export interface LocalizedBreakthroughText {
  badge: string;
  title: string;
  trap: string;
  rule: string;
  quickPrompt: string;
  quickOptions: string[];
  quickExplain: string;
}

const ZH_OVERRIDES: Record<string, LocalizedBreakthroughText> = {
  'a0-0': {
    badge: 'A0 · 突破 #1：西里尔“假朋友”字母',
    title: '攻克 6 个形似拉丁字母却读音不同的字母 (В, Н, Р, С, У, Х)',
    trap: '初学者常把 «Слово» 看成 “Chobo” 或把 «мир» 读成 “mup”，因为 В, Н, Р, С, У, Х 长得像拉丁字母，但读音完全不同！',
    rule: '一次记住这 6 个音值：В = V，Н = N，Р = R（颤音），С = S，У = U(oo)，Х = KH（清擦音）。',
    quickPrompt: '俄语单词 «СВЕТ»（光）怎么读？',
    quickOptions: ['svyet (С=S, В=V)', 'kbyet (C=K, B=B)', 'chvet (С=CH, В=V)'],
    quickExplain: '完全正确！С 永远读 S，В 永远读 V，所以 «СВЕТ» 读作 “svyet”。',
  },
  'a0-1': {
    badge: 'A0 · 突破 #2：元音弱化 (А́канье)',
    title: '为什么非重读的 «О» 读作 «А»，且现在时省略 “is”',
    trap: '把每个写出来的 «о» 都硬读成 “oh” (SLO-VO) 是初学者最常见的口音问题。',
    rule: '只有重读的 «о́» 才读清晰的 “oh”，非重读的 «о» 放松读成柔和的 “a”（Сло́во → SLO-va）。另外俄语现在时常省略系动词“是”。',
    quickPrompt: '在 «Сло́во»（道/话语）中，哪一个 «о» 保留清晰的 “oh” 音？',
    quickOptions: ['只有第一个重读的 «о́» (SLO-va)', '两个都读 “oh”', '只有最后一个 «о»'],
    quickExplain: '答对了！重读的 «о́» 读清晰 “oh”，词尾非重读的 «о» 弱化为 “a”。',
  },
  'a0-2': {
    badge: 'A0 · 突破 #3：软音符号 (Ь)',
    title: '听出软辅音（腭化音）与词尾 «Ь» 的作用',
    trap: '英语和汉语学习者常忽略 «путь»（道路）或 «жизнь»（生命）末尾不单独发音的软音符号 «ь»，但它直接影响词义。',
    rule: '«Ь» 本身不发音，而是提示舌中部轻轻抬向硬腭（带一丝轻柔的 y 感），让前面的辅音变“软”。',
    quickPrompt: '词尾 «путь» 中的字母 «ь» 起什么作用？',
    quickOptions: ['使前面的 «т» 软化（腭化）', '在词尾增加一个 “ee” 音节', '让 «т» 完全不发音'],
    quickExplain: '精准！«Ь» 软化前面的辅音，但不增加新的音节。',
  },
  'a0-3': {
    badge: 'A0 · 突破 #4：隐藏的 «Г → В» 变音',
    title: '把 «Его́» 读作 “ye-VO” 并感受八福的韵律',
    trap: '几乎所有初学者都会把 «его́»（他的/他）按字母读成 “ye-go”，但母语者永远读作 “ye-VO”！',
    rule: '在 «его́, него́, всего́, Бо́жьего» 等第二格词尾中，书写的 «г» 永远读作 “V”！',
    quickPrompt: '俄语母语者如何读 «его́»（他 / 他的）？',
    quickOptions: ['ye-VO', 'ye-GO', 'e-KHO'],
    quickExplain: '非常棒！在 «его́»、«него́» 与 «-ого/-его» 词尾中，«г» 读作 “v”。',
  },
  'a0-4': {
    badge: 'A0 · 突破 #5：温暖的祈使句 (-йте / -йтесь)',
    title: '快速拆解 «ра́дуйтесь»（要喜乐）等祈使句长词',
    trap: '像 «ра́дуйтесь» 这样较长的词起初看起来很复杂，其实它只是词尾叠加了两块积木。',
    rule: '«-йте / -ите» 表示向大家发出热情邀请或命令（“你们……”），末尾 «-сь» 表示发自内心的反身动作。',
    quickPrompt: '«ра́дуйтесь» 中的 «-те» 表明什么？',
    quickOptions: ['对多个人或礼貌复数发出邀请/祈使', '表示已经结束的过去时', '表示疑问句'],
    quickExplain: '没错！«-те» 将祈使词变成复数或尊称形式。',
  },
  'a1-1': {
    badge: 'A1 · 突破 #6：名词的阴、阳、中性',
    title: '一秒看词尾分辨阳、阴、中性（俄语没有冠词）',
    trap: '别再死记硬背名词词性——俄语几乎把词性直接写在最后一个字母上！',
    rule: '辅音结尾通常为阳性（день, свет）；«-а / -я» 为阴性（земля́, вода́）；«-о / -е» 为中性（не́бо, сло́во）。',
    quickPrompt: '根据词尾判断，«сло́во»（话语）是什么词性？',
    quickOptions: ['中性（以 -о 结尾）', '阳性', '阴性'],
    quickExplain: '答对了！以 «-о» 或 «-е» 结尾的名词（сло́во, не́бо, се́рдце）都是中性。',
  },
  'a1-2': {
    badge: 'A1 · 突破 #7：第四格直接宾语',
    title: '为什么 «и́стина» 变成 «и́стину»，«Бог» 变成 «Бо́га»',
    trap: '俄语用词尾变化而不是固定语序来标明“谁发出动作、谁接受动作”。',
    rule: '作直接宾语（第四格）时：阴性 «-а → -у»（знать и́стину 认识真理）；阳性有生命名词加 «-а»（люби́ть Бо́га 爱神）。',
    quickPrompt: '阴性名词 «ве́ра»（信心）作直接宾语时怎么变化？',
    quickOptions: ['ве́ру (-а → -у)', 'ве́ра（不变）', 'ве́рой'],
    quickExplain: '正确！阴性 «-а» 作第四格直接宾语时变成 «-у»。',
  },
  'a1-3': {
    badge: 'A1 · 突破 #8：静态位置 vs 动态方向 (В / НА)',
    title: '«В до́ме»（在屋里）vs «В дом»（进屋里去）',
    trap: '中文和英语区分“在里面”和“到里面去”靠动词或介词，俄语靠同一介词后面的名词格尾！',
    rule: '静止在某处用第六格（前置格 -е：в до́ме, в пути́）；朝里面移动用第四格（войти́ в дом）。',
    quickPrompt: '哪个短语表示静态时间点“在起初”（前置格）？',
    quickOptions: ['в нача́ле（-е 词尾）', 'в нача́ло', 'с нача́лом'],
    quickExplain: '正确！«в нача́ле» 用前置格词尾 «-е» 表达时间与处所的定位。',
  },
  'a1-4': {
    badge: 'A1 · 突破 #9：俄语双重否定',
    title: '为什么俄语必须用双重否定 («Ничто́ не...»)',
    trap: '俄语中用了 «никто́»（没有人）、«ничто́»（没有什么）时，动词前面仍必须保留 «не»！',
    rule: '记住固定搭配：никто́ / ничто́ / никогда́ + не + 动词，如 «Ничто́ не отлучи́т нас»（没有什么能使我们隔绝）。',
    quickPrompt: '下列哪句俄语正确地表达“没有人知道”？',
    quickOptions: ['Никто́ не зна́ет.', 'Никто́ зна́ет.', 'Кто не зна́ет.'],
    quickExplain: '答对了！俄语否定代词后面一定要配合动词前的 «не»。',
  },
};

function inferGenericLocalized(
  nodeId: string,
  level: CEFRLevel,
  lang: UILanguage
): LocalizedBreakthroughText {
  const base = getBreakthroughForNode(nodeId, level);
  if (lang === 'en') {
    return {
      badge: base.badgeEn,
      title: base.titleEn,
      trap: base.trapEn,
      rule: base.ruleEn,
      quickPrompt: base.quickCheck.promptEn,
      quickOptions: base.quickCheck.options,
      quickExplain: base.quickCheck.explainEn,
    };
  }
  if (lang === 'zh') {
    if (ZH_OVERRIDES[nodeId]) return ZH_OVERRIDES[nodeId];
    return {
      badge: `${level} · 核心语法突破`,
      title:
        level === 'A2'
          ? '过去时性数变化与福音叙事语感'
          : level === 'B1'
          ? '俄语动词体 (НСВ/СВ) 与词根家族'
          : level === 'B2'
          ? '主动形动词与抽象美德词汇'
          : '高阶诗意语序、词缀与语调',
      trap: '学习圣经俄语时，关键在于抓住词尾变化（格位、时态、动词体）而非机械套用中文/英文词序。',
      rule:
        base.examples.length > 0
          ? `重点例句：«${base.examples[0].ru}»（${base.examples[0].phonetic}）— ${base.examples[0].en}。多听并跟读重音位置。`
          : base.ruleEn,
      quickPrompt: `朗读并辨析例句 «${base.examples[0]?.ru ?? 'Сло́во бы́ло с Бо́гом'}»：核心语法焦点是什么？`,
      quickOptions: [
        '留意词重音、介词支配格位或动词体变化',
        '所有词尾都保持原形不变',
        '非重读的 «о» 必须拉长硬读',
      ],
      quickExplain: '太棒了！敏锐捕捉重音和词尾变化正是掌握俄语的钥匙。',
    };
  }
  // lang === 'ru'
  return {
    badge: `${level} · Фокус урока`,
    title:
      nodeId === 'a0-0'
        ? '6 «ложных друзей» кириллицы: В, Н, Р, С, У, Х'
        : nodeId === 'a0-1'
        ? 'Редукция безударной «О» (а́канье) и нулевая связка'
        : level === 'A2'
        ? 'Прошедшее время по родам и диалоги Евангелия'
        : level === 'B1'
        ? 'Виды глагола (НСВ / СВ) и словообразование'
        : level === 'B2'
        ? 'Причастия, сложные союзы и стиль Посланий'
        : 'Поэтика, приставки воз-/пре- и интонация чтения',
    trap: 'Обращайте внимание на место ударения и падежные окончания — именно они несут точный смысл и живое звучание стиха.',
    rule:
      base.examples.length > 0
        ? `Ключевой пример: «${base.examples[0].ru}» (${base.examples[0].phonetic}). Слушайте интонацию и повторяйте вслух.`
        : base.ruleEn,
    quickPrompt: `На что важнее всего обратить внимание в примере «${base.examples[0]?.ru ?? 'Сло́во бы́ло с Бо́гом'}»?`,
    quickOptions: [
      'Ударение, падежное окончание и естественное произношение',
      'Отказ от любых окончаний',
      'Произношение всех безударных «о» как твёрдых «о»',
    ],
    quickExplain: 'Верно! Точное ударение и падежные связи делают вашу русскую речь естественной.',
  };
}

export function getLocalizedBreakthrough(
  nodeId: string,
  level: CEFRLevel,
  lang: UILanguage
): LocalizedBreakthroughText {
  return inferGenericLocalized(nodeId, level, lang);
}
