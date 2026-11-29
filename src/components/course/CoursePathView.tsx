import React, {useMemo, useState} from 'react';
import {
  BookOpen,
  Check,
  Gift,
  HeartHandshake,
  Layers,
  Play,
  Sparkles,
} from 'lucide-react';
import {CEFRLevel, CourseNodeDef} from '../../types';
import {CEFR_META, COURSE_NODES, getNodeRounds, ROUNDS_PER_NODE} from '../../data/curriculum365';
import {getDueCards} from '../../utils/srsAlgorithm';
import {useApp} from '../../store/AppContext';
import {BiblicalThreeScene} from '../three/BiblicalThreeScene';
import {LessonPlayer} from './LessonPlayer';
import {MistakeBankView} from './MistakeBankView';
import {SrsReviewView} from './SrsReviewView';

const CEFR_FILTERS: Array<'ALL' | CEFRLevel> = ['ALL', 'A0', 'A1', 'A2', 'B1', 'B2', 'C1'];

export const CoursePathView: React.FC = () => {
  const {profile, mistakes, srsCards, claimNodeChest, settings} = useApp();
  const [selectedLevel, setSelectedLevel] = useState<'ALL' | CEFRLevel>('ALL');
  const [activeLesson, setActiveLesson] = useState<{node: CourseNodeDef; roundIndex: number} | null>(null);
  const [subView, setSubView] = useState<'path' | 'mistakes' | 'srs'>('path');

  const dueCount = useMemo(() => getDueCards(srsCards).length, [srsCards]);

  const totalRounds = COURSE_NODES.length * ROUNDS_PER_NODE;
  const completedRoundsCount = useMemo(
    () => Object.values(profile.completedRounds).reduce((sum, arr) => sum + arr.length, 0),
    [profile.completedRounds]
  );

  const visibleNodes = useMemo(
    () => (selectedLevel === 'ALL' ? COURSE_NODES : COURSE_NODES.filter((n) => n.level === selectedLevel)),
    [selectedLevel]
  );

  if (activeLesson) {
    return (
      <LessonPlayer
        node={activeLesson.node}
        roundIndex={activeLesson.roundIndex}
        onExit={() => setActiveLesson(null)}
      />
    );
  }

  if (subView === 'mistakes') {
    return <MistakeBankView onBack={() => setSubView('path')} />;
  }

  if (subView === 'srs') {
    return <SrsReviewView onBack={() => setSubView('path')} />;
  }

  return (
    <div className="space-y-6">
      {/* Header + 3D Biblical Companions Showcase */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
              Путь изучения русского через Библию
            </h1>
            <p className="text-sm text-[#596460] dark:text-[#98A6A1] mt-1">
              6 уровней (A0–C1) · 26 тем · 365 уникальных стихов · {settings.ruTranslation} / {settings.parallelTranslation}
            </p>
          </div>
          <div className="text-xs font-medium text-[#596460] dark:text-[#98A6A1] tabular-nums whitespace-nowrap">
            Пройдено раундов: <strong className="text-[#1A201E] dark:text-[#EEF1EE]">{completedRoundsCount}</strong> /{' '}
            {totalRounds}
          </div>
        </div>

        {/* Interactive Three.js 3D Biblical Characters & Objects Gallery */}
        <BiblicalThreeScene />
      </section>

      {/* Quick Study Deck Actions: Mistake Bank & SRS Review */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <button
          type="button"
          onClick={() => setSubView('mistakes')}
          className="surface-card p-4 flex items-center justify-between gap-4 text-left hover:border-[#145F57] dark:hover:border-[#34B3A0] transition cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FDF6E7] dark:bg-[#2A2213] text-[#B87A24] dark:text-[#E3AD54] flex items-center justify-center shrink-0">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm">Банк ошибок</div>
              <div className="text-xs text-[#596460] dark:text-[#98A6A1] truncate">
                Спокойная практика без потери сердец
              </div>
            </div>
          </div>
          <span className="text-sm font-bold tabular-nums text-[#B87A24] dark:text-[#E3AD54] shrink-0">
            {mistakes.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubView('srs')}
          className="surface-card p-4 flex items-center justify-between gap-4 text-left hover:border-[#145F57] dark:hover:border-[#34B3A0] transition cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#EAF5F2] dark:bg-[#14302C] text-[#145F57] dark:text-[#34B3A0] flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm">Интервальное повторение (SRS)</div>
              <div className="text-xs text-[#596460] dark:text-[#98A6A1] truncate">
                Алгоритм SM-2+ · всего карточек: {srsCards.length}
              </div>
            </div>
          </div>
          <span className="text-sm font-bold tabular-nums text-[#145F57] dark:text-[#34B3A0] shrink-0">
            {dueCount} к повтору
          </span>
        </button>
      </section>

      {/* CEFR Level Filter Bar */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {CEFR_FILTERS.map((lvl) => {
            const active = selectedLevel === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedLevel(lvl)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer border ${
                  active
                    ? 'bg-[#145F57] dark:bg-[#238D7E] text-white border-transparent'
                    : 'bg-white dark:bg-[#171F24] text-[#4C5652] dark:text-[#A9B5B0] border-[#E5E2DA] dark:border-[#26323A] hover:border-[#145F57]'
                }`}
              >
                {lvl === 'ALL' ? 'Все уровни (26)' : `${lvl} · ${CEFR_META[lvl].nameRu}`}
              </button>
            );
          })}
        </div>

        {/* 26 Thematic Course Nodes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleNodes.map((node, idx) => {
            const doneSet = new Set(profile.completedRounds[node.id] ?? []);
            const allRoundsDone = doneSet.size >= ROUNDS_PER_NODE;
            const chestClaimed = profile.claimedChests.includes(node.id);
            const rounds = getNodeRounds(node);
            const meta = CEFR_META[node.level];

            return (
              <article
                key={node.id}
                className="surface-card p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span style={{color: meta.accent}}>{node.level}</span>
                      <span aria-hidden="true" className="text-[#C9C3B4] dark:text-[#3A4A53]">·</span>
                      <span className="text-[#596460] dark:text-[#98A6A1]">{meta.nameRu}</span>
                      <span aria-hidden="true" className="text-[#C9C3B4] dark:text-[#3A4A53]">·</span>
                      <span className="text-[#596460] dark:text-[#98A6A1] tabular-nums">
                        {node.verses.length} стихов
                      </span>
                    </div>
                    <h2 className="font-serif text-lg font-bold leading-snug">
                      {idx + 1}. {node.titleRu}
                    </h2>
                    <p className="text-xs text-[#596460] dark:text-[#98A6A1]">{node.titleEn}</p>
                  </div>

                  <div className="w-9 h-9 rounded-xl bg-[#F8F7F4] dark:bg-[#131A1E] border border-[#E5E2DA] dark:border-[#26323A] flex items-center justify-center text-[#145F57] dark:text-[#34B3A0] shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                </div>

                {/* 3 Non-Overlapping Sequential Rounds */}
                <div className="grid grid-cols-3 gap-2">
                  {rounds.map((rVerses, rIdx) => {
                    const isDone = doneSet.has(rIdx);
                    return (
                      <button
                        key={rIdx}
                        type="button"
                        onClick={() => setActiveLesson({node, roundIndex: rIdx})}
                        className={`flex flex-col items-start gap-1 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          isDone
                            ? 'bg-[#EAF5F2] dark:bg-[#122925] border-[#145F57]/40 text-[#0E453F] dark:text-[#9BE2D6]'
                            : 'bg-[#F8F7F4] dark:bg-[#131A1E] border-[#E5E2DA] dark:border-[#26323A] hover:border-[#145F57] dark:hover:border-[#34B3A0]'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between text-xs font-semibold">
                          <span className="whitespace-nowrap">Раунд {rIdx + 1}</span>
                          {isDone ? (
                            <Check className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Play className="w-3 h-3 shrink-0 text-[#145F57] dark:text-[#34B3A0]" />
                          )}
                        </div>
                        <span className="text-[11px] text-[#596460] dark:text-[#98A6A1] tabular-nums">
                          {rVerses.length} стих.
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Reward Chest Footer */}
                <div className="pt-3 border-t border-[#EFECE5] dark:border-[#243038] flex items-center justify-between gap-2">
                  <span className="text-xs text-[#596460] dark:text-[#98A6A1] tabular-nums">
                    Прогресс: {doneSet.size} / {ROUNDS_PER_NODE}
                  </span>

                  {chestClaimed ? (
                    <span className="text-xs font-medium text-[#145F57] dark:text-[#34B3A0] flex items-center gap-1 whitespace-nowrap">
                      <Sparkles className="w-3.5 h-3.5" />
                      Награда получена
                    </span>
                  ) : allRoundsDone ? (
                    <button
                      type="button"
                      onClick={() => claimNodeChest(node.id, node.rewardType, node.rewardId)}
                      className="btn-gold text-xs py-1.5 px-3"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>Открыть сундук (+45 XP)</span>
                    </button>
                  ) : (
                    <span className="text-xs text-[#7D8783] dark:text-[#788782] flex items-center gap-1 whitespace-nowrap">
                      <Gift className="w-3.5 h-3.5" />
                      Сундук после 3 раундов
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
