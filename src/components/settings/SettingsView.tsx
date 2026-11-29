import React, {useEffect, useState} from 'react';
import {Download, Globe, Moon, Sparkles, Sun, Volume2} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {BollsTranslationMeta, UILanguage} from '../../types';
import {FALLBACK_TRANSLATIONS, fetchBollsTranslations} from '../../services/bollsApi';
import {getRussianVoices, speakRussian} from '../../services/speechService';
import {usePWAInstall} from '../../hooks/usePWAInstall';

const UI_LANGUAGES: Array<{code: UILanguage; label: string}> = [
  {code: 'ru', label: 'Русский'},
  {code: 'en', label: 'English'},
  {code: 'es', label: 'Español'},
  {code: 'ar', label: 'العربية (RTL)'},
];

const GEMINI_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;
const DAILY_GOALS = [30, 50, 100, 150];

export const SettingsView: React.FC = () => {
  const {settings, updateSettings, notify} = useApp();
  const [translations, setTranslations] = useState<BollsTranslationMeta[]>(FALLBACK_TRANSLATIONS);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const {isInstallable, isInstalled, install} = usePWAInstall();

  useEffect(() => {
    fetchBollsTranslations().then((list) => {
      if (list.length > 0) setTranslations(list);
    });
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
    const engineUsed = await speakRussian('В начале было Слово, и Слово было с Богом.', {
      engine: settings.ttsEngine,
      geminiVoice: settings.geminiVoice,
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
    });
    notify(
      engineUsed === 'gemini'
        ? `Озвучено через Gemini TTS (${settings.geminiVoice})`
        : 'Озвучено через системный Web Speech API',
      'info'
    );
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">Настройки и среда обучения</h1>
        <p className="text-sm text-[#596460] dark:text-[#98A6A1] mt-1">
          Настройте переводы Библии, русскую озвучку Gemini / Web Speech, тему оформления и цель дня.
        </p>
      </div>

      {/* Theme & Interface Language */}
      <section className="surface-card p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-sm">Тема оформления</div>
            <div className="text-xs text-[#596460] dark:text-[#98A6A1]">
              Светлый пергамент днём или спокойный графит вечером
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => updateSettings({theme: 'light'})}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                settings.theme === 'light'
                  ? 'bg-[#145F57] text-white border-transparent'
                  : 'border-[#D8D4C9] dark:border-[#2D3B44]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Светлая</span>
            </button>
            <button
              type="button"
              onClick={() => updateSettings({theme: 'dark'})}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                settings.theme === 'dark'
                  ? 'bg-[#238D7E] text-white border-transparent'
                  : 'border-[#D8D4C9] dark:border-[#2D3B44]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Тёмная</span>
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EFECE5] dark:border-[#243038] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#145F57] dark:text-[#34B3A0]" />
            <div>
              <div className="font-semibold text-sm">Язык интерфейса</div>
              <div className="text-xs text-[#596460] dark:text-[#98A6A1]">
                Включая поддержку RTL для арабского языка
              </div>
            </div>
          </div>
          <select
            value={settings.uiLang}
            onChange={(e) => updateSettings({uiLang: e.target.value as UILanguage})}
            className="px-3 py-2 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E] text-sm"
          >
            {UI_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Default Bible Translations */}
      <section className="surface-card p-5 space-y-4">
        <h2 className="font-serif text-lg font-bold">Переводы Библии по умолчанию</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="font-semibold block">Изучаемый русский перевод (по умолчанию BTI)</span>
            <select
              value={settings.ruTranslation}
              onChange={(e) => updateSettings({ruTranslation: e.target.value})}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E] text-sm"
            >
              {ruList.map((tr) => (
                <option key={tr.short_name} value={tr.short_name}>
                  {tr.short_name} · {tr.full_name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold block">Параллельный перевод (по умолчанию BSB)</span>
            <select
              value={settings.parallelTranslation}
              onChange={(e) => {
                const found = translations.find((tr) => tr.short_name === e.target.value);
                updateSettings({
                  parallelTranslation: e.target.value,
                  parallelDir: found?.dir === 'rtl' ? 'rtl' : 'ltr',
                });
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E] text-sm"
            >
              {translations.map((tr) => (
                <option key={tr.short_name} value={tr.short_name}>
                  {tr.short_name} · {tr.language} ({tr.full_name.slice(0, 30)})
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex items-center justify-between pt-3 border-t border-[#EFECE5] dark:border-[#243038] cursor-pointer">
          <div>
            <div className="font-semibold text-sm">Показывать знаки ударения в русском тексте</div>
            <div className="text-xs text-[#596460] dark:text-[#98A6A1]">
              Помогает правильно произносить слова (например: «Сло́во», «нача́ле», «любо́вь»)
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.showStressMarks}
            onChange={(e) => updateSettings({showStressMarks: e.target.checked})}
            className="w-5 h-5 accent-[#145F57] cursor-pointer"
          />
        </label>
      </section>

      {/* Speech & Gemini Audio */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#B87A24] dark:text-[#E3AD54]" />
            <h2 className="font-serif text-lg font-bold">Озвучка и произношение (Gemini + Web Speech)</h2>
          </div>
          <button type="button" onClick={handleTestVoice} className="btn-secondary text-xs py-1.5 px-3">
            <Volume2 className="w-3.5 h-3.5" />
            <span>Тест голоса</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="font-semibold block">Движок озвучки</span>
            <select
              value={settings.ttsEngine}
              onChange={(e) => updateSettings({ttsEngine: e.target.value as 'gemini-auto' | 'web-speech'})}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E] text-sm"
            >
              <option value="gemini-auto">Gemini AI TTS (авто + Web Speech офлайн)</option>
              <option value="web-speech">Только системный Web Speech API</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold block">Голос Gemini</span>
            <select
              value={settings.geminiVoice}
              onChange={(e) =>
                updateSettings({geminiVoice: e.target.value as typeof GEMINI_VOICES[number]})
              }
              className="w-full px-3 py-2.5 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E] text-sm"
            >
              {GEMINI_VOICES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <label className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="font-semibold">Скорость чтения</span>
              <span className="tabular-nums font-mono">{settings.ttsRate.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.65}
              max={1.2}
              step={0.05}
              value={settings.ttsRate}
              onChange={(e) => updateSettings({ttsRate: Number(e.target.value)})}
              className="w-full accent-[#145F57]"
            />
          </label>

          {voices.length > 0 && (
            <label className="space-y-1.5 text-xs">
              <span className="font-semibold block">Резервный голос браузера (Web Speech)</span>
              <select
                value={settings.ttsVoiceName}
                onChange={(e) => updateSettings({ttsVoiceName: e.target.value})}
                className="w-full px-3 py-2 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E] text-xs"
              >
                <option value="">Автоматический русский голос</option>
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

      {/* Daily XP Goal & PWA */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-sm">Ежедневная цель XP</div>
            <div className="text-xs text-[#596460] dark:text-[#98A6A1]">
              Поддерживает спокойный и устойчивый ритм занятий
            </div>
          </div>
          <div className="flex items-center gap-2">
            {DAILY_GOALS.map((goal) => (
              <button
                key={goal}
                type="button"
                onClick={() => updateSettings({dailyXpGoal: goal})}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums border cursor-pointer ${
                  settings.dailyXpGoal === goal
                    ? 'bg-[#B87A24] dark:bg-[#E3AD54] text-white dark:text-[#1A1408] border-transparent'
                    : 'border-[#D8D4C9] dark:border-[#2D3B44]'
                }`}
              >
                {goal} XP
              </button>
            ))}
          </div>
        </div>

        {!isInstalled && isInstallable && (
          <div className="pt-4 border-t border-[#EFECE5] dark:border-[#243038] flex items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-sm">Установить как приложение (PWA)</div>
              <div className="text-xs text-[#596460] dark:text-[#98A6A1]">
                Быстрый запуск с рабочего стола и полноценная офлайн-работа
              </div>
            </div>
            <button type="button" onClick={install} className="btn-primary text-xs py-2 px-4">
              <Download className="w-4 h-4" />
              <span>Установить</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
