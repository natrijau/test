import { useEffect, useState } from 'react';
import { useStore, type ViewName } from './store/useStore';
import { MobileApp } from './mobile/MobileApp';

function useIsMobile(): boolean {
  const [m, setM] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)');
    const h = (e: MediaQueryListEvent) => setM(e.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);
  return m;
}
import { StudyView } from './views/StudyView';
import { BrowseView } from './views/BrowseView';
import { TodayView } from './views/TodayView';
import { StatsView } from './views/StatsView';
import { SettingsView } from './views/SettingsView';
import { getSettings, updateSettings } from './db/schema';
import { Logo } from './components/Logo';
import { Onboarding } from './components/Onboarding';
import {
  IconHome,
  IconWorkshop,
  IconStats,
  IconSettings,
  IconSun,
  IconMoon,
  IconDeck,
} from './components/Icons';
import { IceDecksView } from './views/IceDecksView';

interface NavItem {
  key: ViewName;
  label: string;
  Icon: (p: { size?: number }) => JSX.Element;
}

const NAV: NavItem[] = [
  { key: 'today', label: "Aujourd'hui", Icon: IconHome },
  { key: 'browse', label: 'Atelier', Icon: IconWorkshop },
  { key: 'icedecks', label: 'IceDecks', Icon: IconDeck },
  { key: 'stats', label: 'Statistiques', Icon: IconStats },
  { key: 'settings', label: 'Réglages', Icon: IconSettings },
];

export default function App() {
  const { view, setView, theme, setTheme } = useStore();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const isMobile = useIsMobile();

  useEffect(() => {
    getSettings().then((s) => {
      setTheme(s.theme);
      if (s.reducedMotion) document.documentElement.dataset.motion = 'reduced';
      else delete document.documentElement.dataset.motion;
      if (!s.onboardingComplete) setShowOnboarding(true);
    });
  }, [setTheme]);

  if (isMobile) return <MobileApp />;

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    updateSettings({ theme: next });
  };

  const closeOnboarding = async () => {
    await updateSettings({ onboardingComplete: true });
    setShowOnboarding(false);
  };

  return (
    <div className="app">
      <div className="aurora-bg" aria-hidden="true">
        <div className="blob blob-rose" />
        <div className="blob blob-teal" />
        <div className="blob blob-violet" />
        <div className="blob blob-gold" />
      </div>
      <header className="topbar">
        <div
          className="brand"
          onClick={() => setView('today')}
          style={{ cursor: 'pointer' }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setView('today')}
        >
          <Logo size={24} />
        </div>
        <nav aria-label="Navigation principale">
          {NAV.map((n) => (
            <button
              key={n.key}
              className={view === n.key ? 'active' : ''}
              onClick={() => setView(n.key)}
              aria-current={view === n.key ? 'page' : undefined}
            >
              <n.Icon size={15} />
              <span>{n.label}</span>
            </button>
          ))}
        </nav>
        <div className="spacer" />
        <button
          className="icon"
          onClick={toggleTheme}
          aria-label={theme === 'light' ? 'Passer en thème sombre' : 'Passer en thème clair'}
          title={theme === 'light' ? 'Thème sombre' : 'Thème clair'}
        >
          {theme === 'light' ? <IconMoon size={16} /> : <IconSun size={16} />}
        </button>
      </header>
      <main className="main">
        {view === 'today' && <TodayView />}
        {view === 'study' && <StudyView />}
        {view === 'browse' && <BrowseView />}
        {view === 'icedecks' && <IceDecksView />}
        {view === 'stats' && <StatsView />}
        {view === 'settings' && <SettingsView />}
      </main>
      {showOnboarding && <Onboarding onClose={closeOnboarding} />}
    </div>
  );
}
