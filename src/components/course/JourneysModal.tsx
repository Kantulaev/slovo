import React, {useEffect, useState} from 'react';
import {Award, BookOpen, CheckCircle2, Mic, Share2, Volume2, X} from 'lucide-react';
import {DEVOTIONAL_JOURNEYS, DevotionalJourney} from '../../data/studyData';
import {useApp} from '../../store/AppContext';
import {fetchBatchVerses} from '../../services/bollsApi';
import {BibleVerseItem} from '../../types';
import {formatVerseRef} from '../../data/books';
import {applyStressToSentence, transliterateRussian} from '../../utils/russianLinguistics';
import {speakRussian} from '../../services/speechService';
import {ShadowingStudioModal} from '../common/ShadowingStudioModal';
import {VerseCardModal} from '../common/VerseCardModal';
import {pickL} from '../../utils/i18n';

interface JourneysModalProps {
  onClose: () => void;
}

export const JourneysModal: React.FC<JourneysModalProps> = ({onClose}) => {
  const {profile, settings, completeJourneyDay} = useApp();
  const lang = settings.uiLang;
  const [activeJourney, setActiveJourney] = useState<DevotionalJourney>(DEVOTIONAL_JOURNEYS[0]);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [verses, setVerses] = useState<BibleVerseItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [shadowVerse, setShadowVerse] = useState<BibleVerseItem | null>(null);
  const [cardVerse, setCardVerse] = useState<BibleVerseItem | null>(null);

  const dayObj = activeJourney.days.find((d) => d.day === selectedDay) ?? activeJourney.days[0];
  const doneDays = profile.journeyProgress?.[activeJourney.id] ?? [];
  const isDayDone = doneDays.includes(dayObj.day);
  const isJourneyComplete = doneDays.length >= 7;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchBatchVerses(
      dayObj.verses,
      settings.ruTranslation,
      settings.parallelTranslation
    )
      .then((res) => {
        if (!cancelled) setVerses(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeJourney.id, selectedDay, settings.ruTranslation, settings.parallelTranslation]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-4xl rounded-3xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] p-6 shadow-2xl max-h-[92dvh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-5 h-5 text-[var(--slovo-primary)]" />
              <div>
                <h3 className="font-serif text-2xl font-bold text-[var(--slovo-ink)]">
                  {pickL(lang, '7-Day Reading Journeys', '7-дневные чтения', '7日圣经阅读计划')}
                </h3>
                <p className="text-xs text-[var(--slovo-muted)]">
                  {pickL(
                    lang,
                    `Short, peaceful bilingual readings in Russian (${settings.ruTranslation}) & ${settings.parallelTranslation}`,
                    `Спокойное двуязычное чтение: русский (${settings.ruTranslation}) и ${settings.parallelTranslation}`,
                    `安静的俄语（${settings.ruTranslation}）与对照（${settings.parallelTranslation}）双语灵修阅读`
                  )}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-[var(--slovo-surface)] text-[var(--slovo-muted)]"
              aria-label={pickL(lang, 'Close Reading Journeys', 'Закрыть чтения', '关闭阅读计划')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 4 journey plan cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mb-5">
            {DEVOTIONAL_JOURNEYS.map((j) => {
              const count = profile.journeyProgress?.[j.id]?.length ?? 0;
              const selected = j.id === activeJourney.id;
              return (
                <button
                  key={j.id}
                  onClick={() => {
                    setActiveJourney(j);
                    const nextIncomplete = j.days.find((d) => !(profile.journeyProgress?.[j.id] ?? []).includes(d.day));
                    setSelectedDay(nextIncomplete?.day ?? 1);
                  }}
                  className={`p-3.5 rounded-2xl border text-left transition ${
                    selected
                      ? 'border-[var(--slovo-primary)] bg-[var(--slovo-primary)]/10'
                      : 'border-[var(--slovo-border)] bg-[var(--slovo-surface)] hover:border-[var(--slovo-primary)]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{backgroundColor: j.accent}}
                    />
                    <span className="text-[11px] font-semibold text-[var(--slovo-muted)]">
                      {pickL(lang, `${count}/7 days`, `${count}/7 дн.`, `${count}/7 天`)}
                    </span>
                  </div>
                  <div className="font-serif text-sm font-bold text-[var(--slovo-ink)] leading-snug">
                    {pickL(lang, j.titleEn, j.titleRu || j.titleEn, j.titleZh || j.titleEn)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Day strip */}
          <div className="flex flex-wrap items-center gap-1.5 mb-4">
            {activeJourney.days.map((d) => {
              const done = doneDays.includes(d.day);
              const isCur = d.day === selectedDay;
              return (
                <button
                  key={d.day}
                  onClick={() => setSelectedDay(d.day)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-semibold shrink-0 flex items-center gap-1.5 transition ${
                    isCur
                      ? 'border-[var(--slovo-primary)] bg-[var(--slovo-primary)] text-white'
                      : done
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-[var(--slovo-border)] bg-[var(--slovo-surface)] text-[var(--slovo-ink)]'
                  }`}
                >
                  {done && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {pickL(lang, `Day ${d.day}`, `День ${d.day}`, `第 ${d.day} 天`)}
                </button>
              );
            })}
          </div>

          {/* Active day reading panel */}
          <div className="rounded-2xl border border-[var(--slovo-border)] bg-[var(--slovo-surface)]/70 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--slovo-accent)]">
                  {pickL(lang, `Day ${dayObj.day}`, `День ${dayObj.day}`, `第 ${dayObj.day} 天`)} ·{' '}
                  {pickL(lang, 'Focus Word:', 'Слово дня:', '核心词：')} {dayObj.focusWordRu}
                </div>
                <h4 className="font-serif text-xl font-bold text-[var(--slovo-ink)]">
                  {pickL(lang, dayObj.titleEn, dayObj.titleRu || dayObj.titleEn, dayObj.titleZh || dayObj.titleEn)}
                </h4>
              </div>
              {isJourneyComplete && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--slovo-accent)]">
                  <Award className="w-4 h-4" />
                  {pickL(lang, 'Badge Earned:', 'Значок получен:', '已获徽章：')}{' '}
                  {pickL(
                    lang,
                    activeJourney.badgeTitleEn,
                    activeJourney.badgeTitleRu || activeJourney.badgeTitleEn,
                    activeJourney.badgeTitleZh || activeJourney.badgeTitleEn
                  )}
                </div>
              )}
            </div>

            {loading ? (
              <div className="py-8 text-center text-sm text-[var(--slovo-muted)]">
                {pickL(lang, 'Opening Scripture scroll...', 'Открываем свиток Писания...', '正在打开经文卷轴...')}
              </div>
            ) : (
              <div className="space-y-3 mb-5">
                {verses.map((v) => {
                  const refLabel = formatVerseRef(v.book, v.chapter, v.verse, lang);
                  return (
                    <div
                      key={`${v.book}:${v.chapter}:${v.verse}`}
                      className="rounded-2xl border border-[var(--slovo-border)] bg-[var(--slovo-card)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-semibold text-[var(--slovo-primary)]">
                          {refLabel}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() =>
                              speakRussian(v.ruText, {
                                rate: settings.ttsRate,
                              })
                            }
                            className="p-1.5 rounded-lg border border-[var(--slovo-border)] text-[var(--slovo-primary)] hover:bg-[var(--slovo-surface)]"
                            title={pickL(lang, 'Listen', 'Слушать', '朗读')}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setShadowVerse(v)}
                            className="p-1.5 rounded-lg border border-[var(--slovo-border)] text-[var(--slovo-ink)] hover:bg-[var(--slovo-surface)]"
                            title={pickL(lang, 'Shadowing Studio', 'Студия тени', '跟读练习室')}
                          >
                            <Mic className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setCardVerse(v)}
                            className="p-1.5 rounded-lg border border-[var(--slovo-border)] text-[var(--slovo-accent)] hover:bg-[var(--slovo-surface)]"
                            title={pickL(lang, 'Verse Card', 'Открытка', '经文卡')}
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="font-serif text-lg font-semibold text-[var(--slovo-ink)] leading-relaxed">
                        {settings.showStressMarks ? applyStressToSentence(v.ruText) : v.ruText}
                      </p>
                      {settings.showPhonetics && (
                        <p className="text-xs text-[var(--slovo-primary)] mt-1">
                          {transliterateRussian(v.ruText)}
                        </p>
                      )}
                      <p className="text-sm text-[var(--slovo-muted)] italic mt-1.5">
                        {v.parallelText}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--slovo-border)]">
              <div className="text-xs text-[var(--slovo-muted)]">
                {pickL(
                  lang,
                  activeJourney.subtitleEn,
                  activeJourney.subtitleRu || activeJourney.subtitleEn,
                  activeJourney.subtitleZh || activeJourney.subtitleEn
                )}
              </div>
              {isDayDone ? (
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--slovo-primary)]">
                  <CheckCircle2 className="w-4 h-4" />
                  {pickL(
                    lang,
                    `Day ${dayObj.day} Completed`,
                    `День ${dayObj.day} завершён`,
                    `第 ${dayObj.day} 天已完成`
                  )}
                </div>
              ) : (
                <button
                  onClick={() => completeJourneyDay(activeJourney.id, dayObj.day, 20)}
                  className="px-5 py-2.5 rounded-xl bg-[var(--slovo-primary)] text-white text-sm font-semibold hover:opacity-95 transition"
                >
                  {pickL(
                    lang,
                    `Complete Day ${dayObj.day} (+20 XP)`,
                    `Завершить день ${dayObj.day} (+20 XP)`,
                    `完成第 ${dayObj.day} 天 (+20 XP)`
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {shadowVerse && (
        <ShadowingStudioModal
          ruText={shadowVerse.ruText}
          enText={shadowVerse.parallelText}
          refLabel={formatVerseRef(shadowVerse.book, shadowVerse.chapter, shadowVerse.verse, lang)}
          onClose={() => setShadowVerse(null)}
        />
      )}

      {cardVerse && (
        <VerseCardModal
          ruText={cardVerse.ruText}
          enText={cardVerse.parallelText}
          refLabel={formatVerseRef(cardVerse.book, cardVerse.chapter, cardVerse.verse, lang)}
          verseCoord={{book: cardVerse.book, chapter: cardVerse.chapter, verse: cardVerse.verse}}
          onClose={() => setCardVerse(null)}
        />
      )}
    </>
  );
};
