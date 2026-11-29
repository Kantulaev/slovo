import React, {useMemo, useState} from 'react';
import {Check, Copy, Flame, Trophy, UserCheck, UserPlus, UserX} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {getLevelInfo} from '../../data/progression';
import {BiblicalAvatar} from '../avatar/BiblicalAvatar';

export const FriendsView: React.FC = () => {
  const {profile, friends, sendFriendRequest, acceptFriend, removeFriend, notify} = useApp();
  const [codeInput, setCodeInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);

  const incoming = useMemo(() => friends.filter((f) => f.status === 'incoming'), [friends]);
  const outgoing = useMemo(() => friends.filter((f) => f.status === 'outgoing'), [friends]);
  const accepted = useMemo(() => friends.filter((f) => f.status === 'accepted'), [friends]);

  const leaderboard = useMemo(() => {
    const selfRow = {
      uid: profile.uid,
      displayName: `${profile.displayName} (Вы)`,
      xp: profile.xp,
      streak: profile.streak,
      avatar: profile.avatar,
      isSelf: true,
    };
    const peerRows = accepted.map((f) => ({
      uid: f.uid,
      displayName: f.displayName,
      xp: f.xp,
      streak: f.streak,
      avatar: f.avatar,
      isSelf: false,
    }));
    return [selfRow, ...peerRows].sort((a, b) => b.xp - a.xp);
  }, [profile, accepted]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(profile.friendCode);
      setCopied(true);
      notify('Код дружбы скопирован', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify(profile.friendCode, 'info');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setSending(true);
    await sendFriendRequest(codeInput);
    setCodeInput('');
    setSending(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">Друзья и соревнование</h1>
        <p className="text-sm text-[#596460] dark:text-[#98A6A1] mt-1">
          Обменивайтесь кодом дружбы, поддерживайте серии занятий и соревнуйтесь по XP в таблице лидеров.
        </p>
      </div>

      {/* Friend Code + Add Friend Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="surface-card p-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#596460] dark:text-[#98A6A1]">
            Ваш уникальный код дружбы
          </div>
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F8F7F4] dark:bg-[#131A1E] border border-[#E5E2DA] dark:border-[#26323A]">
            <span className="font-mono text-base font-bold tracking-wider text-[#145F57] dark:text-[#34B3A0]">
              {profile.friendCode}
            </span>
            <button type="button" onClick={handleCopyCode} className="btn-secondary text-xs py-1.5 px-3">
              {copied ? <Check className="w-3.5 h-3.5 text-[#145F57]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Скопировано' : 'Копировать'}</span>
            </button>
          </div>
          <p className="text-xs text-[#596460] dark:text-[#98A6A1]">
            {profile.isGuest
              ? 'В гостевом режиме доступны учебные спутники. Войдите через Google в Профиле для облачного поиска друзей.'
              : 'Ваш публичный профиль доступен друзьям по этому коду без раскрытия личной почты.'}
          </p>
        </section>

        <section className="surface-card p-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#596460] dark:text-[#98A6A1]">
            Добавить друга по коду
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="SLOVO-XXXX-XXXX"
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#D8D4C9] dark:border-[#2D3B44] bg-white dark:bg-[#131A1E] font-mono text-sm uppercase focus:outline-none focus:border-[#145F57]"
            />
            <button type="submit" disabled={sending} className="btn-primary text-xs py-2.5 px-4">
              <UserPlus className="w-4 h-4" />
              <span>Пригласить</span>
            </button>
          </form>
          <p className="text-xs text-[#596460] dark:text-[#98A6A1]">
            Попробуйте пригласить друга по его коду или примите входящую заявку ниже.
          </p>
        </section>
      </div>

      {/* Incoming & Outgoing Requests */}
      {(incoming.length > 0 || outgoing.length > 0) && (
        <section className="surface-card p-5 space-y-4">
          <h2 className="font-serif text-lg font-bold">Заявки в друзья</h2>
          <div className="space-y-2.5">
            {incoming.map((f) => {
              const info = getLevelInfo(f.xp);
              return (
                <div
                  key={f.uid}
                  className="p-3 rounded-xl border border-[#E5E2DA] dark:border-[#26323A] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <BiblicalAvatar config={f.avatar} size={42} />
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{f.displayName}</div>
                      <div className="text-xs text-[#596460] dark:text-[#98A6A1] tabular-nums">
                        Входящая заявка · Ур. {info.level} · {f.xp} XP
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => acceptFriend(f.uid)}
                      className="btn-primary text-xs py-1.5 px-3"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Принять</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFriend(f.uid)}
                      className="btn-secondary text-xs py-1.5 px-3"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      <span>Отклонить</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {outgoing.map((f) => (
              <div
                key={f.uid}
                className="p-3 rounded-xl border border-[#E5E2DA] dark:border-[#26323A] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BiblicalAvatar config={f.avatar} size={42} />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{f.displayName}</div>
                    <div className="text-xs text-[#596460] dark:text-[#98A6A1] font-mono">
                      Исходящая · {f.friendCode}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {f.isDemo && (
                    <button
                      type="button"
                      onClick={() => acceptFriend(f.uid)}
                      className="btn-secondary text-xs py-1.5 px-3"
                    >
                      Подтвердить (демо)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeFriend(f.uid)}
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    Отменить
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Friends Leaderboard */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#B87A24] dark:text-[#E3AD54]" />
            <h2 className="font-serif text-lg font-bold">Таблица лидеров</h2>
          </div>
          <span className="text-xs text-[#596460] dark:text-[#98A6A1] tabular-nums">
            Участников: {leaderboard.length}
          </span>
        </div>

        <div className="divide-y divide-[#EFECE5] dark:divide-[#243038]">
          {leaderboard.map((row, idx) => {
            const info = getLevelInfo(row.xp);
            const medalColor =
              idx === 0
                ? 'text-[#B87A24] dark:text-[#E3AD54]'
                : idx === 1
                ? 'text-[#6A7672] dark:text-[#B4C0BC]'
                : idx === 2
                ? 'text-[#9A5B37] dark:text-[#D5936A]'
                : 'text-[#7D8783]';

            return (
              <div
                key={row.uid}
                className={`py-3.5 px-2.5 flex items-center justify-between gap-3 rounded-xl ${
                  row.isSelf ? 'bg-[#EAF5F2]/60 dark:bg-[#122925]/60' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-6 text-center font-mono font-bold text-sm tabular-nums ${medalColor}`}>
                    {idx + 1}
                  </span>
                  <BiblicalAvatar config={row.avatar} size={44} />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{row.displayName}</div>
                    <div className="text-xs text-[#596460] dark:text-[#98A6A1] truncate">
                      Ур. {info.level} · {info.rank.titleRu}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs font-semibold tabular-nums shrink-0">
                  <span className="flex items-center gap-1 text-[#B87A24] dark:text-[#E3AD54]">
                    <Flame className="w-3.5 h-3.5" />
                    {row.streak}
                  </span>
                  <span className="text-sm font-bold text-[#145F57] dark:text-[#34B3A0]">{row.xp} XP</span>
                  {!row.isSelf && (
                    <button
                      type="button"
                      onClick={() => removeFriend(row.uid)}
                      className="text-[#7D8783] hover:text-[#9A382E] p-1 cursor-pointer"
                      title="Удалить из друзей"
                      aria-label="Удалить из друзей"
                    >
                      <UserX className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
