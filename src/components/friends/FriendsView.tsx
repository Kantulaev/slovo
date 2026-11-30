import React, {useMemo, useState} from 'react';
import {
  Check,
  Copy,
  Flame,
  HeartHandshake,
  Plus,
  Share2,
  Sparkles,
  Trophy,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import {useApp} from '../../store/AppContext';
import {getLevelInfo} from '../../data/progression';
import {BiblicalAvatar} from '../avatar/BiblicalAvatar';
import {EncouragementType} from '../../types';
import {playCorrectSound, playTapSound} from '../../utils/soundEffects';

const ENCOURAGEMENT_ACTIONS: Array<{type: EncouragementType; label: string}> = [
  {type: 'praying', label: 'Praying'},
  {type: 'keep_going', label: 'Keep going!'},
  {type: 'amen', label: 'Amen!'},
];

const ENCOURAGEMENT_TEXT: Record<EncouragementType, string> = {
  praying: 'Praying for you',
  keep_going: 'Keep going!',
  amen: 'Amen!',
};

export const FriendsView: React.FC = () => {
  const {
    profile,
    friends,
    circles,
    sendFriendRequest,
    acceptFriend,
    removeFriend,
    createReadingCircle,
    joinReadingCircle,
    logCircleProgress,
    sendCircleEncouragement,
    sendFriendEncouragement,
    notify,
  } = useApp();

  const [codeInput, setCodeInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);

  const [circleName, setCircleName] = useState('');
  const [circleTheme, setCircleTheme] = useState('');
  const [circleJoinCode, setCircleJoinCode] = useState('');
  const [showCreateCircle, setShowCreateCircle] = useState(false);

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

  const handleCopyCircleLink = async (inviteCode: string) => {
    playTapSound();
    const url = `${window.location.origin}${window.location.pathname}?circle=${encodeURIComponent(inviteCode)}`;
    try {
      await navigator.clipboard.writeText(url);
      notify(`Invite link copied (Code: ${inviteCode})`, 'success');
    } catch {
      notify(`Share code: ${inviteCode}`, 'info');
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

  const handleCreateCircle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!circleName.trim()) return;
    playCorrectSound();
    createReadingCircle(circleName, circleTheme || 'Daily Gospel Reading');
    setCircleName('');
    setCircleTheme('');
    setShowCreateCircle(false);
  };

  const handleJoinCircle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!circleJoinCode.trim()) return;
    playTapSound();
    if (joinReadingCircle(circleJoinCode)) {
      setCircleJoinCode('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">Fellowship &amp; Reading Circles</h1>
        <p className="text-sm text-[#6B766C] dark:text-[#98A69C] mt-1">
          Walk through Russian Scripture together — share Reading Circles, send warm encouragements, and celebrate faithful streaks.
        </p>
      </div>

      {/* Fellowship Reading Circles */}
      <section className="surface-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#2D6A4F] dark:text-[#66BA93]" />
            <div>
              <h2 className="font-serif text-lg font-bold">Fellowship Reading Circles</h2>
              <p className="text-xs text-[#6B766C] dark:text-[#98A69C]">
                Cozy small groups sharing weekly Scripture goals without pressure
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleJoinCircle} className="flex items-center gap-1.5">
              <input
                type="text"
                value={circleJoinCode}
                onChange={(e) => setCircleJoinCode(e.target.value)}
                placeholder="Code (PSALM-23)"
                className="px-3 py-1.5 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#151C18] font-mono text-xs uppercase w-40"
              />
              <button type="submit" className="btn-secondary text-xs py-1.5 px-3">
                Join
              </button>
            </form>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowCreateCircle((v) => !v);
              }}
              className="btn-primary text-xs py-1.5 px-3"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Circle</span>
            </button>
          </div>
        </div>

        {showCreateCircle && (
          <form
            onSubmit={handleCreateCircle}
            className="p-4 rounded-2xl bg-[#FCF9F2] dark:bg-[#141A17] border border-[#E7DEC9] dark:border-[#2C3A32] grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <label className="text-xs space-y-1">
              <span className="font-semibold block">Circle Name</span>
              <input
                type="text"
                value={circleName}
                onChange={(e) => setCircleName(e.target.value)}
                placeholder="e.g. Evening Gospel Group"
                className="w-full px-3 py-2 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#1A201D] text-sm"
                required
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold block">Reading Theme</span>
              <input
                type="text"
                value={circleTheme}
                onChange={(e) => setCircleTheme(e.target.value)}
                placeholder="e.g. Psalms & Gospel of John"
                className="w-full px-3 py-2 rounded-xl border border-[#DFD4BC] dark:border-[#2E3C34] bg-[#FFFDF8] dark:bg-[#1A201D] text-sm"
              />
            </label>
            <button type="submit" className="btn-primary text-xs py-2.5">
              Create Reading Circle
            </button>
          </form>
        )}

        <div className="space-y-4">
          {circles.map((circle) => {
            const totalWeeklyVerses = circle.members.reduce((sum, m) => sum + m.weeklyVerses, 0);
            const pct = Math.min(100, Math.round((totalWeeklyVerses / Math.max(1, circle.weeklyVerseGoal)) * 100));

            return (
              <div
                key={circle.id}
                className="p-4 rounded-2xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FCF9F2]/75 dark:bg-[#141A17]/75 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-serif text-base font-bold">{circle.name}</h3>
                      <span className="text-[11px] font-mono font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                        Code: {circle.inviteCode}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B766C] dark:text-[#98A69C] mt-0.5">
                      {circle.focusTheme} · {circle.members.length} readers
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playCorrectSound();
                        logCircleProgress(circle.id);
                      }}
                      className="btn-primary text-xs py-1.5 px-3"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Log +1 Verse Read</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyCircleLink(circle.inviteCode)}
                      className="btn-secondary text-xs py-1.5 px-3"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Copy Invite Link</span>
                    </button>
                  </div>
                </div>

                {/* Shared Gentle Weekly Goal Progress */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#2D6A4F] dark:text-[#66BA93]">
                      Shared Weekly Scripture Goal
                    </span>
                    <span className="tabular-nums font-semibold">
                      {totalWeeklyVerses} / {circle.weeklyVerseGoal} lessons &amp; verses ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#EAE1CE] dark:bg-[#243029] overflow-hidden">
                    <div
                      className="h-full bg-[#2D6A4F] dark:bg-[#49A078] rounded-full transition-all duration-300"
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>

                {/* Members & Warm 1-Click Encouragements */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {circle.members.map((m) => (
                    <div
                      key={m.uid}
                      className="p-3 rounded-xl border border-[#E7DEC9] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A201D] flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold text-sm truncate">
                          {m.displayName} {m.uid === 'self' ? '(You)' : ''}
                        </div>
                        <div className="text-xs text-[#6B766C] dark:text-[#98A69C] tabular-nums shrink-0">
                          {m.weeklyVerses} this week · {m.encouragementsReceived} blessings
                        </div>
                      </div>
                      {m.uid !== 'self' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ENCOURAGEMENT_ACTIONS.map((act) => (
                            <button
                              key={act.type}
                              type="button"
                              onClick={() => {
                                playCorrectSound();
                                sendCircleEncouragement(circle.id, m.uid, act.type);
                              }}
                              className="px-2.5 py-1 rounded-lg border border-[#EAE1CE] dark:border-[#2C3630] bg-[#FCF9F2] dark:bg-[#141A17] hover:border-[#D98A2B] text-[11px] font-medium text-[#4F5B52] dark:text-[#CAD4CD] transition cursor-pointer"
                            >
                              {act.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Recent Encouragements Feed */}
                {circle.recentEncouragements.length > 0 && (
                  <div className="pt-2 border-t border-[#EAE1CE] dark:border-[#2C3630] space-y-1">
                    {circle.recentEncouragements.slice(0, 3).map((enc) => (
                      <div
                        key={enc.id}
                        className="flex items-center gap-2 text-xs text-[#5C5449] dark:text-[#B4ACA0]"
                      >
                        <HeartHandshake className="w-3.5 h-3.5 text-[#D98A2B] shrink-0" />
                        <span>
                          <strong>{enc.fromName}</strong> sent{' '}
                          <em className="text-[#2D6A4F] dark:text-[#66BA93]">
                            “{ENCOURAGEMENT_TEXT[enc.type]}”
                          </em>{' '}
                          to <strong>{enc.toName}</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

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

      {/* Friends Leaderboard with 1-Click Warm Encouragements */}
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
                className={`py-3.5 px-2.5 flex flex-wrap items-center justify-between gap-3 rounded-xl ${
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

                <div className="flex items-center gap-3 text-xs font-semibold tabular-nums shrink-0">
                  {!row.isSelf && (
                    <button
                      type="button"
                      onClick={() => {
                        playCorrectSound();
                        sendFriendEncouragement(row.displayName, 'praying');
                      }}
                      className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#EAE1CE] dark:border-[#2C3630] bg-[#FCF9F2] dark:bg-[#141A17] hover:border-[#D98A2B] text-[11px] font-medium text-[#5C5449] dark:text-[#B4ACA0] cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-[#D98A2B]" />
                      <span>Bless</span>
                    </button>
                  )}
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
