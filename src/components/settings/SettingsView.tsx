import React, {useEffect, useState} from 'react';
import {
  Bell,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Moon,
  Music,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {AmbientSoundType, BollsTranslationMeta} from '../../types';
import {FALLBACK_TRANSLATIONS, fetchBollsTranslations} from '../../services/bollsApi';
import {getRussianVoices, speakRussian} from '../../services/speechService';
import {getFirebaseCapabilities} from '../../services/firebaseService';
import {usePWAInstall} from '../../hooks/usePWAInstall';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';

const GEMINI_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;
const DAILY_GOALS = [30, 50, 100, 150];
const AMBIENT_OPTIONS: Array<{id: AmbientSoundType; label: string; desc: string}> = [
  {id: 'off', label: 'Quiet', desc: 'Silence'},
  {id: 'harp', label: 'Warm Harp', desc: 'Soft pentatonic plucks'},
  {id: 'rain', label: 'Soft Rain', desc: 'Calm filtered rainfall'},
  {id: 'sanctuary', label: 'Sanctuary', desc: 'Peaceful warm drone'},
];

export const SettingsView: React.FC = () => {
  const {settings, updateSettings, notify} = useApp();
  const [translations, setTranslations] = useState<BollsTranslationMeta[]>(FALLBACK_TRANSLATIONS);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const {isInstallable, isInstalled, install} = usePWAInstall();
  const firebaseInfo = getFirebaseCapabilities();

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
    playTapSound();
    const engineUsed = await speakRussian('В начале было Слово, и Слово было с Богом.', {
      engine: settings.ttsEngine,
      geminiVoice: settings.geminiVoice,
      rate: settings.ttsRate,
      voiceName: settings.ttsVoiceName,
    });
    notify(
      engineUsed === 'gemini'
        ? `Played via Gemini AI Voice (${settings.geminiVoice})`
        : 'Played via built-in browser Web Speech',
      'info'
    );
  };

  const handleCopyDeployCmd = async () => {
    playTapSound();
    try {
      await navigator.clipboard.writeText('npm run deploy:hosting');
      notify('Copied deploy command: npm run deploy:hosting', 'success');
    } catch {
      notify('Run: npm run deploy:hosting', 'info');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">Settings &amp; Study Sanctuary</h1>
        <p className="text-sm text-[#6B766C] dark:text-[#98A69C] mt-1">
          Personalize your Bible translations, Russian audio &amp; sound effects, theme, daily goal, and Firebase services.
        </p>
      </div>

      {/* Appearance & Sound Effects */}
      <section className="surface-card p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-sm">Sanctuary Theme</div>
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
              <span>Light</span>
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
              <span>Dark</span>
            </button>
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
        <h2 className="font-serif text-lg font-bold">Default Bible Translations</h2>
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

      {/* Speech & Gemini Audio */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#D98A2B] dark:text-[#E7AD56]" />
            <h2 className="font-serif text-lg font-bold">Russian Voice &amp; Pronunciation (Gemini + Web Speech)</h2>
          </div>
          <button type="button" onClick={handleTestVoice} className="btn-secondary text-xs py-1.5 px-3">
            <Volume2 className="w-3.5 h-3.5" />
            <span>Test Voice</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="font-semibold block">Speech Engine</span>
            <select
              value={settings.ttsEngine}
              onChange={(e) => updateSettings({ttsEngine: e.target.value as 'gemini-auto' | 'web-speech'})}
              className="w-full px-3 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-sm"
            >
              <option value="gemini-auto">Gemini AI Voice (Auto + Web Speech offline)</option>
              <option value="web-speech">Browser Web Speech API only</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold block">Gemini Voice Character</span>
            <select
              value={settings.geminiVoice}
              onChange={(e) =>
                updateSettings({geminiVoice: e.target.value as (typeof GEMINI_VOICES)[number]})
              }
              className="w-full px-3 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] text-sm"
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
      </section>

      {/* Free Firebase Services & Web Hosting */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Cloud className="w-5 h-5 text-[#2D6A4F] dark:text-[#66BA93]" />
          <h2 className="font-serif text-lg font-bold">Firebase Free Services &amp; Web Hosting</h2>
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
              label: 'Firebase Hosting (Spark Free Tier)',
              active: true,
              desc: 'Configured in firebase.json & .firebaserc',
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

        <div className="p-3.5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5 min-w-0">
            <div className="font-semibold text-[#222B24] dark:text-[#F4EFE6]">Firebase Hosting Target URL</div>
            <a
              href={firebaseInfo.hostingUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[#2D6A4F] dark:text-[#66BA93] hover:underline inline-flex items-center gap-1 break-all"
            >
              <span>{firebaseInfo.hostingUrl}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>
          <button type="button" onClick={handleCopyDeployCmd} className="btn-secondary text-xs py-1.5 px-3 shrink-0">
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Deploy Command</span>
          </button>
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
    </div>
  );
};
