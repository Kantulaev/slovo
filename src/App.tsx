import React, {Suspense, lazy, useEffect} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {Loader2} from 'lucide-react';
import {useApp} from './store/AppContext';
import {AppShell} from './components/layout/AppShell';
import {ErrorBoundary} from './components/common/ErrorBoundary';
import {CoursePathView} from './components/course/CoursePathView';
import {AppTab} from './types';

// Code-split secondary views so First Contentful Paint on the Learn path is instantaneous
const ParallelBibleView = lazy(() =>
  import('./components/reader/ParallelBibleView').then((m) => ({default: m.ParallelBibleView}))
);
const BibleMapView = lazy(() =>
  import('./components/map/BibleMapView').then((m) => ({default: m.BibleMapView}))
);
const GameHubView = lazy(() =>
  import('./components/games/GameHubView').then((m) => ({default: m.GameHubView}))
);
const ProfileView = lazy(() =>
  import('./components/profile/ProfileView').then((m) => ({default: m.ProfileView}))
);

const TabFallback: React.FC = () => (
  <div className="space-y-4 py-4">
    <div className="h-9 w-64 rounded-xl skeleton-shimmer" />
    <div className="surface-card p-6 space-y-3">
      <div className="h-4 w-3/4 rounded-lg skeleton-shimmer" />
      <div className="h-4 w-1/2 rounded-lg skeleton-shimmer" />
      <div className="h-24 w-full rounded-xl skeleton-shimmer" />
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
    if (tabParam && ['course', 'reader', 'map', 'games', 'friends', 'profile', 'settings'].includes(tabParam)) {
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

  // Gently reset scroll position when switching top-level views
  useEffect(() => {
    if (ready) {
      window.scrollTo({top: 0, behavior: 'smooth'});
    }
  }, [activeTab, ready]);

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
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          initial={{opacity: 0, y: 6}}
          animate={{opacity: 1, y: 0}}
          exit={{opacity: 0, y: -4}}
          transition={{duration: 0.16, ease: 'easeOut'}}
        >
          {activeTab === 'course' && (
            <ErrorBoundary name="Learn Path">
              <CoursePathView />
            </ErrorBoundary>
          )}
          <Suspense fallback={<TabFallback />}>
            {activeTab === 'reader' && (
              <ErrorBoundary name="Bible Reader">
                <ParallelBibleView />
              </ErrorBoundary>
            )}
            {activeTab === 'map' && (
              <ErrorBoundary name="Bible Map">
                <BibleMapView />
              </ErrorBoundary>
            )}
            {activeTab === 'games' && (
              <ErrorBoundary name="Brain Gym">
                <GameHubView />
              </ErrorBoundary>
            )}
            {(activeTab === 'profile' || activeTab === 'friends' || activeTab === 'settings') && (
              <ErrorBoundary name="Profile">
                <ProfileView />
              </ErrorBoundary>
            )}
          </Suspense>
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}
