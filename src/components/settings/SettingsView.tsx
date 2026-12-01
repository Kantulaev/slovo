import React, {useEffect, useRef, useState} from 'react';
import {
  Bell,
  CheckCircle2,
  Cloud,
  Download,
  Globe,
  HardDrive,
  Heart,
  Moon,
  Music,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {EDGE_VOICES} from '../../data/progression';
import {AmbientSoundType, BollsTranslationMeta, EdgeVoiceId, TtsEngine} from '../../types';
import {FALLBACK_TRANSLATIONS, fetchBollsTranslations} from '../../services/bollsApi';
import {getRussianVoices, speakRussian} from '../../services/speechService';
import {getFirebaseCapabilities} from '../../services/firebaseService';
import {
  clearAudioCache,
  exportFullBackupJson,
  getAudioCacheStats,
  importFullBackupJson,
  resetLocalUserProgress,
} from '../../db/dexieDb';
import {usePWAInstall} from '../../hooks/usePWAInstall';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';
import {UI_LANGUAGE_MAP, UI_LANGUAGES} from '../../utils/i18n';
import {OfflineManagerModal} from '../reader/OfflineManagerModal';

const GEMINI_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;
const DAILY_GOALS = [30, 50, 100, 150];
const AMBIENT_OPTIONS: Array<{id: AmbientSoundType; label: string; desc: string}> = [
  {id: 'off', label: 'Quiet', desc: 'Silence'},
  {id: 'harp', label: 'Warm Harp', desc: 'Soft pentatonic plucks'},
  {id: 'rain', label: 'Soft Rain', desc: 'Calm filtered rainfall'},
  {id: 'sanctuary', label: 'Sanctuary', desc: 'Peaceful warm drone'},
];

export const SettingsView: React.FC = () => {
  const {settings, updateSettings, notify, t} = useApp();
  const [translations, setTranslations] = useState<BollsTranslationMeta[]>(FALLBACK_TRANSLATIONS);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [audioStats, setAudioStats] = useState<{count: number; sizeBytes: number}>({count: 0, sizeBytes: 0});
  const [confirmReset, setConfirmReset] = useState(false);
  const [importing, setImporting] = useState(false);
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const {isInstallable, isInstalled, install} = usePWAInstall();
  const firebaseInfo = getFirebaseCapabilities();
  const currentUiLangMeta = UI_LANGUAGE_MAP.get(settings.uiLang) ?? UI_LANGUAGES[0];

  useEffect(() => {
    fetchBollsTranslations().then((list) => {
      if (list.length > 0) setTranslations(list);
    });
    getAudioCacheStats().then(setAudioStats);
    const loadVoices = () => setVoices(getRussianVoices());
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  const ruList = translations.filter(
    (tr) => /rus|рус/i.test(tr.language) || ['BTI', 'SYNOD', 'NRT'].includes(tr.short_name)
  );

  const handleTestVoice = async () => {
    playTapSound();
    const engineUsed = await speakRussian('В начале было Слово, и Слово было с Богом.', {
      engine: settings.ttsEngine,
      edgeVoice: settings.edgeVoice,
      geminiVoice: settings.geminiVoice,
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
    });
    const edgeMeta = EDGE_VOICES.find((v) => v.id === settings.edgeVoice);
    notify(
      engineUsed === 'edge-tts'
        ? `Озвучено через Edge Neural TTS (${edgeMeta?.nameRu ?? settings.edgeVoice})`
        : engineUsed === 'gemini'
        ? `Played via Gemini AI Voice (${settings.geminiVoice})`
        : 'Played via built-in browser Web Speech',
      'info'
    );
    getAudioCacheStats().then(setAudioStats);
  };

  const handleClearAudioCache = async () => {
    playTapSound();
    await clearAudioCache();
    setAudioStats({count: 0, sizeBytes: 0});
    notify('Offline voice cache cleared', 'success');
  };

  const handleExportBackup = async () => {
    playTapSound();
    const json = await exportFullBackupJson();
    const blob = new Blob([json], {type: 'application/json;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `slovo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Downloaded full local backup (.json)', 'success');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      const raw = await file.text();
      const summary = await importFullBackupJson(raw);
      playCorrectSound();
      notify(
        `Backup restored (${summary.restoredCards} SRS cards, ${summary.restoredNotes} notes). Refreshing...`,
        'success'
      );
      window.setTimeout(() => window.location.reload(), 900);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not import backup file', 'info');
      setImporting(false);
    }
  };

  const handleResetProgress = async () => {
    playTapSound();
    await resetLocalUserProgress();
    window.location.reload();
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">{t('settings.title')}</h1>
        <p className="text-sm text-[#6B766C] dark:text-[#98A69C] mt-1">{t('settings.subtitle')}</p>
      </div>

      {/* Interface Language Selector with Flags */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E9F5EE] dark:bg-[#142A20] text-[#2D6A4F] dark:text-[#66BA93] flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-bold">{t('settings.uiLanguage')}</h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">{t('settings.uiLanguageDesc')}</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
            {currentUiLangMeta.flag} {currentUiLangMeta.nativeName}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {UI_LANGUAGES.map((lang) => {
            const active = settings.uiLang === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  playTapSound();
                  updateSettings({uiLang: lang.code});
                }}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2.5 min-w-0 ${
                  active
                    ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white border-transparent shadow-xs'
                    : 'border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2] dark:bg-[#141A17] hover:border-[#2D6A4F]'
                }`}
              >
                <span className="text-xl leading-none shrink-0" aria-hidden="true">
                  {lang.flag}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{lang.nativeName}</div>
                  <div className={`text-[10px] truncate ${active ? 'text-white/80' : 'text-[#6B766C] dark:text-[#98A69C]'}`}>
                    {lang.englishName}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] flex flex-wrap items-center justify-between gap-2.5">
          {currentUiLangMeta.suggestedBible &&
            currentUiLangMeta.suggestedBible !== settings.parallelTranslation &&
            currentUiLangMeta.code !== 'ru' && (
              <button
                type="button"
                onClick={() => {
                  playCorrectSound();
                  updateSettings({
                    parallelTranslation: currentUiLangMeta.suggestedBible,
                    parallelDir: currentUiLangMeta.dir,
                  });
                  notify(
                    `${t('settings.useBibleForLang')} ${currentUiLangMeta.suggestedBible}`,
                    'success'
                  );
                }}
                className="btn-secondary text-xs py-1.5 px-3"
              >
                <span>
                  {currentUiLangMeta.flag} {t('settings.useBibleForLang')}{' '}
                  <strong>{currentUiLangMeta.suggestedBible}</strong>
                </span>
              </button>
            )}

          <button
            type="button"
            onClick={() => {
              playTapSound();
              setShowOfflineModal(true);
            }}
            className="btn-primary text-xs py-1.5 px-3.5"
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>{t('settings.manageOffline')}</span>
          </button>
        </div>
      </section>

      {/* Appearance & Sound Effects */}
      <section className="surface-card p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-sm">{t('settings.theme')}</div>
            <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
              Warm sunlit linen by day or peaceful forest evening by night
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                updateSettings({theme: 'light'});
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                settings.theme === 'light'
                  ? 'bg-[#2D6A4F] text-white border-transparent'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>{t('settings.light')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                updateSettings({theme: 'dark'});
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                settings.theme === 'dark'
                  ? 'bg-[#3A8A67] text-white border-transparent'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>{t('settings.dark')}</span>
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EFE7D4] dark:border-[#25312A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-sm">{t('settings.textSize')}</div>
            <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
              Comfortably scale buttons, labels, and lesson cards on phones, tablets, and desktops
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Interface text size">
            {(
              [
                {id: 'normal', label: 'Normal'},
                {id: 'comfortable', label: 'Comfortable'},
                {id: 'large', label: 'Large'},
              ] as const
            ).map((opt) => {
              const active = (settings.uiScale ?? 'normal') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    playTapSound();
                    updateSettings({uiScale: opt.id});
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    active
                      ? 'bg-[#2D6A4F] dark:bg-[#3A8A67] text-white border-transparent'
                      : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="pt-4 border-t border-[#EFE7D4] dark:border-[#25312A] flex items-center justify-between gap-3 cursor-pointer">
          <div className="flex items-center gap-2.5">
            {settings.soundEffects ? (
              <Volume2 className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93] shrink-0" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#8E9790] shrink-0" />
            )}
            <div>
              <div className="font-semibold text-sm">Interactive Sound Effects</div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                Gentle chimes on correct answers, stepping-stone taps, chests, and lesson celebrations
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.soundEffects}
            onChange={(e) => {
              const checked = e.target.checked;
              updateSettings({soundEffects: checked});
              if (checked) playCorrectSound();
            }}
            className="w-5 h-5 accent-[#2D6A4F] cursor-pointer"
          />
        </label>
      </section>

      {/* Default Bible Translations */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-bold">{t('settings.bibleDefaults')}</h2>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setShowOfflineModal(true);
            }}
            className="btn-secondary text-xs py-1.5 px-3"
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>{t('bible.offlinePacks')}</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="font-semibold block">Russian Study Translation (BTI default)</span>
            <select
              value={settings.ruTranslation}
              onChange={(e) => updateSettings({ruTranslation: e.target.value})}
              className="w-full px-3 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-sm"
            >
              {ruList.map((tr) => (
                <option key={tr.short_name} value={tr.short_name}>
                  {tr.short_name} · {tr.full_name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold block">Parallel Translation (BSB default)</span>
            <select
              value={settings.parallelTranslation}
              onChange={(e) => {
                const found = translations.find((tr) => tr.short_name === e.target.value);
                updateSettings({
                  parallelTranslation: e.target.value,
                  parallelDir: found?.dir === 'rtl' ? 'rtl' : 'ltr',
                });
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-sm"
            >
              {translations.map((tr) => (
                <option key={tr.short_name} value={tr.short_name}>
                  {tr.short_name} · {tr.language} ({tr.full_name.slice(0, 30)})
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex items-center justify-between pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] cursor-pointer">
          <div>
            <div className="font-semibold text-sm">Show Russian Word Stress Marks</div>
            <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
              Highlights stressed syllables in Russian Scripture (e.g., «Сло́во», «нача́ле», «любо́вь»)
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.showStressMarks}
            onChange={(e) => updateSettings({showStressMarks: e.target.checked})}
            className="w-5 h-5 accent-[#2D6A4F] cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] cursor-pointer">
          <div>
            <div className="font-semibold text-sm">Show Phonetic Transliteration (A0–A1 Helper)</div>
            <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
              Displays subtle Latin pronunciation beneath Russian verses (e.g., «Slovo», «lyubovʹ»)
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.showPhonetics}
            onChange={(e) => updateSettings({showPhonetics: e.target.checked})}
            className="w-5 h-5 accent-[#2D6A4F] cursor-pointer"
          />
        </label>
      </section>

      {/* Peaceful Sanctuary Ambient Soundscapes */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Music className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
          <div>
            <h2 className="font-serif text-lg font-bold">Peaceful Sanctuary Audio</h2>
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
              Procedural background soundscapes for calm reading and reflection
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {AMBIENT_OPTIONS.map((opt) => {
            const active = settings.ambientSound === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({ambientSound: opt.id});
                }}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-[#E9F5EE] dark:bg-[#142A20] border-[#2D6A4F] text-[#1D4835] dark:text-[#9BE2BC]'
                    : 'border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FCF9F2] dark:bg-[#141A17]'
                }`}
              >
                <div className="text-xs font-bold">{opt.label}</div>
                <div className="text-[11px] opacity-75 mt-0.5">{opt.desc}</div>
              </button>
            );
          })}
        </div>

        {settings.ambientSound !== 'off' && (
          <label className="block space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="font-semibold">Ambient Volume</span>
              <span className="tabular-nums font-mono">{Math.round(settings.ambientVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.85}
              step={0.05}
              value={settings.ambientVolume}
              onChange={(e) => updateSettings({ambientVolume: Number(e.target.value)})}
              className="w-full accent-[#2D6A4F]"
            />
          </label>
        )}
      </section>

      {/* Speech & Free Unlimited Audio */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#D98A2B] dark:text-[#E7AD56]" />
            <h2 className="font-serif text-lg font-bold">{t('settings.voiceTitle')}</h2>
          </div>
          <button type="button" onClick={handleTestVoice} className="btn-secondary text-xs py-1.5 px-3">
            <Volume2 className="w-3.5 h-3.5" />
            <span>{t('settings.testVoice')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="font-semibold block">Speech Engine</span>
            <select
              value={settings.ttsEngine}
              onChange={(e) => updateSettings({ttsEngine: e.target.value as TtsEngine})}
              className="w-full px-3 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-sm"
            >
              <option value="edge-tts">Microsoft Edge Neural TTS (Бесплатно · Чёткий голос)</option>
              <option value="web-speech">{t('settings.voiceUnlimited')}</option>
              <option value="gemini-auto">{t('settings.voiceGeminiOptIn')}</option>
            </select>
          </label>

          {settings.ttsEngine === 'edge-tts' ? (
            <label className="space-y-1.5 text-xs">
              <span className="font-semibold block">Голос Edge TTS</span>
              <select
                value={settings.edgeVoice ?? 'ru-RU-SvetlanaNeural'}
                onChange={(e) => updateSettings({edgeVoice: e.target.value as EdgeVoiceId})}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-sm"
              >
                {EDGE_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nameRu} — {v.toneRu}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="space-y-1.5 text-xs">
              <span className="font-semibold block">Optional AI Voice Character</span>
              <select
                value={settings.geminiVoice}
                disabled={settings.ttsEngine === 'web-speech'}
                onChange={(e) =>
                  updateSettings({geminiVoice: e.target.value as (typeof GEMINI_VOICES)[number]})
                }
                className="w-full px-3 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-sm disabled:opacity-50"
              >
                {GEMINI_VOICES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <label className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="font-semibold">Reading Speed</span>
              <span className="tabular-nums font-mono">{settings.ttsRate.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.65}
              max={1.2}
              step={0.05}
              value={settings.ttsRate}
              onChange={(e) => updateSettings({ttsRate: Number(e.target.value)})}
              className="w-full accent-[#2D6A4F]"
            />
          </label>

          {voices.length > 0 && (
            <label className="space-y-1.5 text-xs">
              <span className="font-semibold block">Fallback Browser Voice</span>
              <select
                value={settings.ttsVoiceName}
                onChange={(e) => updateSettings({ttsVoiceName: e.target.value})}
                className="w-full px-3 py-2 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-xs"
              >
                <option value="">Automatic Russian Voice</option>
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {settings.ttsEngine === 'edge-tts' && (
          <div className="pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] space-y-2">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold block">
                Edge TTS Server / Cloudflare Worker URL (для статического хостинга Firebase)
              </span>
              <input
                type="url"
                value={settings.edgeTtsUrl ?? ''}
                onChange={(e) => updateSettings({edgeTtsUrl: e.target.value})}
                placeholder="По умолчанию /api/edge/tts (или https://ваш-worker.workers.dev)"
                className="w-full px-3 py-2 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-xs font-mono"
              />
            </label>
            <p className="text-[11px] text-[#6B766C] dark:text-[#98A69C] leading-relaxed">
              На локальном сервере (<code>npm run dev</code>) <code>/api/edge/tts</code> работает сразу. На статическом{' '}
              <code>thewordslovo.web.app</code> без указания Worker URL браузер автоматически переходит на встроенный Web Speech API, так как Microsoft блокирует прямые CORS/WebSocket запросы из браузера. В репозитории лежит готовый бесплатный <code>cloudflare-edge-tts-worker.js</code>.
            </p>
          </div>
        )}
      </section>

      {/* Cloud Sync, Backups & Offline Audio Cache */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Cloud className="w-5 h-5 text-[#2D6A4F] dark:text-[#66BA93]" />
          <h2 className="font-serif text-lg font-bold">Cloud Sync, Backups &amp; Offline Cache</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {[
            {label: 'Google Authentication', active: firebaseInfo.authEnabled, desc: 'One-tap sign-in & profile sync'},
            {
              label: 'Cloud Firestore + Offline Cache',
              active: firebaseInfo.firestoreOfflineCache,
              desc: 'Multi-tab IndexedDB persistence',
            },
            {
              label: 'Real-Time Fellowship Listeners',
              active: firebaseInfo.firestoreOfflineCache,
              desc: 'Instant friend requests & XP sync',
            },
            {
              label: 'Offline Audio Cache (IndexedDB)',
              active: true,
              desc: `${audioStats.count} voice clips cached (${(audioStats.sizeBytes / (1024 * 1024)).toFixed(1)} MB / 35 MB max)`,
            },
          ].map((svc) => (
            <div
              key={svc.label}
              className="p-3 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] flex items-start gap-2.5"
            >
              <CheckCircle2
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  svc.active ? 'text-[#2D6A4F] dark:text-[#66BA93]' : 'text-[#9A9E9B]'
                }`}
              />
              <div>
                <div className="font-semibold text-[#222B24] dark:text-[#F4EFE6]">{svc.label}</div>
                <div className="text-[#6B766C] dark:text-[#98A69C] mt-0.5">{svc.desc}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" onClick={handleExportBackup} className="btn-secondary text-xs py-2 px-3.5">
            <Download className="w-3.5 h-3.5" />
            <span>Export Backup (.json)</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportBackup}
            className="hidden"
            aria-label="Import SLOVO backup JSON file"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => {
              playTapSound();
              importInputRef.current?.click();
            }}
            className="btn-secondary text-xs py-2 px-3.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{importing ? 'Restoring...' : 'Import Backup (.json)'}</span>
          </button>
          {audioStats.count > 0 && (
            <button type="button" onClick={handleClearAudioCache} className="btn-secondary text-xs py-2 px-3.5">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Offline Audio Cache</span>
            </button>
          )}
        </div>
      </section>

      {/* Daily XP Goal & PWA */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-sm">Daily XP Goal</div>
            <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
              Encourages a calm, joyful rhythm of daily Russian Bible study
            </div>
          </div>
          <div className="flex items-center gap-2">
            {DAILY_GOALS.map((goal) => (
              <button
                key={goal}
                type="button"
                onClick={() => {
                  playTapSound();
                  updateSettings({dailyXpGoal: goal});
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums border cursor-pointer ${
                  settings.dailyXpGoal === goal
                    ? 'bg-[#D98A2B] dark:bg-[#E7AD56] text-white dark:text-[#1A1408] border-transparent'
                    : 'border-[#DFD4BC] dark:border-[#2E3C34]'
                }`}
              >
                {goal} XP
              </button>
            ))}
          </div>
        </div>

        {/* Gentle Daily Study Reminder */}
        <div className="pt-4 border-t border-[#EFE7D4] dark:border-[#25312A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Bell className="w-4 h-4 text-[#D98A2B] mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold text-sm">Gentle Daily Study Reminder</div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                Shows a calm daily in-app reminder banner when your chosen study hour arrives
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                updateSettings({reminderEnabled: !settings.reminderEnabled});
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                settings.reminderEnabled
                  ? 'bg-[#2E6B4E] text-white border-transparent'
                  : 'border-[#DFD4BC] dark:border-[#2E3C34]'
              }`}
            >
              {settings.reminderEnabled ? 'On' : 'Off'}
            </button>
            <label className="sr-only" htmlFor="daily-reminder-time">
              Daily study reminder time
            </label>
            <input
              id="daily-reminder-time"
              type="time"
              value={settings.reminderTime}
              disabled={!settings.reminderEnabled}
              onChange={(e) => updateSettings({reminderTime: e.target.value})}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold tabular-nums bg-[#FAF7EE] dark:bg-[#19231E] border border-[#DFD4BC] dark:border-[#2E3C34] disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => {
                playCorrectSound();
                notify(`Daily reminder set for ${settings.reminderTime} — peace be with your study!`);
              }}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              Preview
            </button>
          </div>
        </div>

        {!isInstalled && isInstallable && (
          <div className="pt-4 border-t border-[#EFE7D4] dark:border-[#25312A] flex items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-sm">Install SLOVO App (PWA)</div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                Launch from your home screen with full offline Bible study support
              </div>
            </div>
            <button type="button" onClick={install} className="btn-primary text-xs py-2 px-4">
              <Download className="w-4 h-4" />
              <span>Install</span>
            </button>
          </div>
        )}
      </section>

      {/* About SLOVO, Privacy & Local Reset */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
          <h2 className="font-serif text-base font-bold">About SLOVO &amp; Your Privacy</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#5C5449] dark:text-[#B1BDB4] leading-relaxed">
          <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-1">
            <div className="font-semibold text-[#222B24] dark:text-[#F4EFE6] flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-[#D98A2B]" />
              <span>100% Free &amp; Ad-Free Sanctuary</span>
            </div>
            <p>
              Every course unit (A0–C1), parallel Bible translation, context-aware stress guide, and AI voice coach is completely free — with no ads, no paywalls, and no distractions.
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-1">
            <div className="font-semibold text-[#222B24] dark:text-[#F4EFE6]">Local-First Privacy</div>
            <p>
              Your notes, highlights, audio cache, and SRS deck stay private on your device in IndexedDB. Cloud sync only activates if you choose to sign in with Google. Scripture data is served via Bolls Bible API.
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[#6B766C] dark:text-[#98A69C]">
            Need a fresh start on this device? You can export a backup above before resetting.
          </span>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-3 py-1.5 rounded-xl border border-[#DEB8B3] dark:border-[#5D2E2A] text-[#9A382E] dark:text-[#F09A91] font-semibold hover:bg-[#FBF2F1] dark:hover:bg-[#2A1716] transition cursor-pointer"
            >
              Reset Local Progress
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="btn-secondary text-xs py-1.5 px-3"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetProgress}
                className="px-3 py-1.5 rounded-xl bg-[#C44536] text-white font-semibold cursor-pointer"
              >
                Confirm Reset
              </button>
            </div>
          )}
        </div>
      </section>
      {showOfflineModal && (
        <OfflineManagerModal translations={translations} onClose={() => setShowOfflineModal(false)} />
      )}
    </div>
  );
};
