import React from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {Coins, Crown, Sparkles, X} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {BiblicalAvatar} from '../avatar/BiblicalAvatar';
import {playTapSound} from '../../utils/soundEffects';
import {pickL} from '../../utils/i18n';
import {getAvatarItemName, getRankTitle, RANKS} from '../../data/progression';

export const LevelUpModal: React.FC = () => {
  const {levelUpEvent, dismissLevelUpEvent, profile, settings, setActiveTab} = useApp();
  const lang = settings.uiLang;
  const L = (en: string, ru: string, zh: string) => pickL(lang, en, ru, zh);

  return (
    <AnimatePresence>
      {levelUpEvent && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={dismissLevelUpEvent}
          role="dialog"
          aria-modal="true"
          aria-label="Level Up Celebration"
        >
          <motion.div
            initial={{scale: 0.82, y: 24, opacity: 0}}
            animate={{scale: 1, y: 0, opacity: 1}}
            exit={{scale: 0.9, y: 16, opacity: 0}}
            transition={{type: 'spring', stiffness: 360, damping: 24}}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#FFFDF8] dark:bg-[#171E1A] rounded-3xl border-2 border-[#D98A2B] p-6 shadow-2xl text-center space-y-5 relative overflow-hidden"
          >
            <button
              type="button"
              onClick={dismissLevelUpEvent}
              aria-label={L('Close', 'Закрыть', '关闭')}
              className="absolute top-4 right-4 p-1.5 rounded-xl hover:bg-[#F3ECD9] dark:hover:bg-[#222C26] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col items-center gap-3 pt-1">
              <motion.div
                animate={{rotate: [0, -6, 6, 0], scale: [1, 1.07, 1]}}
                transition={{duration: 1.6, repeat: Infinity, ease: 'easeInOut'}}
                className="relative"
              >
                <BiblicalAvatar config={profile.avatar} size={108} />
                <span className="absolute -bottom-1 -right-2 px-2.5 py-0.5 rounded-full bg-[#D98A2B] text-white text-xs font-extrabold shadow-md flex items-center gap-1">
                  <Crown className="w-3.5 h-3.5" />
                  {L('Lvl', 'Ур.', '级')} {levelUpEvent.level}
                </span>
              </motion.div>

              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D98A2B]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{L('Level Up!', 'Новый уровень!', '升级了！')}</span>
                </div>
                <h2 className="font-serif text-2xl font-bold text-[#222B24] dark:text-[#F4EFE6]">
                  {L('Level', 'Уровень', '等级')} {levelUpEvent.level}
                </h2>
                <div className="text-sm font-bold" style={{color: levelUpEvent.rankColor}}>
                  {L('Rank', 'Ранг', '称号')}:{' '}
                  {(() => {
                    const matchedRank = RANKS.find((r) => r.titleEn === levelUpEvent.rankTitleEn);
                    return matchedRank
                      ? getRankTitle(matchedRank, lang)
                      : lang === 'ru'
                        ? levelUpEvent.rankTitleRu
                        : levelUpEvent.rankTitleEn;
                  })()}
                </div>
              </div>
            </div>

            {levelUpEvent.talentsBonus > 0 && (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FDF4E2] dark:bg-[#2B2111] border border-[#E7AD56]/60 text-sm font-bold text-[#B87A24] dark:text-[#F3C86B]">
                <Coins className="w-4 h-4" />
                <span>
                  +{levelUpEvent.talentsBonus} {L('Talents', 'Талантов', '金币')}
                </span>
              </div>
            )}

            {levelUpEvent.newlyUnlocked.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-[#FCF9F2] dark:bg-[#131915] border border-[#E7DEC9] dark:border-[#2C3A32] space-y-2 text-left">
                <div className="text-xs font-bold text-[#2D6A4F] dark:text-[#66BA93]">
                  {L('New Hero Studio Gifts:', 'Новые награды в Студии Героя:', '解锁新英雄装扮：')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {levelUpEvent.newlyUnlocked.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FFFDF8] dark:bg-[#1C2620] border border-[#E7DEC9] dark:border-[#2C3A32] text-xs font-semibold"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{backgroundColor: item.colorPrimary}}
                      />
                      {getAvatarItemName(item, lang)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  dismissLevelUpEvent();
                  setActiveTab('profile');
                }}
                className="btn-secondary text-xs py-2.5"
              >
                {L('Hero Studio', 'Студия Героя', '英雄工作室')}
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  dismissLevelUpEvent();
                }}
                className="btn-primary text-xs py-2.5"
              >
                {L('Continue', 'Продолжить', '继续')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
