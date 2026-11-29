import React, {useEffect, useState} from 'react';
import {CheckCircle2, Download, HardDrive, Loader2, Package, Trash2, X} from 'lucide-react';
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

interface Props {
  translations: BollsTranslationMeta[];
  onClose: () => void;
}

const FEATURED_SHORT_NAMES = ['BTI', 'BSB', 'SYNOD', 'NRT', 'ESV', 'KJV', 'RV1960', 'SVD', 'CUV', 'WLC'];

export const OfflineManagerModal: React.FC<Props> = ({translations, onClose}) => {
  const {notify} = useApp();
  const [cachedTr, setCachedTr] = useState<OfflineTranslationMeta[]>([]);
  const [cachedDicts, setCachedDicts] = useState<OfflineDictMeta[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [progress, setProgress] = useState<{pct: number; label: string}>({pct: 0, label: ''});
  const [filter, setFilter] = useState('');

  const refreshLocal = async () => {
    const [trs, dicts] = await Promise.all([db.offlineTranslations.toArray(), db.offlineDicts.toArray()]);
    setCachedTr(trs);
    setCachedDicts(dicts);
  };

  useEffect(() => {
    refreshLocal();
  }, []);

  const allTr = translations.length > 0 ? translations : FALLBACK_TRANSLATIONS;
  const cachedMap = new Map(cachedTr.map((c) => [c.shortName, c]));
  const dictMap = new Map(cachedDicts.map((d) => [d.dict, d]));

  const filteredTr = allTr
    .filter((tr) => {
      if (!filter.trim()) return FEATURED_SHORT_NAMES.includes(tr.short_name) || cachedMap.has(tr.short_name);
      const q = filter.toLowerCase();
      return (
        tr.short_name.toLowerCase().includes(q) ||
        tr.full_name.toLowerCase().includes(q) ||
        tr.language.toLowerCase().includes(q)
      );
    })
    .slice(0, 24);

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
        const bti = allTr.find((t) => t.short_name === 'BTI') ?? {short_name: 'BTI', full_name: 'Russian BTI'};
        const bsb = allTr.find((t) => t.short_name === 'BSB') ?? {short_name: 'BSB', full_name: 'Berean Standard Bible'};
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
        const bti = allTr.find((t) => t.short_name === 'BTI') ?? {short_name: 'BTI', full_name: 'Russian BTI'};
        const synod = allTr.find((t) => t.short_name === 'SYNOD') ?? {short_name: 'SYNOD', full_name: 'Russian Synodal'};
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col surface-card overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-[#E7DEC9] dark:border-[#2C3A32] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-5 h-5 text-[#2D6A4F] dark:text-[#66BA93]" />
            <div>
              <h2 className="font-serif text-lg font-bold">Offline Bible &amp; Lexicon Packs</h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                Download complete translations as one archive into IndexedDB for seamless offline study
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
            aria-label="Close offline packs"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Download Progress */}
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

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Smart One-Tap Offline Study Bundles */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#2D6A4F] dark:text-[#66BA93] flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5" />
              One-Tap Study Bundles
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl border border-[#2D6A4F]/35 bg-[#E9F5EE]/70 dark:bg-[#142A20]/70 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold">Essential Study Pack</div>
                  <div className="text-xs text-[#4F5B52] dark:text-[#B1BDB4]">
                    Russian BTI + English BSB
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busyKey)}
                  onClick={() => handleDownloadBundle('essential')}
                  className="btn-primary text-xs py-1.5 px-3 shrink-0"
                >
                  {cachedMap.has('BTI') && cachedMap.has('BSB') ? 'Ready' : 'Download'}
                </button>
              </div>

              <div className="p-3.5 rounded-2xl border border-[#D98A2B]/35 bg-[#FDF4E2]/70 dark:bg-[#2B2212]/70 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold">Deep Russian Study</div>
                  <div className="text-xs text-[#4F5B52] dark:text-[#B1BDB4]">
                    BTI + SYNOD + RUSD Lexicon
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busyKey)}
                  onClick={() => handleDownloadBundle('deep-ru')}
                  className="btn-gold text-xs py-1.5 px-3 shrink-0"
                >
                  {cachedMap.has('BTI') && cachedMap.has('SYNOD') && dictMap.has('RUSD') ? 'Ready' : 'Download'}
                </button>
              </div>
            </div>
          </section>

          {/* Biblical Dictionaries Section */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
              Biblical Root Lexicons (Bolls API)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  {id: 'RUSD', title: 'RUSD · Russian Strong & Dvoretsky'},
                  {id: 'BDBT', title: 'BDBT · Brown-Driver-Briggs & Thayer'},
                ] as const
              ).map((item) => {
                const saved = dictMap.get(item.id);
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#F7F1E4] dark:bg-[#151C18] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{item.title}</div>
                      <div className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                        {saved ? `Saved: ${saved.entryCount} entries` : 'Online lookup'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => handleDownloadDict(item.id)}
                      className="btn-secondary text-xs py-1.5 px-3 shrink-0"
                    >
                      {saved ? <CheckCircle2 className="w-3.5 h-3.5 text-[#2D6A4F]" /> : <Download className="w-3.5 h-3.5" />}
                      <span>{saved ? 'Update' : 'Download'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Bible Translations Section */}
          <section className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
                Bible Translations ({cachedTr.length} downloaded)
              </h3>
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter (BTI, BSB, SYNOD, Arabic...)"
                className="px-3 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-xs w-full sm:w-64 focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>

            <div className="space-y-2">
              {filteredTr.map((tr) => {
                const cached = cachedMap.get(tr.short_name);
                return (
                  <div
                    key={tr.short_name}
                    className="p-3 rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold flex items-center gap-2">
                        <span className="font-mono text-[#2D6A4F] dark:text-[#66BA93]">{tr.short_name}</span>
                        <span className="truncate">{tr.full_name}</span>
                      </div>
                      <div className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                        {tr.language}
                        {cached
                          ? ` · Offline: ${cached.verseCount} verses (${(cached.sizeBytes / 1024 / 1024).toFixed(1)} MB)`
                          : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {cached ? (
                        <button
                          type="button"
                          disabled={Boolean(busyKey)}
                          onClick={() => handleRemoveTr(tr.short_name)}
                          className="btn-secondary text-xs py-1.5 px-2.5 text-[#9A382E] dark:text-[#F09A91]"
                          title="Remove from offline storage"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(busyKey)}
                          onClick={() => handleDownloadTr(tr)}
                          className="btn-secondary text-xs py-1.5 px-3"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
