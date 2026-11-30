import React, {useEffect, useMemo, useState} from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Globe,
  HardDrive,
  Loader2,
  Package,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {db, OfflineDictMeta, OfflineTranslationMeta} from '../../db/dexieDb';
import {
  downloadDictionaryOffline,
  downloadTranslationOffline,
  FALLBACK_TRANSLATIONS,
  removeOfflineTranslation,
} from '../../services/bollsApi';
import {BollsTranslationMeta} from '../../types';
import {useApp} from '../../store/AppContext';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';
import {groupTranslationsByLanguage} from '../../data/languageCatalog';

interface Props {
  translations: BollsTranslationMeta[];
  onClose: () => void;
}

export const OfflineManagerModal: React.FC<Props> = ({translations, onClose}) => {
  const {notify, settings, t} = useApp();
  const [cachedTr, setCachedTr] = useState<OfflineTranslationMeta[]>([]);
  const [cachedDicts, setCachedDicts] = useState<OfflineDictMeta[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [progress, setProgress] = useState<{pct: number; label: string}>({pct: 0, label: ''});
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLangCode, setSelectedLangCode] = useState<string>('all');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const refreshLocal = async () => {
    const [trs, dicts] = await Promise.all([db.offlineTranslations.toArray(), db.offlineDicts.toArray()]);
    setCachedTr(trs);
    setCachedDicts(dicts);
  };

  useEffect(() => {
    refreshLocal();
  }, []);

  const allTr = translations.length > 0 ? translations : FALLBACK_TRANSLATIONS;
  const cachedMap = useMemo(() => new Map(cachedTr.map((c) => [c.shortName, c])), [cachedTr]);
  const downloadedSet = useMemo(() => new Set(cachedTr.map((c) => c.shortName)), [cachedTr]);
  const dictMap = useMemo(() => new Map(cachedDicts.map((d) => [d.dict, d])), [cachedDicts]);

  // All language groups unfiltered (for building the quick flag filter bar)
  const allLangGroups = useMemo(
    () => groupTranslationsByLanguage(allTr, '', downloadedSet, 'all'),
    [allTr, downloadedSet]
  );

  // Filtered & searched language groups
  const visibleGroups = useMemo(
    () => groupTranslationsByLanguage(allTr, searchQuery, downloadedSet, selectedLangCode),
    [allTr, searchQuery, downloadedSet, selectedLangCode]
  );

  const isGroupExpanded = (groupKey: string, idx: number) => {
    if (searchQuery.trim().length > 0 || selectedLangCode !== 'all') return true;
    if (expandedGroups[groupKey] !== undefined) return expandedGroups[groupKey];
    // Open user's UI language + Russian + English by default
    return groupKey === settings.uiLang || groupKey === 'ru' || groupKey === 'en' || idx < 2;
  };

  const toggleGroup = (groupKey: string, currentlyOpen: boolean) => {
    playTapSound();
    setExpandedGroups((prev) => ({...prev, [groupKey]: !currentlyOpen}));
  };

  const handleDownloadTr = async (tr: BollsTranslationMeta) => {
    playTapSound();
    setBusyKey(tr.short_name);
    setProgress({pct: 2, label: `Preparing ${tr.short_name}...`});
    try {
      const count = await downloadTranslationOffline(tr.short_name, tr.full_name, (pct, label) =>
        setProgress({pct, label})
      );
      await refreshLocal();
      playCorrectSound();
      notify(`${tr.short_name} saved offline (${count} verses)`, 'success');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Download failed', 'info');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveTr = async (shortName: string) => {
    playTapSound();
    await removeOfflineTranslation(shortName);
    await refreshLocal();
    notify(`Removed ${shortName} offline pack`, 'info');
  };

  const handleDownloadDict = async (dict: 'RUSD' | 'BDBT') => {
    playTapSound();
    setBusyKey(`dict:${dict}`);
    setProgress({pct: 5, label: `Downloading ${dict} lexicon...`});
    try {
      const count = await downloadDictionaryOffline(dict, (pct, label) => setProgress({pct, label}));
      await refreshLocal();
      playCorrectSound();
      notify(`${dict} dictionary saved offline (${count} entries)`, 'success');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Dictionary download failed', 'info');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDownloadBundle = async (bundleId: 'essential' | 'deep-ru') => {
    playTapSound();
    setBusyKey(`bundle:${bundleId}`);
    try {
      if (bundleId === 'essential') {
        const bti = allTr.find((x) => x.short_name === 'BTI') ?? {short_name: 'BTI', full_name: 'Russian BTI'};
        const bsb = allTr.find((x) => x.short_name === 'BSB') ?? {short_name: 'BSB', full_name: 'Berean Standard Bible'};
        if (!cachedMap.has('BTI')) {
          await downloadTranslationOffline(bti.short_name, bti.full_name, (pct, label) =>
            setProgress({pct: Math.round(pct * 0.5), label: `Pack 1/2 · ${label}`})
          );
        }
        if (!cachedMap.has('BSB')) {
          await downloadTranslationOffline(bsb.short_name, bsb.full_name, (pct, label) =>
            setProgress({pct: 50 + Math.round(pct * 0.5), label: `Pack 2/2 · ${label}`})
          );
        }
        await refreshLocal();
        playCorrectSound();
        notify('Essential Study Pack (BTI + BSB) is ready offline!', 'success');
      } else {
        const bti = allTr.find((x) => x.short_name === 'BTI') ?? {short_name: 'BTI', full_name: 'Russian BTI'};
        const synod = allTr.find((x) => x.short_name === 'SYNOD') ?? {short_name: 'SYNOD', full_name: 'Russian Synodal'};
        if (!cachedMap.has('BTI')) {
          await downloadTranslationOffline(bti.short_name, bti.full_name, (pct, label) =>
            setProgress({pct: Math.round(pct * 0.35), label: `Pack 1/3 · ${label}`})
          );
        }
        if (!cachedMap.has('SYNOD')) {
          await downloadTranslationOffline(synod.short_name, synod.full_name, (pct, label) =>
            setProgress({pct: 35 + Math.round(pct * 0.35), label: `Pack 2/3 · ${label}`})
          );
        }
        if (!dictMap.has('RUSD')) {
          await downloadDictionaryOffline('RUSD', (pct, label) =>
            setProgress({pct: 70 + Math.round(pct * 0.3), label: `Pack 3/3 · ${label}`})
          );
        }
        await refreshLocal();
        playCorrectSound();
        notify('Deep Russian Pack (BTI + SYNOD + RUSD) saved offline!', 'success');
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Bundle download interrupted', 'info');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col surface-card overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-[#E7DEC9] dark:border-[#2C3A32] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-bold truncate">{t('offline.title')}</h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C] truncate">
                {allLangGroups.length} languages · {allTr.length} {t('offline.translationsCount')} · {cachedTr.length}{' '}
                {t('offline.downloaded').toLowerCase()}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Download Progress Bar */}
        {busyKey && (
          <div className="px-5 py-3 bg-[#E9F5EE] dark:bg-[#142A20] border-b border-[#2D6A4F]/30 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#1A4B36] dark:text-[#9BE2BC]">
              <span className="flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {progress.label}
              </span>
              <span className="tabular-nums">{progress.pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/70 dark:bg-[#121614] overflow-hidden">
              <div
                className="h-full bg-[#2D6A4F] dark:bg-[#66BA93] transition-all duration-200"
                style={{width: `${progress.pct}%`}}
              />
            </div>
          </div>
        )}

        {/* Sticky Search + Quick Language Flag Tabs */}
        <div className="px-5 pt-4 pb-3 border-b border-[#EFE7D4] dark:border-[#243029] bg-[#FCF9F2]/90 dark:bg-[#141A17]/90 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7D877E]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('offline.searchPlaceholder')}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#19211D] text-sm focus:outline-none focus:border-[#2D6A4F]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#7D877E] hover:text-[#222B24] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Horizontal Language Flag Filter Ribbon */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setSelectedLangCode('all');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition cursor-pointer shrink-0 ${
                selectedLangCode === 'all'
                  ? 'bg-[#2D6A4F] border-[#2D6A4F] text-white'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#18201C] text-[#4F5B52] dark:text-[#B1BDB4] hover:border-[#2D6A4F]'
              }`}
            >
              🌍 {t('offline.allLanguages')} ({allLangGroups.length})
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                setSelectedLangCode('downloaded');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition cursor-pointer shrink-0 ${
                selectedLangCode === 'downloaded'
                  ? 'bg-[#2D6A4F] border-[#2D6A4F] text-white'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#18201C] text-[#4F5B52] dark:text-[#B1BDB4] hover:border-[#2D6A4F]'
              }`}
            >
              ✓ {t('offline.downloaded')} ({cachedTr.length})
            </button>

            {allLangGroups.slice(0, 18).map((g) => {
              const active = selectedLangCode === g.key;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setSelectedLangCode(active ? 'all' : g.key);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition cursor-pointer shrink-0 inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#2D6A4F] border-[#2D6A4F] text-white'
                      : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#18201C] text-[#4F5B52] dark:text-[#B1BDB4] hover:border-[#2D6A4F]'
                  }`}
                >
                  <span>{g.meta.flag}</span>
                  <span>{g.meta.nativeName}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Quick One-Tap Study Bundles (shown when not filtering/searching) */}
          {!searchQuery.trim() && selectedLangCode === 'all' && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93] flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" />
                {t('offline.bundles')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl border border-[#2D6A4F]/35 bg-[#E9F5EE]/70 dark:bg-[#142A20]/70 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold">🇷🇺🇬🇧 Essential Study Pack</div>
                    <div className="text-xs text-[#4F5B52] dark:text-[#B1BDB4]">Russian BTI + English BSB</div>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(busyKey)}
                    onClick={() => handleDownloadBundle('essential')}
                    className="btn-primary text-xs py-1.5 px-3 shrink-0"
                  >
                    {cachedMap.has('BTI') && cachedMap.has('BSB') ? t('offline.ready') : t('offline.download')}
                  </button>
                </div>

                <div className="p-3.5 rounded-2xl border border-[#D98A2B]/35 bg-[#FDF4E2]/70 dark:bg-[#2B2212]/70 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold">🇷🇺 Deep Russian Study</div>
                    <div className="text-xs text-[#4F5B52] dark:text-[#B1BDB4]">BTI + SYNOD + RUSD Lexicon</div>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(busyKey)}
                    onClick={() => handleDownloadBundle('deep-ru')}
                    className="btn-gold text-xs py-1.5 px-3 shrink-0"
                  >
                    {cachedMap.has('BTI') && cachedMap.has('SYNOD') && dictMap.has('RUSD')
                      ? t('offline.ready')
                      : t('offline.download')}
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Language-Grouped Bible Translations Directory */}
          <section className="space-y-3">
            {visibleGroups.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-[#DFD4BC] dark:border-[#2E3C34] space-y-2">
                <p className="text-sm text-[#6B766C] dark:text-[#98A69C]">
                  {selectedLangCode === 'downloaded'
                    ? 'No offline Bible packs downloaded yet. Pick any language below to save it for offline reading.'
                    : `No Bible translations match “${searchQuery}”.`}
                </p>
                {selectedLangCode !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedLangCode('all')}
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    {t('offline.allLanguages')}
                  </button>
                )}
              </div>
            ) : (
              visibleGroups.map((group, idx) => {
                const open = isGroupExpanded(group.key, idx);
                return (
                  <div
                    key={group.key}
                    className="rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#171E1A] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.key, open)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F7F1E4]/80 dark:hover:bg-[#1E2722] transition cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                          {group.meta.flag}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold flex items-center gap-2 flex-wrap">
                            <span>{group.meta.nativeName}</span>
                            {group.meta.nativeName !== group.meta.englishName && (
                              <span className="text-xs font-normal text-[#6B766C] dark:text-[#98A69C]">
                                {group.meta.englishName}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                            {group.translations.length} {t('offline.translationsCount')}
                            {group.downloadedCount > 0 ? ` · ${group.downloadedCount} ${t('offline.downloaded').toLowerCase()}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[#6B766C]">
                        {group.downloadedCount > 0 && (
                          <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
                        )}
                        {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </div>
                    </button>

                    {open && (
                      <div className="divide-y divide-[#EFE7D4] dark:divide-[#243029] border-t border-[#EFE7D4] dark:border-[#243029]">
                        {group.translations.map((tr) => {
                          const cached = cachedMap.get(tr.short_name);
                          return (
                            <div
                              key={tr.short_name}
                              className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#FCF9F2] dark:hover:bg-[#141A17] transition"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-semibold flex items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93] shrink-0">
                                    {tr.short_name}
                                  </span>
                                  <span className="truncate">{tr.full_name}</span>
                                </div>
                                {cached && (
                                  <div className="text-[11px] text-[#2D6A4F] dark:text-[#66BA93] tabular-nums">
                                    ✓ {cached.verseCount} verses · {(cached.sizeBytes / 1024 / 1024).toFixed(1)} MB
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {cached ? (
                                  <button
                                    type="button"
                                    disabled={Boolean(busyKey)}
                                    onClick={() => handleRemoveTr(tr.short_name)}
                                    className="btn-secondary text-xs py-1.5 px-2.5 text-[#9A382E] dark:text-[#F09A91]"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>{t('offline.remove')}</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={Boolean(busyKey)}
                                    onClick={() => handleDownloadTr(tr)}
                                    className="btn-secondary text-xs py-1.5 px-3"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>{t('offline.download')}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </section>

          {/* Biblical Root Dictionaries */}
          {!searchQuery.trim() && (
            <section className="space-y-2.5 pt-2 border-t border-[#EFE7D4] dark:border-[#243029]">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C] flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5" />
                {t('offline.lexicons')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    {id: 'BDBT', title: 'BDBT · Strong’s Hebrew & Greek Lexicon'},
                    {id: 'RUSD', title: 'RUSD · Russian Biblical Dictionary'},
                  ] as const
                ).map((item) => {
                  const saved = dictMap.get(item.id);
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#F7F1E4] dark:bg-[#151C18] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{item.title}</div>
                        <div className="text-[11px] text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                          {saved ? `${saved.entryCount} entries offline` : 'Online + offline pack'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(busyKey)}
                        onClick={() => handleDownloadDict(item.id)}
                        className="btn-secondary text-xs py-1.5 px-3 shrink-0"
                      >
                        {saved ? <CheckCircle2 className="w-3.5 h-3.5 text-[#2D6A4F]" /> : <Download className="w-3.5 h-3.5" />}
                        <span>{saved ? t('offline.update') : t('offline.download')}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
