import React, {useEffect, useState} from 'react';
import {CheckCircle2, Download, HardDrive, Loader2, Trash2, X} from 'lucide-react';
import {db, OfflineDictMeta, OfflineTranslationMeta} from '../../db/dexieDb';
import {
  downloadDictionaryOffline,
  downloadTranslationOffline,
  FALLBACK_TRANSLATIONS,
  removeOfflineTranslation,
} from '../../services/bollsApi';
import {BollsTranslationMeta} from '../../types';
import {useApp} from '../../store/AppContext';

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
    setBusyKey(tr.short_name);
    setProgress({pct: 2, label: `Подготовка ${tr.short_name}...`});
    try {
      const count = await downloadTranslationOffline(tr.short_name, tr.full_name, (pct, label) =>
        setProgress({pct, label})
      );
      await refreshLocal();
      notify(`Перевод ${tr.short_name} сохранён офлайн (${count} стихов)`, 'success');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Ошибка загрузки перевода', 'info');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveTr = async (shortName: string) => {
    await removeOfflineTranslation(shortName);
    await refreshLocal();
    notify(`Офлайн-пакет ${shortName} удалён`, 'info');
  };

  const handleDownloadDict = async (dict: 'RUSD' | 'BDBT') => {
    setBusyKey(`dict:${dict}`);
    setProgress({pct: 5, label: `Загрузка словаря ${dict}...`});
    try {
      const count = await downloadDictionaryOffline(dict, (pct, label) => setProgress({pct, label}));
      await refreshLocal();
      notify(`Словарь ${dict} сохранён офлайн (${count} статей)`, 'success');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Ошибка загрузки словаря', 'info');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col surface-card overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-[#E5E2DA] dark:border-[#26323A] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-5 h-5 text-[#145F57] dark:text-[#34B3A0]" />
            <div>
              <h2 className="font-serif text-lg font-bold">Офлайн-пакеты Библии и словарей</h2>
              <p className="text-xs text-[#596460] dark:text-[#98A6A1]">
                Загрузка целиком одним архивом (ZIP/JSON) в IndexedDB · работает без интернета
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-[#EFECE5] dark:hover:bg-[#1D272D] cursor-pointer"
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Download Progress */}
        {busyKey && (
          <div className="px-5 py-3 bg-[#EAF5F2] dark:bg-[#122925] border-b border-[#145F57]/30 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-[#0E453F] dark:text-[#9BE2D6]">
              <span className="flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {progress.label}
              </span>
              <span className="tabular-nums">{progress.pct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/60 dark:bg-[#0F1417] overflow-hidden">
              <div
                className="h-full bg-[#145F57] dark:bg-[#34B3A0] transition-all duration-200"
                style={{width: `${progress.pct}%`}}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Biblical Dictionaries Section */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#596460] dark:text-[#98A6A1]">
              Библейские словари корней (Bolls API)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {([
                {id: 'RUSD', title: 'RUSD · Стронг и Дворецкий (Русский)'},
                {id: 'BDBT', title: 'BDBT · Brown-Driver-Briggs & Thayer'},
              ] as const).map((item) => {
                const saved = dictMap.get(item.id);
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-[#E5E2DA] dark:border-[#26323A] bg-[#F8F7F4] dark:bg-[#131A1E] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{item.title}</div>
                      <div className="text-xs text-[#596460] dark:text-[#98A6A1] tabular-nums">
                        {saved ? `Сохранено: ${saved.entryCount} статей` : 'Онлайн-режим'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => handleDownloadDict(item.id)}
                      className="btn-secondary text-xs py-1.5 px-3 shrink-0"
                    >
                      {saved ? <CheckCircle2 className="w-3.5 h-3.5 text-[#145F57]" /> : <Download className="w-3.5 h-3.5" />}
                      <span>{saved ? 'Обновить' : 'Скачать'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Bible Translations Section */}
          <section className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#596460] dark:text-[#98A6A1]">
                Переводы Библии ({cachedTr.length} скачано)
              </h3>
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Найти перевод (BTI, BSB, SYNOD, Arabic...)"
                className="px-3 py-1.5 rounded-lg border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E] text-xs w-full sm:w-64 focus:outline-none focus:border-[#145F57]"
              />
            </div>

            <div className="space-y-2">
              {filteredTr.map((tr) => {
                const cached = cachedMap.get(tr.short_name);
                return (
                  <div
                    key={tr.short_name}
                    className="p-3 rounded-xl border border-[#E5E2DA] dark:border-[#26323A] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold flex items-center gap-2">
                        <span className="font-mono text-[#145F57] dark:text-[#34B3A0]">{tr.short_name}</span>
                        <span className="truncate">{tr.full_name}</span>
                      </div>
                      <div className="text-xs text-[#596460] dark:text-[#98A6A1] tabular-nums">
                        {tr.language}
                        {cached
                          ? ` · Офлайн: ${cached.verseCount} стихов (${(cached.sizeBytes / 1024 / 1024).toFixed(1)} МБ)`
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
                          title="Удалить из кэша"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Удалить</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(busyKey)}
                          onClick={() => handleDownloadTr(tr)}
                          className="btn-secondary text-xs py-1.5 px-3"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Скачать</span>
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
