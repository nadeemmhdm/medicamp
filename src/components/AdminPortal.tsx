import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  LogOut,
  QrCode,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  checkIsAdmin,
  markRegistrationCheckedIn,
  saveBannerConfig,
  saveDepartmentsConfig,
  signInStaff,
  signOutStaff,
  subscribeAuthState,
  subscribeRegistrations,
} from '../services/campService';
import type {
  BannerConfig,
  CampSettings,
  DepartmentConfig,
  Language,
  RegistrationRecord,
} from '../types/medicamp';

interface AdminPortalProps {
  language: Language;
  settings: CampSettings;
}

type AdminTab = 'registrations' | 'banner' | 'departments';

function csvEscape(value: string | number | boolean | undefined): string {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AdminPortal({ language, settings }: AdminPortalProps) {
  const copy = TRANSLATIONS[language];

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('registrations');
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [regError, setRegError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [qrInput, setQrInput] = useState('');
  const [qrStatusMsg, setQrStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [bannerDraft, setBannerDraft] = useState<BannerConfig>(settings.banner);
  const [deptsDraft, setDeptsDraft] = useState<DepartmentConfig[]>(settings.departments);
  const [savingBanner, setSavingBanner] = useState(false);
  const [savingDepts, setSavingDepts] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  useEffect(() => {
    setBannerDraft(settings.banner);
  }, [settings.banner]);

  useEffect(() => {
    setDeptsDraft(settings.departments);
  }, [settings.departments]);

  useEffect(() => {
    const unsub = subscribeAuthState(async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const authorized = await checkIsAdmin(currentUser.uid);
        setIsAdmin(authorized);
      } else {
        setIsAdmin(false);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !isAdmin) {
      setRegistrations([]);
      return;
    }
    const unsub = subscribeRegistrations(
      (list) => {
        setRegistrations(list);
        setRegError(null);
      },
      (err) => {
        setRegError(err.message);
      }
    );
    return () => unsub();
  }, [user, isAdmin]);

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInStaff(email, password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSigningIn(false);
    }
  };

  const filteredRegistrations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return registrations.filter((r) => {
      const matchesDept =
        deptFilter === 'all' || r.selectedDepartments.includes(deptFilter);
      if (!matchesDept) return false;
      if (!q) return true;
      return (
        r.registrationId.toLowerCase().includes(q) ||
        r.fullName.toLowerCase().includes(q) ||
        r.mobile.toLowerCase().includes(q) ||
        r.place.toLowerCase().includes(q)
      );
    });
  }, [registrations, searchQuery, deptFilter]);

  const stats = useMemo(() => {
    const total = registrations.length;
    const checkedIn = registrations.filter((r) => r.status === 'checked_in').length;
    const donors = registrations.filter((r) => r.bloodDonationWillingness === 'yes').length;
    const activeClinics = settings.departments.filter((d) => d.active).length;
    return { total, checkedIn, donors, activeClinics };
  }, [registrations, settings.departments]);

  const handleCheckIn = async (record: RegistrationRecord) => {
    if (!record.regKey) return;
    await markRegistrationCheckedIn(record.regKey, record.qrToken);
  };

  const handleVerifyQr = async (e: FormEvent) => {
    e.preventDefault();
    setQrStatusMsg(null);
    let raw = qrInput.trim();
    if (!raw) return;

    // Support pasted JSON from QR scanners
    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as { token?: string; id?: string };
        raw = parsed.token || parsed.id || raw;
      } catch {
        // Keep raw string
      }
    }

    const found = registrations.find(
      (r) =>
        r.qrToken.toLowerCase() === raw.toLowerCase() ||
        r.registrationId.toLowerCase() === raw.toLowerCase()
    );

    if (!found || !found.regKey) {
      setQrStatusMsg({
        type: 'err',
        text:
          language === 'ml'
            ? 'നൽകിയ QR ടോക്കൺ അല്ലെങ്കിൽ ഐഡി കണ്ടെത്താനായില്ല.'
            : 'No matching registration found for that QR token or ID.',
      });
      return;
    }

    await markRegistrationCheckedIn(found.regKey, found.qrToken);
    setQrStatusMsg({
      type: 'ok',
      text: `${found.registrationId} (${found.fullName}) — ${copy.admin.checkedInBadge}`,
    });
    setQrInput('');
  };

  const handleExportCsv = () => {
    const headers = [
      'Registration ID',
      'Full Name',
      'Age',
      'Gender',
      'Mobile',
      'Email',
      'Place',
      'Has Medical Conditions',
      'Conditions',
      'Medical Notes',
      'Selected Departments',
      'Blood Donor Willingness',
      'Blood Group',
      'Status',
      'Created At',
    ];

    const lines = [headers.join(',')];
    filteredRegistrations.forEach((r) => {
      lines.push(
        [
          csvEscape(r.registrationId),
          csvEscape(r.fullName),
          csvEscape(r.age),
          csvEscape(r.gender),
          csvEscape(r.mobile),
          csvEscape(r.email),
          csvEscape(r.place),
          csvEscape(r.hasMedicalConditions),
          csvEscape((r.medicalConditions ?? []).join('; ')),
          csvEscape(r.medicalNotes),
          csvEscape((r.selectedDepartmentNamesEn ?? []).join('; ')),
          csvEscape(r.bloodDonationWillingness),
          csvEscape(r.bloodGroup),
          csvEscape(r.status),
          csvEscape(new Date(r.createdAt).toISOString()),
        ].join(',')
      );
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medicamp-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveBanner = async (e: FormEvent) => {
    e.preventDefault();
    setSavingBanner(true);
    setSaveFeedback(null);
    try {
      await saveBannerConfig(bannerDraft);
      setSaveFeedback(copy.admin.savedNotice);
    } finally {
      setSavingBanner(false);
    }
  };

  const handleSaveDepartments = async (e: FormEvent) => {
    e.preventDefault();
    setSavingDepts(true);
    setSaveFeedback(null);
    try {
      await saveDepartmentsConfig(deptsDraft);
      setSaveFeedback(copy.admin.savedNotice);
    } finally {
      setSavingDepts(false);
    }
  };

  if (!isFirebaseConfigured) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold">{copy.admin.title}</h2>
              <p className="mt-2 text-sm leading-relaxed">{copy.form.firebaseMissingNotice}</p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (authLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-teal-700" />
      </div>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">{copy.admin.signInHeading}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{copy.admin.signInDesc}</p>

          <form onSubmit={handleSignIn} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-sm font-semibold text-slate-800">
                {copy.admin.emailLabel}
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-semibold text-slate-800"
              >
                {copy.admin.passwordLabel}
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>

            {authError && (
              <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{authError}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
            >
              {signingIn && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{signingIn ? copy.admin.signingIn : copy.admin.signInButton}</span>
            </button>
          </form>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-rose-200 bg-white p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-rose-700" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-slate-900">{copy.admin.title}</h2>
              <p className="mt-2 text-sm text-slate-600">{copy.admin.unauthorizedNotice}</p>
              <p className="mt-2 font-mono text-xs text-slate-500">UID: {user.uid}</p>
              <button
                type="button"
                onClick={() => signOutStaff()}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{copy.admin.signOut}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{copy.admin.title}</h1>
          <p className="mt-1 text-sm text-slate-600">{copy.admin.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => signOutStaff()}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{copy.admin.signOut}</span>
        </button>
      </div>

      {/* 4-column metric strip */}
      <div className="mt-6 grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {stats.total}
          </div>
          <div className="mt-0.5 text-xs text-slate-600">
            {copy.admin.metrics.totalRegistrations}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="font-mono text-2xl font-bold text-teal-700 tabular-nums">
            {stats.checkedIn}
          </div>
          <div className="mt-0.5 text-xs text-slate-600">{copy.admin.metrics.checkedIn}</div>
        </div>
        <div className="px-5 py-4">
          <div className="font-mono text-2xl font-bold text-rose-700 tabular-nums">
            {stats.donors}
          </div>
          <div className="mt-0.5 text-xs text-slate-600">{copy.admin.metrics.bloodDonors}</div>
        </div>
        <div className="px-5 py-4">
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {stats.activeClinics} / 10
          </div>
          <div className="mt-0.5 text-xs text-slate-600">
            {copy.admin.metrics.activeDepartments}
          </div>
        </div>
      </div>

      {/* Interactive Tabs */}
      <div className="mt-6 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
        {(
          [
            { key: 'registrations', label: copy.admin.tabs.registrations },
            { key: 'banner', label: copy.admin.tabs.banner },
            { key: 'departments', label: copy.admin.tabs.departments },
          ] as Array<{ key: AdminTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setActiveTab(tab.key);
              setSaveFeedback(null);
            }}
            className={`min-h-[40px] flex-1 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:flex-none sm:text-sm ${
              activeTab === tab.key
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {saveFeedback && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
          <span>{saveFeedback}</span>
        </div>
      )}

      {/* TAB 1: Registrations & QR Verification */}
      {activeTab === 'registrations' && (
        <div className="mt-6 space-y-6">
          {/* Quick QR Verification */}
          <form
            onSubmit={handleVerifyQr}
            className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
          >
            <label htmlFor="qr-verify-input" className="block text-sm font-semibold text-slate-900">
              {copy.admin.verifyQrLabel}
            </label>
            <div className="mt-2.5 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <QrCode
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="qr-verify-input"
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder={copy.admin.verifyQrPlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 font-mono text-sm focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                {copy.admin.verifyQrButton}
              </button>
            </div>
            {qrStatusMsg && (
              <p
                role="status"
                className={`mt-2.5 text-xs font-semibold ${
                  qrStatusMsg.type === 'ok' ? 'text-teal-700' : 'text-rose-700'
                }`}
              >
                {qrStatusMsg.text}
              </p>
            )}
          </form>

          {/* Filter & Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={copy.admin.searchPlaceholder}
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 pr-3.5 pl-10 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  aria-label={copy.admin.filterAllDepartments}
                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="all">{copy.admin.filterAllDepartments}</option>
                  {settings.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {language === 'ml' ? d.nameMl : d.nameEn}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.admin.exportCsv}</span>
                </button>
              </div>
            </div>

            {regError && (
              <div className="border-b border-rose-200 bg-rose-50 px-5 py-3 text-xs text-rose-800">
                {regError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Participant</th>
                    <th className="px-4 py-3">Mobile</th>
                    <th className="px-4 py-3">Clinics</th>
                    <th className="px-4 py-3">Blood Group</th>
                    <th className="px-4 py-3">Blood Donor</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredRegistrations.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                        No registrations matching current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredRegistrations.map((reg) => (
                      <tr key={reg.regKey ?? reg.registrationId} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {reg.registrationId}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900">
                            {reg.fullName} · {reg.age}
                          </div>
                          <div className="text-xs text-slate-500">{reg.place}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                          {reg.mobile}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-700">
                          {(language === 'ml'
                            ? reg.selectedDepartmentNamesMl
                            : reg.selectedDepartmentNamesEn
                          ).join(' · ')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-slate-900">
                          {reg.bloodGroup || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs font-medium capitalize text-slate-700">
                          {reg.bloodDonationWillingness}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          {reg.status === 'checked_in' ? (
                            <span className="text-xs font-semibold text-teal-700">
                              {copy.admin.checkedInBadge}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleCheckIn(reg)}
                              className="min-h-[36px] rounded-lg border border-teal-700 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                            >
                              {copy.admin.checkInButton}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Banner Settings */}
      {activeTab === 'banner' && (
        <form
          onSubmit={handleSaveBanner}
          className="mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Title (English)</label>
              <input
                type="text"
                required
                value={bannerDraft.titleEn}
                onChange={(e) => setBannerDraft({ ...bannerDraft, titleEn: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Title (Malayalam)</label>
              <input
                type="text"
                required
                value={bannerDraft.titleMl}
                onChange={(e) => setBannerDraft({ ...bannerDraft, titleMl: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Subtitle (English)</label>
              <textarea
                rows={2}
                value={bannerDraft.subtitleEn}
                onChange={(e) => setBannerDraft({ ...bannerDraft, subtitleEn: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Subtitle (Malayalam)</label>
              <textarea
                rows={2}
                value={bannerDraft.subtitleMl}
                onChange={(e) => setBannerDraft({ ...bannerDraft, subtitleMl: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Date (English)</label>
              <input
                type="text"
                value={bannerDraft.dateEn}
                onChange={(e) => setBannerDraft({ ...bannerDraft, dateEn: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Date (Malayalam)</label>
              <input
                type="text"
                value={bannerDraft.dateMl}
                onChange={(e) => setBannerDraft({ ...bannerDraft, dateMl: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Venue (English)</label>
              <input
                type="text"
                value={bannerDraft.venueEn}
                onChange={(e) => setBannerDraft({ ...bannerDraft, venueEn: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Venue (Malayalam)</label>
              <input
                type="text"
                value={bannerDraft.venueMl}
                onChange={(e) => setBannerDraft({ ...bannerDraft, venueMl: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Public Banner Image URL (no Firebase Storage required)
              </label>
              <input
                type="url"
                value={bannerDraft.imageUrl}
                onChange={(e) => setBannerDraft({ ...bannerDraft, imageUrl: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 font-mono text-xs"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={bannerDraft.visible}
              onChange={(e) => setBannerDraft({ ...bannerDraft, visible: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-teal-700"
            />
            <span>Show Hero Image Banner on Public Registration Page</span>
          </label>

          <button
            type="submit"
            disabled={savingBanner}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {savingBanner && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{copy.admin.saveBanner}</span>
          </button>
        </form>
      )}

      {/* TAB 3: 10 Configurable Doctor Departments */}
      {activeTab === 'departments' && (
        <form onSubmit={handleSaveDepartments} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {deptsDraft.map((dept, index) => (
              <div
                key={dept.id}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-teal-700 tabular-nums">
                    Department {String(dept.order).padStart(2, '0')}
                  </span>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={dept.active}
                      onChange={(e) => {
                        const updated = [...deptsDraft];
                        updated[index] = { ...dept, active: e.target.checked };
                        setDeptsDraft(updated);
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700"
                    />
                    <span>Active</span>
                  </label>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    value={dept.nameEn}
                    aria-label={`Department ${dept.order} English Name`}
                    onChange={(e) => {
                      const updated = [...deptsDraft];
                      updated[index] = { ...dept, nameEn: e.target.value };
                      setDeptsDraft(updated);
                    }}
                    placeholder="Name (EN)"
                    className="min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={dept.nameMl}
                    aria-label={`Department ${dept.order} Malayalam Name`}
                    onChange={(e) => {
                      const updated = [...deptsDraft];
                      updated[index] = { ...dept, nameMl: e.target.value };
                      setDeptsDraft(updated);
                    }}
                    placeholder="Name (ML)"
                    className="min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={dept.doctorEn}
                    aria-label={`Department ${dept.order} Doctor EN`}
                    onChange={(e) => {
                      const updated = [...deptsDraft];
                      updated[index] = { ...dept, doctorEn: e.target.value };
                      setDeptsDraft(updated);
                    }}
                    placeholder="Doctor (EN)"
                    className="min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={dept.doctorMl}
                    aria-label={`Department ${dept.order} Doctor ML`}
                    onChange={(e) => {
                      const updated = [...deptsDraft];
                      updated[index] = { ...dept, doctorMl: e.target.value };
                      setDeptsDraft(updated);
                    }}
                    placeholder="Doctor (ML)"
                    className="min-h-[40px] rounded-lg border border-slate-300 px-3 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={savingDepts}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {savingDepts && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{copy.admin.saveDepartments}</span>
          </button>
        </form>
      )}
    </section>
  );
}
