import React, {useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {AlertTriangle, ArrowRight, ArrowUpRight, BookOpen, Search, Volume2, X} from 'lucide-react';
import {formatVerseRef, parseVerseRefToCoord} from '../../data/books';
import {getExpandedSlavonicEntries} from '../../utils/russianPhonetics';
import {speakRussian} from '../../services/speechService';
import {useApp} from '../../store/AppContext';
import {pickL} from '../../utils/i18n';
import {playTapSound} from '../../utils/soundEffects';

interface Props {
  onClose: () => void;
}

export const SlavonicBridgeModal: React.FC<Props> = ({onClose}) => {
  const {settings, jumpToBibleChapter} = useApp();
  const lang = settings.uiLang;
  const isRu = lang === 'ru';
  const [filter, setFilter] = useState<'all' | 'traps' | 'poetic'>('all');
  const [query, setQuery] = useState('');

  const allEntries = useMemo(() => getExpandedSlavonicEntries(), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEntries.filter((item) => {
      if (filter === 'traps' && !item.isFalseFriend) return false;
      if (filter === 'poetic' && item.isFalseFriend) return false;
      if (!q) return true;
      return (
        item.archaic.includes(q) ||
        item.modern.toLowerCase().includes(q) ||
        item.enMeaning.toLowerCase().includes(q)
      );
    });
  }, [allEntries, filter, query]);

  const modalNode = (
    <div
      className="fixed inset-0 z-50 w-screen h-[100dvh] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Church Slavonic Bridge"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88dvh] bg-[#FFFDF8] dark:bg-[#19221D] rounded-3xl border border-[#E7DEC9] dark:border-[#2C3A32] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#EFE7D4] dark:border-[#25312A] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C7791C] dark:text-[#E7AD56]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>SYNOD ↔ NRT / BTI</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold mt-0.5">
              {pickL(
                lang,
                'Church Slavonic & False Friends Bridge',
                'Карта церковнославянизмов и ложных друзей',
                '教会斯拉夫语词桥与假朋友词对照'
              )}
            </h2>
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C] mt-0.5">
              {pickL(
                lang,
                'Elevated Synodal terms paired with their living modern Russian equivalents in NRT & BTI.',
                'Устаревшие и высокие слова Синодального перевода в паре с живым современным русским.',
                '将俄语和合本 (SYNOD) 中的古典古雅词汇与现代俄语译本 (NRT / BTI) 常用词对照学习。'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filter */}
        <div className="px-5 sm:px-6 py-3 border-b border-[#EFE7D4] dark:border-[#25312A] flex flex-wrap items-center gap-2 bg-[#FCF9F2] dark:bg-[#141A17]">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7A857C]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={pickL(
                lang,
                'Search: очи, живот, зело, eyes...',
                'Поиск: очи, живот, зело, глаголать...',
                '搜索：очи, живот, зело, глаголать...'
              )}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#1A231E] text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {([
              {id: 'all', en: `All (${allEntries.length})`, ru: `Все (${allEntries.length})`, zh: `全部 (${allEntries.length})`},
              {id: 'traps', en: 'False Friends', ru: 'Ложные друзья', zh: '易混词义陷阱'},
              {id: 'poetic', en: 'High Style', ru: 'Высокий стиль', zh: '古典书面语'},
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setFilter(tab.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#2D6A4F] text-white'
                    : 'bg-[#FFFDF8] dark:bg-[#1C2620] text-[#556157] dark:text-[#A4B2A8] border border-[#E7DEC9] dark:border-[#2C3A32]'
                }`}
              >
                {pickL(lang, tab.en, tab.ru, tab.zh)}
              </button>
            ))}
          </div>
        </div>

        {/* Cards Grid */}
        <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((item) => (
            <article
              key={item.archaic}
              className={`rounded-2xl p-4 border space-y-2.5 ${
                item.isFalseFriend
                  ? 'bg-[#FFF8EC] dark:bg-[#261E12] border-[#E7AD56]/60'
                  : 'bg-[#FCF9F2] dark:bg-[#141A17] border-[#E7DEC9] dark:border-[#2C3A32]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-serif text-lg font-bold text-[#9A5E14] dark:text-[#F2C16B]">
                    {item.archaicStressed}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#8A948C]" />
                  <span className="font-serif text-lg font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                    {item.modernStressed}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    speakRussian(`${item.archaic}. ${item.modern.split('/')[0]}`, {
                      rate: 0.85,
                      voiceName: settings.ttsVoiceName,
                    });
                  }}
                  aria-label="Listen"
                  className="p-1.5 rounded-lg hover:bg-[#EFE7D4] dark:hover:bg-[#232E27] text-[#2D6A4F] dark:text-[#66BA93] cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs font-semibold text-[#3F4A41] dark:text-[#D1DACF] flex items-center gap-1.5 flex-wrap">
                <span>{lang === 'zh' ? item.zhMeaning || item.enMeaning : item.enMeaning}</span>
                <span>·</span>
                {(() => {
                  const coord = parseVerseRefToCoord(item.verseRef);
                  if (!coord) return <span className="text-[#7A857C] font-normal">{item.verseRef}</span>;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        onClose();
                        jumpToBibleChapter(coord.book, coord.chapter, coord.verse);
                      }}
                      className="inline-flex items-center gap-0.5 text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer"
                    >
                      <span>
                        {formatVerseRef(coord.book, coord.chapter, coord.verse, lang === 'zh' ? 'zh' : isRu ? 'ru' : 'en')}
                      </span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  );
                })()}
              </div>

              {item.isFalseFriend && (item.trapNoteEn || item.trapNoteRu || item.trapNoteZh) && (
                <div className="flex items-start gap-1.5 text-[11px] text-[#9A5E14] dark:text-[#F2C16B] bg-[#FCE8B2]/45 dark:bg-[#3A2C14] rounded-xl px-2.5 py-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    {pickL(
                      lang,
                      item.trapNoteEn || '',
                      item.trapNoteRu || item.trapNoteEn || '',
                      item.trapNoteZh || item.trapNoteEn || ''
                    )}
                  </span>
                </div>
              )}

              <div className="space-y-1 pt-1 border-t border-[#EFE7D4] dark:border-[#243028] text-xs">
                <div className="text-[#6B766C] dark:text-[#9AA79D]">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#9A5E14] mr-1.5">SYNOD</span>
                  {item.synodSnippet}
                </div>
                <div className="text-[#222B24] dark:text-[#F4EFE6]">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#2D6A4F] dark:text-[#66BA93] mr-1.5">NRT</span>
                  {item.modernSnippet}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
