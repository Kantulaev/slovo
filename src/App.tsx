import React, {useEffect} from 'react';
import {Loader2} from 'lucide-react';
import {useApp} from './store/AppContext';
import {AppShell} from './components/layout/AppShell';
import {CoursePathView} from './components/course/CoursePathView';
import {ParallelBibleView} from './components/reader/ParallelBibleView';
import {GameHubView} from './components/games/GameHubView';
import {FriendsView} from './components/friends/FriendsView';
import {ProfileView} from './components/profile/ProfileView';
import {SettingsView} from './components/settings/SettingsView';
import {AppTab} from './types';

export default function App() {
  const {ready, activeTab, setActiveTab} = useApp();

  // Optional ?tab=course|reader|games|friends|profile|settings deep-link support
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as AppTab | null;
    if (tabParam && ['course', 'reader', 'games', 'friends', 'profile', 'settings'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [setActiveTab]);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCF9F2] dark:bg-[#121614] text-[#222B24] dark:text-[#F4EFE6]">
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
      {activeTab === 'reader' && <ParallelBibleView />}
      {activeTab === 'games' && <GameHubView />}
      {activeTab === 'friends' && <FriendsView />}
      {activeTab === 'profile' && <ProfileView />}
      {activeTab === 'settings' && <SettingsView />}
    </AppShell>
  );
}
