import React from 'react';
import {X, RotateCcw} from 'lucide-react';
import {UILanguage} from '../../types';
import {pickL} from '../../utils/i18n';
import {
  GRAMMAR_STYLES,
  GrammarCategory,
  GrammarFocusLayer,
  TENSE_LABELS,
  VerbTense,
} from '../../utils/grammarHighlightEngine';
import {playTapSound} from '../../utils/soundEffects';

interface Props {
  lang: UILanguage;
  layer: GrammarFocusLayer;
  activeFilter: GrammarCategory | VerbTense | null;
  counts: Record<GrammarCategory, number>;
  onChangeLayer: (layer: GrammarFocusLayer) => void;
  onToggleFilter: (filter: GrammarCategory | VerbTense | null) => void;
  onClose: () => void;
}

const CASE_KEYS: GrammarCategory[] = [
  'case_nom',
  'case_gen',
  'case_dat',
  'case_acc',
  'case_ins',
  'case_loc',
  'case_voc',
];

const VERB_KEYS: GrammarCategory[] = ['verb_pf', 'verb_ipf'];
const TENSE_KEYS: VerbTense[] = ['past', 'pres', 'fut', 'imp'];

export const GrammarLegendBar: React.FC<Props> = ({
  lang,
  layer,
  activeFilter,
  counts,
  onChangeLayer,
  onToggleFilter,
  onClose,
}) => {
  const L = (en: string, ru: string, zh: string) => pickL(lang, en, ru, zh);

  const layerTabs: Array<{id: GrammarFocusLayer; label: string}> = [
    {id: 'all', label: L('All', 'Всё', '全部')},
    {id: 'cases', label: L('Cases', 'Падежи', '变格')},
    {id: 'verbs', label: L('Verbs', 'Глаголы', '动词')},
    {id: 'preps', label: L('Prepositions', 'Предлоги', '介词')},
  ];

  const visibleCategories: GrammarCategory[] =
    layer === 'cases'
      ? CASE_KEYS
      : layer === 'verbs'
        ? VERB_KEYS
        : layer === 'preps'
          ? ['prep', 'case_gen', 'case_dat', 'case_acc', 'case_ins', 'case_loc']
          : [...CASE_KEYS.filter((k) => k !== 'case_voc' || counts.case_voc > 0), ...VERB_KEYS, 'prep'];

  return (
    <div className="pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] space-y-2.5">
      {/* Row 1: Mode Title, Focus Layer Segmented Control, Close */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex items-center p-0.5 rounded-xl bg-[#F3ECD9] dark:bg-[#1E2722] border border-[#E7DEC9] dark:border-[#2B3830]"
            role="tablist"
            aria-label={L('Grammar highlight layer', 'Слой грамматики', '语法高亮层级')}
          >
            {layerTabs.map((tab) => {
              const active = layer === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playTapSound();
                    onChangeLayer(tab.id);
                    onToggleFilter(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#FFFDF8] dark:bg-[#141B17] text-[#1D4835] dark:text-[#7AD4A6] shadow-xs'
                      : 'text-[#5C665E] dark:text-[#98A69C] hover:text-[#222B24] dark:hover:text-[#F4EFE6]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeFilter && (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onToggleFilter(null);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-[#9A5E14] dark:text-[#F2C16B] bg-[#FDF4E2] dark:bg-[#2B2111] hover:opacity-85 transition cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{L('Reset filter', 'Сбросить', '重置')}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden md:inline text-[11px] text-[#6B766C] dark:text-[#98A69C]">
            {L(
              'Tap any colored word to see why that case or aspect is used',
              'Нажмите на слово — покажем, почему здесь этот падеж или вид',
              '点击任意彩色词，查看为何使用该格位或动词体'
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[#6B766C] dark:text-[#98A69C] hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] transition cursor-pointer"
            title={L('Turn off Grammar Highlight', 'Выключить грамматику', '关闭语法高亮')}
            aria-label={L('Turn off Grammar Highlight', 'Выключить грамматику', '关闭语法高亮')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Row 2: Interactive Color Legend & One-Tap Filter Controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        {visibleCategories.map((cat) => {
          const st = GRAMMAR_STYLES[cat];
          const count = counts[cat] ?? 0;
          if (cat === 'case_voc' && count === 0) return null;
          const isSelected = activeFilter === cat;
          const label = pickL(lang, st.shortEn, st.shortRu, st.shortZh);
          const fullTitle = `${pickL(lang, st.nameEn, st.nameRu, st.nameZh)} (${pickL(lang, st.questionEn, st.questionRu, st.questionZh)})`;

          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                playTapSound();
                onToggleFilter(isSelected ? null : cat);
              }}
              title={fullTitle}
              aria-pressed={isSelected}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                isSelected
                  ? `${st.badgeClass} ring-1 ring-current`
                  : activeFilter
                    ? 'border-[#E7DEC9] dark:border-[#27332C] bg-transparent text-[#6B766C] dark:text-[#8E9B92] opacity-55 hover:opacity-100'
                    : 'border-[#E7DEC9] dark:border-[#27332C] bg-[#FCF9F2] dark:bg-[#141A17] text-[#354037] dark:text-[#D7DFD9] hover:border-[#2D6A4F]/50'
              }`}
            >
              {cat === 'verb_ipf' ? (
                <span className="w-3.5 h-0 border-b-2 border-dashed border-[#0284C7] dark:border-[#38BDF8] shrink-0" />
              ) : cat === 'verb_pf' ? (
                <span className="w-3.5 h-0 border-b-2 border-solid border-[#0D9488] dark:border-[#2DD4BF] shrink-0" />
              ) : (
                <span className={`w-2 h-2 rounded-xs shrink-0 ${st.swatchClass}`} />
              )}
              <span>{label}</span>
              <span className="font-mono text-[10px] opacity-65 tabular-nums">{count}</span>
            </button>
          );
        })}

        {/* Tense sub-filters when in Verbs layer */}
        {layer === 'verbs' && (
          <>
            <span className="mx-0.5 text-[#C9BDA4] dark:text-[#3A4A40] select-none">|</span>
            {TENSE_KEYS.map((tk) => {
              const info = TENSE_LABELS[tk];
              const isSelected = activeFilter === tk;
              return (
                <button
                  key={tk}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onToggleFilter(isSelected ? null : tk);
                  }}
                  aria-pressed={isSelected}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#2D6A4F] border-[#2D6A4F] text-white'
                      : 'border-[#E7DEC9] dark:border-[#27332C] bg-[#FCF9F2] dark:bg-[#141A17] text-[#4F5B52] dark:text-[#B1BDB4] hover:border-[#2D6A4F]/50'
                  }`}
                >
                  {pickL(lang, info.shortEn, info.shortRu, info.shortZh)}
                </button>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
};
