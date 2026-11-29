import React, {Suspense, lazy, useEffect} from 'react';
import {Loader2} from 'lucide-react';
import {useApp} from './store/AppContext';
import {AppShell} from './components/layout/AppShell';
import {CoursePathView} from './components/course/CoursePathView';
import {AppTab} from './types';

// Code-split secondary views so First Contentful Paint on the Learn path is instantaneous
const ParallelBibleView = lazy(() =>
  import('./components/reader/ParallelBibleView').then((m) => ({default: m.ParallelBibleView}))
);
const GameHubView = lazy(() =>
  import('./components/games/GameHubView').then((m) => ({default: m.GameHubView}))
);
const FriendsView = lazy(() =>
  import('./components/friends/FriendsView').then((m) => ({default: m.FriendsView}))
);
const ProfileView = lazy(() =>
  import('./components/profile/ProfileView').then((m) => ({default: m.ProfileView}))
);
const SettingsView = lazy(() =>
  import('./components/settings/SettingsView').then((m) => ({default: m.SettingsView}))
);

const TabFallback: React.FC = () => (
  <div className="min-h-[45dvh] flex items-center justify-center">
    <div className="flex items-center gap-2.5 text-sm text-[#6B766C] dark:text-[#98A69C]">
      <Loader2 className="w-5 h-5 animate-spin text-[#2D6A4F] dark:text-[#66BA93]" />
      <span>Loading...</span>
    </div>
  </div>
);

export default function App() {
  const {ready, activeTab, setActiveTab, joinReadingCircle} = useApp();

  // Optional ?tab=course|reader|games|friends|profile|settings and ?circle=CODE deep-link support
  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as AppTab | null;
    if (tabParam && ['course', 'reader', 'games', 'friends', 'profile', 'settings'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
    const circleCode = params.get('circle');
    if (circleCode && circleCode.trim().length >= 4) {
      joinReadingCircle(circleCode);
      setActiveTab('friends');
      params.delete('circle');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [ready, setActiveTab]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#FCF9F2] dark:bg-[#121614] text-[#222B24] dark:text-[#F4EFE6]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#2D6A4F] dark:text-[#66BA93]" />
          <p className="text-sm text-[#6B766C] dark:text-[#98A69C]">Opening SLOVO...</p>
        </div>
      </div>
    );
  }

  return (
    <AppShell>
      {activeTab === 'course' && <CoursePathView />}
      <Suspense fallback={<TabFallback />}>
        {activeTab === 'reader' && <ParallelBibleView />}
        {activeTab === 'games' && <GameHubView />}
        {activeTab === 'friends' && <FriendsView />}
        {activeTab === 'profile' && <ProfileView />}
        {activeTab === 'settings' && <SettingsView />}
      </Suspense>
    </AppShell>
  );
}
