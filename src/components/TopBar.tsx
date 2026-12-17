import { Languages } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { Language } from '../types/medicamp';

interface TopBarProps {
  language: Language;
  onToggleLanguage: () => void;
  viewMode: 'public' | 'admin';
  onChangeViewMode: (mode: 'public' | 'admin') => void;
}

export function TopBar({
  language,
  onToggleLanguage,
  viewMode,
  onChangeViewMode,
}: TopBarProps) {
  const copy = TRANSLATIONS[language];

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-4xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => {
            onChangeViewMode('public');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="shrink-0 whitespace-nowrap text-lg font-bold tracking-tight text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
        >
          {copy.brand}
        </button>

        {/* Zone 2: Clean single-line links */}
        <nav
          aria-label="Primary Navigation"
          className="flex items-center gap-5 text-xs font-medium text-slate-600 sm:text-sm"
        >
          {viewMode === 'public' ? (
            <>
              <a
                href="#register"
                className="hidden shrink-0 whitespace-nowrap transition-colors hover:text-slate-950 hover:underline hover:underline-offset-4 sm:inline"
              >
                {copy.nav.register}
              </a>
              <button
                type="button"
                onClick={() => onChangeViewMode('admin')}
                className="shrink-0 whitespace-nowrap transition-colors hover:text-slate-950 hover:underline hover:underline-offset-4"
              >
                {copy.nav.adminPortal}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onChangeViewMode('public')}
              className="shrink-0 whitespace-nowrap transition-colors hover:text-slate-950 hover:underline hover:underline-offset-4"
            >
              {copy.nav.backToRegistration}
            </button>
          )}
        </nav>

        {/* Zone 3: Instant language toggle */}
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onToggleLanguage}
            aria-label={`${copy.languageSwitch.label}: ${copy.languageSwitch.toggleTo}`}
            data-testid="language-toggle-btn"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 transition-colors hover:border-teal-700 hover:bg-teal-50/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <Languages className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <span>{copy.languageSwitch.toggleTo}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
