import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Loader2, ShieldCheck, ShieldX } from 'lucide-react';
import { REGISTRATION_CONFIRMATION_COPY, getConfirmationStatusLabel } from '../i18n/registrationConfirmation';
import { TRANSLATIONS } from '../i18n/translations';
import { generateQrMatrixDataUrl } from '../lib/qrPass';
import { getPublicConfirmation } from '../services/registrationConfirmationService';
import type { Language, RegistrationConfirmation } from '../types/medicamp';

interface RegistrationVerificationPageProps {
  id: string | null;
  language: Language;
}

export function RegistrationVerificationPage({
  id,
  language,
}: RegistrationVerificationPageProps) {
  const copy = REGISTRATION_CONFIRMATION_COPY[language];
  const formCopy = TRANSLATIONS[language].form;
  const [confirmation, setConfirmation] = useState<RegistrationConfirmation | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [qrImageUrl, setQrImageUrl] = useState('');
  const [qrError, setQrError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setConfirmation(null);
    setPageError(null);
    setQrImageUrl('');
    setQrError(null);
    if (!id) {
      setPageError(copy.missingId);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) {
      setPageError(copy.invalidLink);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    getPublicConfirmation(id)
      .then((value) => {
        if (active) setConfirmation(value);
      })
      .catch(() => {
        if (active) setPageError(copy.invalidLink);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [copy.invalidLink, copy.missingId, id]);

  useEffect(() => {
    let active = true;
    setQrImageUrl('');
    setQrError(null);
    if (!confirmation?.registration_data.registration_id) return;

    generateQrMatrixDataUrl(confirmation.registration_data.registration_id)
      .then((imageUrl) => {
        if (active) setQrImageUrl(imageUrl);
      })
      .catch((error: unknown) => {
        console.error('Could not generate registration QR code:', error);
        if (active) setQrError(copy.qrGenerationFailed);
      });

    return () => {
      active = false;
    };
  }, [
    confirmation?.registration_data.registration_id,
    copy.qrGenerationFailed,
  ]);

  const isVerified =
    confirmation?.status === 'verified' || confirmation?.link_active === false;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-teal-900 px-6 py-6 text-white sm:px-8">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-7 w-7 shrink-0 text-teal-100" aria-hidden="true" />
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{copy.title}</h1>
          </div>
        </div>

        <div className="space-y-6 p-6 sm:p-8">
          {loading ? (
            <div className="flex min-h-40 items-center justify-center gap-3 text-sm text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-teal-700" aria-hidden="true" />
              {copy.loading}
            </div>
          ) : pageError ? (
            <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <ShieldX className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
              <p>{pageError}</p>
            </div>
          ) : confirmation ? (
            <>
              {isVerified && (
                <div role="status" className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-teal-950">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" aria-hidden="true" />
                  <div>
                    <p className="font-bold">{copy.alreadyVerified} / {copy.verified}</p>
                    <p className="mt-1 text-sm">{copy.deactivated}</p>
                    {confirmation.verified_at && (
                      <p className="mt-1 text-xs text-teal-900/80">
                        {copy.verifiedAt}: {new Date(confirmation.verified_at).toLocaleString(
                          language === 'ml' ? 'ml-IN' : 'en-IN'
                        )}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <section className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
                <h2 className="text-sm font-bold text-slate-900">{copy.qrPass}</h2>
                {qrImageUrl ? (
                  <img
                    src={qrImageUrl}
                    alt={`${copy.qrPass} — ${confirmation.registration_data.registration_id}`}
                    className="h-52 w-52 rounded-xl border border-slate-200 bg-white p-2"
                  />
                ) : (
                  <div className="flex h-52 w-52 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm text-slate-500">
                    {qrError ? copy.qrGenerationFailed : copy.qrGenerating}
                  </div>
                )}
                {qrError && (
                  <p role="alert" className="text-sm text-rose-800">{qrError}</p>
                )}
                {qrImageUrl && (
                  <a
                    href={qrImageUrl}
                    download={`Poomukham-${confirmation.registration_data.registration_id}-QR.png`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    {copy.downloadQr}
                  </a>
                )}
              </section>

              <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                <Detail label={copy.name} value={confirmation.registration_data.full_name} />
                <Detail label={copy.age} value={String(confirmation.registration_data.age)} />
                <Detail
                  label={copy.gender}
                  value={
                    formCopy.genderOptions[confirmation.registration_data.gender] ??
                    confirmation.registration_data.gender
                  }
                />
                <Detail label={copy.phone} value={confirmation.registration_data.whatsapp_number} mono />
                <Detail label={copy.registrationId} value={confirmation.registration_data.registration_id} mono />
                <Detail label={copy.campDate} value={confirmation.registration_data.camp_date} />
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{copy.status}</dt>
                  <dd className="mt-1">
                    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                      isVerified
                        ? 'bg-teal-100 text-teal-900'
                        : confirmation.status === 'confirmed'
                          ? 'bg-blue-100 text-blue-900'
                          : 'bg-amber-100 text-amber-900'
                    }`}>
                      {getConfirmationStatusLabel(confirmation.status, language)}
                    </span>
                  </dd>
                </div>
              </dl>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h2 className="text-sm font-bold text-slate-900">{copy.instructions}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{confirmation.instructions_en}</p>
                <p lang="ml" className="mt-2 text-sm leading-relaxed text-slate-700">{confirmation.instructions_ml}</p>
              </div>

            </>
          ) : null}
        </div>
      </section>
    </main>
  );
}

function Detail({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className={`mt-1 break-words text-sm font-semibold text-slate-900 ${mono ? 'font-mono tabular-nums' : ''}`}>
        {value}
      </dd>
    </div>
  );
}
