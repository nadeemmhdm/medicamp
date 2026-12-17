import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { AdminPortal } from './components/AdminPortal';
import { CampHeroBanner } from './components/CampHeroBanner';
import { RegistrationForm } from './components/RegistrationForm';
import { RegistrationSuccessPass } from './components/RegistrationSuccessPass';
import { TopBar } from './components/TopBar';
import { DEFAULT_BANNER_CONFIG, DEFAULT_DEPARTMENTS } from './data/defaults';
import { TRANSLATIONS } from './i18n/translations';
import { subscribeCampSettings } from './services/campService';
import type { CampSettings, Language, RegistrationRecord } from './types/medicamp';

export default function App() {
  const [language, setLanguage] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('medicamp_lang');
      if (saved === 'ml' || saved === 'en') return saved;
    }
    return 'ml';
  });

  const [viewMode, setViewMode] = useState<'public' | 'admin'>(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#admin') {
      return 'admin';
    }
    return 'public';
  });

  const [settings, setSettings] = useState<CampSettings>({
    banner: DEFAULT_BANNER_CONFIG,
    departments: DEFAULT_DEPARTMENTS,
  });

  const [completedRecord, setCompletedRecord] = useState<RegistrationRecord | null>(null);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem('medicamp_lang', language);
    } catch {
      // Ignore storage failures
    }
  }, [language]);

  useEffect(() => {
    const unsubscribe = subscribeCampSettings((next) => {
      setSettings(next);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setViewMode(window.location.hash === '#admin' ? 'admin' : 'public');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleViewModeChange = (mode: 'public' | 'admin') => {
    setViewMode(mode);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', mode === 'admin' ? '#admin' : '#');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const toggleLanguage = () => {
    setLanguage((prev) => (prev === 'en' ? 'ml' : 'en'));
  };

  const copy = TRANSLATIONS[language];

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <TopBar
          language={language}
          onToggleLanguage={toggleLanguage}
          viewMode={viewMode}
          onChangeViewMode={handleViewModeChange}
        />

        <main className="flex-1">
          {viewMode === 'admin' ? (
            <AdminPortal language={language} settings={settings} />
          ) : completedRecord ? (
            <RegistrationSuccessPass
              record={completedRecord}
              banner={settings.banner}
              language={language}
              onRegisterAnother={() => {
                setCompletedRecord(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : (
            <>
              <CampHeroBanner banner={settings.banner} language={language} />
              <RegistrationForm
                language={language}
                departments={settings.departments}
                onRegistrationComplete={(record) => {
                  setCompletedRecord(record);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </>
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-4xl flex-col justify-between gap-4 px-4 py-6 text-xs text-slate-600 sm:flex-row sm:items-center sm:px-6">
            <div>
              <p className="font-semibold text-slate-900">{copy.footer.note}</p>
              <p className="mt-0.5 text-xs text-slate-500">{copy.footer.privacyLine}</p>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              {viewMode === 'public' ? (
                <button
                  type="button"
                  onClick={() => handleViewModeChange('admin')}
                  className="font-medium text-slate-700 underline underline-offset-4 hover:text-slate-950"
                >
                  {copy.nav.adminPortal}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleViewModeChange('public')}
                  className="font-medium text-slate-700 underline underline-offset-4 hover:text-slate-950"
                >
                  {copy.nav.backToRegistration}
                </button>
              )}
              <button
                type="button"
                onClick={toggleLanguage}
                className="font-medium text-teal-800 underline underline-offset-4 hover:text-teal-950"
              >
                {copy.languageSwitch.toggleTo}
              </button>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
