import React, {useMemo, useState} from 'react';
import {Check, Copy, Flame, Trophy, UserCheck, UserPlus, UserX} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {getLevelInfo} from '../../data/progression';
import {BiblicalAvatar} from '../avatar/BiblicalAvatar';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';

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
      displayName: `${profile.displayName} (You)`,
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
    playTapSound();
    try {
      await navigator.clipboard.writeText(profile.friendCode);
      setCopied(true);
      notify('Friend code copied to clipboard', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify(profile.friendCode, 'info');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    playTapSound();
    setSending(true);
    await sendFriendRequest(codeInput);
    setCodeInput('');
    setSending(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">Fellowship &amp; Leaderboard</h1>
        <p className="text-sm text-[#6B766C] dark:text-[#98A69C] mt-1">
          Share your friend code, encourage one another&apos;s daily streaks, and walk through Scripture together.
        </p>
      </div>

      {/* Friend Code + Add Friend Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="surface-card p-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
            Your Unique Friend Code
          </div>
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F7F1E4] dark:bg-[#151C18] border border-[#E7DEC9] dark:border-[#2C3A32]">
            <span className="font-mono text-base font-bold tracking-wider text-[#2D6A4F] dark:text-[#66BA93]">
              {profile.friendCode}
            </span>
            <button type="button" onClick={handleCopyCode} className="btn-secondary text-xs py-1.5 px-3">
              {copied ? <Check className="w-3.5 h-3.5 text-[#2D6A4F]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
            {profile.isGuest
              ? 'Study companions are ready in guest mode. Sign in with Google on your Profile for real-time Cloud Firestore invitations.'
              : 'Friends can connect with you using this code without ever seeing your email address.'}
          </p>
        </section>

        <section className="surface-card p-5 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#6B766C] dark:text-[#98A69C]">
            Add a Study Partner by Code
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="SLOVO-XXXX-XXXX"
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] font-mono text-sm uppercase focus:outline-none focus:border-[#2D6A4F]"
            />
            <button type="submit" disabled={sending} className="btn-primary text-xs py-2.5 px-4">
              <UserPlus className="w-4 h-4" />
              <span>Invite</span>
            </button>
          </form>
          <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
            Enter a friend&apos;s code above or accept an incoming study request below.
          </p>
        </section>
      </div>

      {/* Incoming & Outgoing Requests */}
      {(incoming.length > 0 || outgoing.length > 0) && (
        <section className="surface-card p-5 space-y-4">
          <h2 className="font-serif text-lg font-bold">Friend Requests</h2>
          <div className="space-y-2.5">
            {incoming.map((f) => {
              const info = getLevelInfo(f.xp);
              return (
                <div
                  key={f.uid}
                  className="p-3 rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <BiblicalAvatar config={f.avatar} size={42} />
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{f.displayName}</div>
                      <div className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
                        Incoming invitation · Lvl {info.level} · {f.xp} XP
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playCorrectSound();
                        acceptFriend(f.uid);
                      }}
                      className="btn-primary text-xs py-1.5 px-3"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        removeFriend(f.uid);
                      }}
                      className="btn-secondary text-xs py-1.5 px-3"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {outgoing.map((f) => (
              <div
                key={f.uid}
                className="p-3 rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BiblicalAvatar config={f.avatar} size={42} />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{f.displayName}</div>
                    <div className="text-xs text-[#6B766C] dark:text-[#98A69C] font-mono">
                      Pending · {f.friendCode}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {f.isDemo && (
                    <button
                      type="button"
                      onClick={() => {
                        playCorrectSound();
                        acceptFriend(f.uid);
                      }}
                      className="btn-secondary text-xs py-1.5 px-3"
                    >
                      Confirm (Sample)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      removeFriend(f.uid);
                    }}
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    Cancel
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
            <Trophy className="w-5 h-5 text-[#D98A2B] dark:text-[#E7AD56]" />
            <h2 className="font-serif text-lg font-bold">Fellowship Leaderboard</h2>
          </div>
          <span className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums">
            Members: {leaderboard.length}
          </span>
        </div>

        <div className="divide-y divide-[#EFE7D4] dark:divide-[#25312A]">
          {leaderboard.map((row, idx) => {
            const info = getLevelInfo(row.xp);
            const medalColor =
              idx === 0
                ? 'text-[#D98A2B] dark:text-[#E7AD56]'
                : idx === 1
                ? 'text-[#6B766C] dark:text-[#B4C0B8]'
                : idx === 2
                ? 'text-[#9A5B37] dark:text-[#D5936A]'
                : 'text-[#7D877E]';

            return (
              <div
                key={row.uid}
                className={`py-3.5 px-2.5 flex items-center justify-between gap-3 rounded-xl ${
                  row.isSelf ? 'bg-[#E9F5EE]/70 dark:bg-[#142A20]/70' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-6 text-center font-mono font-bold text-sm tabular-nums ${medalColor}`}>
                    {idx + 1}
                  </span>
                  <BiblicalAvatar config={row.avatar} size={44} />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{row.displayName}</div>
                    <div className="text-xs text-[#6B766C] dark:text-[#98A69C] truncate">
                      Lvl {info.level} · {info.rank.titleEn}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs font-semibold tabular-nums shrink-0">
                  <span className="flex items-center gap-1 text-[#C7791C] dark:text-[#E7AD56]">
                    <Flame className="w-3.5 h-3.5" />
                    {row.streak}
                  </span>
                  <span className="text-sm font-bold text-[#2D6A4F] dark:text-[#66BA93]">{row.xp} XP</span>
                  {!row.isSelf && (
                    <button
                      type="button"
                      onClick={() => removeFriend(row.uid)}
                      className="text-[#7D877E] hover:text-[#9A382E] p-1 cursor-pointer"
                      title="Remove friend"
                      aria-label="Remove friend"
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
