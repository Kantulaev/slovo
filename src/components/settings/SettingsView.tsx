import React, {Suspense, lazy, useEffect, useState} from 'react';
import {
  Bell,
  Download,
  Globe,
  HardDrive,
  Heart,
  Moon,
  Music,
  ShieldCheck,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {AmbientSoundType, BollsTranslationMeta} from '../../types';
import {ALLOWED_BIBLE_CODES, ALLOWED_RU_CODES, FALLBACK_TRANSLATIONS, fetchBollsTranslations} from '../../services/bollsApi';
import {getRussianVoices, speakRussian} from '../../services/speechService';
import {resetLocalUserProgress} from '../../db/dexieDb';
import {usePWAInstall} from '../../hooks/usePWAInstall';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';
import {pickL, UI_LANGUAGE_MAP, UI_LANGUAGES} from '../../utils/i18n';
import {downloadSlovoPinyinFont} from '../../utils/fontDownload';
import {OfflineManagerModal} from '../reader/OfflineManagerModal';

const UpdatesChronicleView = lazy(() =>
  import('../updates/UpdatesChronicleView').then((m) => ({default: m.UpdatesChronicleView}))
);

const DAILY_GOALS = [30, 50, 100, 150];

export const SettingsView: React.FC = () => {
  const {settings, updateSettings, notify, t} = useApp();
  const [translations, setTranslations] = useState<BollsTranslationMeta[]>(FALLBACK_TRANSLATIONS);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const {isInstallable, isInstalled, install} = usePWAInstall();
  const currentUiLangMeta = UI_LANGUAGE_MAP.get(settings.uiLang) ?? UI_LANGUAGES[0];
  const L = (en: string, ru: string, zh: string) => pickL(settings.uiLang, en, ru, zh);

  const AMBIENT_OPTIONS: Array<{id: AmbientSoundType; label: string; desc: string}> = [
    {id: 'off', label: L('Quiet', 'Тишина', '静音'), desc: L('Silence', 'Без фона', '无背景音')},
    {id: 'harp', label: L('Warm Harp', 'Арфа', '竖琴'), desc: L('Soft plucks', 'Мягкие переборы', '柔和拨弦')},
    {id: 'rain', label: L('Soft Rain', 'Дождь', '细雨'), desc: L('Calm rainfall', 'Спокойный дождь', '轻柔雨声')},
    {id: 'sanctuary', label: L('Sanctuary', 'Храм', '圣所'), desc: L('Warm drone', 'Тёплый фон', '宁静氛围')},
  ];

  useEffect(() => {
    let alive = true;
    fetchBollsTranslations().then((list) => {
      if (alive && list.length > 0) setTranslations(list);
    });
    const loadVoices = () => {
      if (alive) setVoices(getRussianVoices());
    };
    loadVoices();
    const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
    synth?.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      alive = false;
      synth?.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  const allowedTranslations = translations.filter((tr) => ALLOWED_BIBLE_CODES.has(tr.short_name));
  const ruList = allowedTranslations.filter((tr) => ALLOWED_RU_CODES.has(tr.short_name));

  const handleTestVoice = async () => {
    playTapSound();
    await speakRussian('В начале было Слово, и Слово было с Богом.', {
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
    });
    notify(L('Played via Google — Russian', 'Озвучено через Google — Русский', '已通过 Google 俄语朗读'), 'info');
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

      {/* Interface Language Selector (English · Russian · Chinese) */}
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                  });
                  notify(`${t('settings.useBibleForLang')} ${currentUiLangMeta.suggestedBible}`, 'success');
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
              {L('Light linen or dark forest evening', 'Светлый пергамент или тёмная тема', '浅色羊皮纸或深色护眼主题')}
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
              {L('Scale buttons and lesson cards', 'Масштаб кнопок и карточек уроков', '调整按钮和卡片大小')}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Interface text size">
            {(
              [
                {id: 'normal', label: L('Normal', 'Обычный', '标准')},
                {id: 'comfortable', label: L('Comfortable', 'Средний', '舒适')},
                {id: 'large', label: L('Large', 'Крупный', '大号')},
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
              <div className="font-semibold text-sm">{t('settings.soundFx')}</div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {L('Chimes on answers & chests', 'Звуки при ответах и открытии сундуков', '答题与开宝箱提示音')}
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

      {/* Default Bible Translations (Russian / English / Chinese only) */}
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
            <span className="font-semibold block">{L('Russian Translation', 'Русский перевод', '俄语译本')}</span>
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
            <span className="font-semibold block">{L('Parallel Translation', 'Параллельный перевод', '对照译本')}</span>
            <select
              value={settings.parallelTranslation}
              onChange={(e) => {
                updateSettings({
                  parallelTranslation: e.target.value,
                });
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-sm"
            >
              {allowedTranslations.map((tr) => (
                <option key={tr.short_name} value={tr.short_name}>
                  {tr.short_name} · {tr.full_name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex items-center justify-between pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] cursor-pointer">
          <div>
            <div className="font-semibold text-sm">{L('Show Russian Word Stress Marks', 'Показывать ударения', '显示俄语重音符号')}</div>
            <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
              {L('Highlights stressed syllables (e.g. «Сло́во»)', 'Выделяет ударные гласные («Сло́во»)', '标注重读音节（如 «Сло́во»）')}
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
            <div className="font-semibold text-sm">{L('Show Phonetic Transliteration', 'Показывать транскрипцию', '显示拉丁音标')}</div>
            <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
              {L('Displays Latin pronunciation beneath verses', 'Латинская подсказка чтения под стихом', '在俄语经文下方显示拉丁注音')}
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.showPhonetics}
            onChange={(e) => updateSettings({showPhonetics: e.target.checked})}
            className="w-5 h-5 accent-[#2D6A4F] cursor-pointer"
          />
        </label>

        <div className="pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] space-y-2">
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <div className="font-semibold text-sm">
                {L('Show Chinese Pinyin Above Hanzi', 'Пиньинь над китайским текстом', '在汉字上方显示拼音')}
              </div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {L(
                  'Tone-marked context Pinyin built into all Chinese fonts (CUV & CNV)',
                  'Контекстный пиньинь со значками тонов встроен прямо во все китайские шрифты (CUV и CNV)',
                  '为和合本与新译本的所有中文字体内置带声调拼音'
                )}
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.showChinesePinyin}
              onChange={(e) => updateSettings({showChinesePinyin: e.target.checked})}
              className="w-5 h-5 accent-[#2D6A4F] cursor-pointer"
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B766C] dark:text-[#98A69C]">
            <span>
              {L(
                'Want Pinyin baked into text when pasting on Windows or Mac (Word, Pages, Notes)?',
                'Для Windows и MacBook (Word, Pages, Заметки) можно установить шрифт с пиньинем:',
                '若要在 Windows / MacBook（Word、Pages、备忘录）粘贴时显示内置拼音字体：'
              )}
            </span>
            <button
              type="button"
              onClick={async () => {
                const res = await downloadSlovoPinyinFont('/fonts/TheWordSlovo.ttf?v=8&download=1');
                if (!res.ok) {
                  notify(L(
                    `Font download failed: ${res.error ?? 'unknown'}`,
                    `Ошибка загрузки шрифта: ${res.error ?? 'неизвестно'}`,
                    `字体下载失败: ${res.error ?? '未知错误'}`,
                  ));
                }
              }}
              className="font-semibold text-[#2D6A4F] dark:text-[#66BA93] hover:underline cursor-pointer"
            >
              {L('Download TheWordSlovo.ttf', 'Скачать TheWordSlovo (.ttf)', '下载 TheWordSlovo (.ttf)')}
            </button>
          </div>
        </div>
      </section>

      {/* Google — Russian Voice (Clean & Minimal) */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#D98A2B] dark:text-[#E7AD56]" />
            <div>
              <h2 className="font-serif text-lg font-bold">{t('settings.voiceTitle')}</h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {t('settings.voiceUnlimited')}
              </p>
            </div>
          </div>
          <button type="button" onClick={handleTestVoice} className="btn-secondary text-xs py-1.5 px-3">
            <Volume2 className="w-3.5 h-3.5" />
            <span>{t('settings.testVoice')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <label className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="font-semibold">{L('Reading Speed', 'Скорость чтения', '朗读语速')}</span>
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
              <span className="font-semibold block">{L('Voice', 'Голос', '语音选择')}</span>
              <select
                value={settings.ttsVoiceName}
                onChange={(e) => updateSettings({ttsVoiceName: e.target.value})}
                className="w-full px-3 py-2 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-xs"
              >
                <option value="">Google — Русский ({L('Auto', 'Авто', '自动')})</option>
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </section>

      {/* Ambient Soundscapes */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Music className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
          <div>
            <h2 className="font-serif text-lg font-bold">{L('Ambient Audio', 'Фоновые звуки', '背景环境音')}</h2>
            <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
              {L('Calm background soundscapes for reading', 'Спокойные звуки для чтения и размышления', '适合阅读与灵修的柔和背景音')}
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
              <span className="font-semibold">{L('Volume', 'Громкость', '音量')}</span>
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

      {/* Daily XP Goal & Reminder */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-sm">{t('settings.dailyXpGoal')}</div>
            <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
              {L('Daily study pace', 'Ежедневный ритм изучения', '每日学习节奏目标')}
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

        <div className="pt-4 border-t border-[#EFE7D4] dark:border-[#25312A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Bell className="w-4 h-4 text-[#D98A2B] mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold text-sm">{L('Daily Study Reminder', 'Ежедневное напоминание', '每日学习提醒')}</div>
              <div className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                {L('Shows an in-app banner at your chosen hour', 'Спокойное напоминание в выбранное время', '在设定时间显示温和提醒')}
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
              {settings.reminderEnabled ? t('bible.on') : t('bible.off')}
            </button>
            <input
              id="daily-reminder-time"
              type="time"
              value={settings.reminderTime}
              disabled={!settings.reminderEnabled}
              onChange={(e) => updateSettings({reminderTime: e.target.value})}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold tabular-nums bg-[#FAF7EE] dark:bg-[#19231E] border border-[#DFD4BC] dark:border-[#2E3C34] disabled:opacity-50"
            />
          </div>
        </div>

        {!isInstalled && isInstallable && (
          <div className="pt-4 border-t border-[#EFE7D4] dark:border-[#25312A] flex items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-sm">{t('nav.installApp')}</div>
            </div>
            <button type="button" onClick={install} className="btn-primary text-xs py-2 px-4">
              <Download className="w-4 h-4" />
              <span>{t('nav.installApp')}</span>
            </button>
          </div>
        )}
      </section>

      {/* About & Reset */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#2D6A4F] dark:text-[#66BA93]" />
          <h2 className="font-serif text-base font-bold">{L('About SLOVO', 'О приложении SLOVO', '关于 SLOVO')}</h2>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-1 text-xs text-[#5C5449] dark:text-[#B1BDB4]">
          <div className="font-semibold text-[#222B24] dark:text-[#F4EFE6] flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-[#D98A2B]" />
            <span>{L('100% Free & Ad-Free Sanctuary', 'Бесплатно и без рекламы', '完全免费 · 无广告')}</span>
          </div>
          <p>
            {L(
              'All courses (A0–C1), parallel Bibles, and Google Russian voice are free without ads.',
              'Все уроки (A0–C1), параллельные переводы Библии и озвучка доступны бесплатно и без рекламы.',
              '所有课程 (A0–C1)、对照圣经与 Google 俄语朗读均免费开放。'
            )}
          </p>
        </div>

        <div className="pt-3 border-t border-[#EFE7D4] dark:border-[#25312A] flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[#6B766C] dark:text-[#98A69C]">
            {L('Need a fresh start on this device?', 'Хотите начать заново на этом устройстве?', '需要重置此设备上的学习进度？')}
          </span>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-3 py-1.5 rounded-xl border border-[#DEB8B3] dark:border-[#5D2E2A] text-[#9A382E] dark:text-[#F09A91] font-semibold hover:bg-[#FBF2F1] dark:hover:bg-[#2A1716] transition cursor-pointer"
            >
              {t('settings.resetProgress')}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="btn-secondary text-xs py-1.5 px-3"
              >
                {L('Cancel', 'Отмена', '取消')}
              </button>
              <button
                type="button"
                onClick={handleResetProgress}
                className="px-3 py-1.5 rounded-xl bg-[#C44536] text-white font-semibold cursor-pointer"
              >
                {L('Confirm Reset', 'Подтвердить сброс', '确认重置')}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Updates Chronicle at the Very Bottom of Settings */}
      <section id="settings-updates" className="pt-2 border-t border-[#E7DEC9] dark:border-[#27332C]">
        <Suspense
          fallback={
            <div className="surface-card p-6">
              <div className="h-5 w-40 rounded-lg skeleton-shimmer" />
            </div>
          }
        >
          <UpdatesChronicleView />
        </Suspense>
      </section>

      {showOfflineModal && (
        <OfflineManagerModal translations={translations} onClose={() => setShowOfflineModal(false)} />
      )}
    </div>
  );
};
