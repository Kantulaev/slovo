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
      <div className="min-h-screen flex items-center justify-center bg-[#F8F7F4] dark:bg-[#0F1417] text-[#1A201E] dark:text-[#EEF1EE]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#145F57] dark:text-[#34B3A0]" />
          <p className="text-sm text-[#596460] dark:text-[#98A6A1]">Открываем «СЛОВО»...</p>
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
