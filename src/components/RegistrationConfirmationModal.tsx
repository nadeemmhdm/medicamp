import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Download, Loader2, MessageCircle, X } from 'lucide-react';
import { REGISTRATION_CONFIRMATION_COPY } from '../i18n/registrationConfirmation';
import { generateQrMatrixDataUrl } from '../lib/qrPass';
import {
  buildConfirmationUrl,
  getRegistrationConfirmationForAdmin,
  markConfirmationSentForAdmin,
  saveRegistrationConfirmationForAdmin,
} from '../services/registrationConfirmationService';
import type { BannerConfig, Language, RegistrationConfirmation, RegistrationRecord } from '../types/medicamp';

interface RegistrationConfirmationModalProps {
  record: RegistrationRecord;
  banner: BannerConfig;
  instructions: { en: string; ml: string };
  language: Language;
  onClose: () => void;
}

export function RegistrationConfirmationModal({
  record,
  banner,
  instructions,
  language,
  onClose,
}: RegistrationConfirmationModalProps) {
  const copy = REGISTRATION_CONFIRMATION_COPY[language];
  const registrationKey = record.regKey ?? '';
  const verificationUrl = buildConfirmationUrl(registrationKey);
  const [qrImageUrl, setQrImageUrl] = useState('');
  const [savedConfirmation, setSavedConfirmation] = useState<RegistrationConfirmation | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [fallbackReady, setFallbackReady] = useState(false);
  const [manualConfirmed, setManualConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      generateQrMatrixDataUrl(verificationUrl),
      getRegistrationConfirmationForAdmin(registrationKey),
    ])
      .then(([qrResult, confirmationResult]) => {
        if (!active) return;
        if (qrResult.status === 'fulfilled') {
          setQrImageUrl(qrResult.value);
        } else {
          setError('Could not generate the verification QR code.');
        }
        if (confirmationResult.status === 'fulfilled') {
          const existing = confirmationResult.value;
          setSavedConfirmation(existing);
        } else {
          setError(
            confirmationResult.reason instanceof Error
              ? confirmationResult.reason.message
              : 'Could not load confirmation details.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [registrationKey, verificationUrl]);

  const whatsappUrl = useMemo(() => {
    const phone = `91${record.mobile.replace(/\D/g, '')}`;
    const message = [
      '🌿 *POOMUKHAM CHARITABLE TRUST*',
      '🏥 *MEDICAL CAMP | രജിസ്ട്രേഷൻ സ്ഥിരീകരണം*',
      '',
      `പ്രിയ *${record.fullName}*,`,
      '',
      '✅ Your registration is confirmed.',
      'മെഡിക്കൽ ക്യാമ്പിലേക്കുള്ള നിങ്ങളുടെ രജിസ്ട്രേഷൻ സ്ഥിരീകരിച്ചു.',
      '',
      '🧾 *REGISTRATION DETAILS*',
      `🆔 Registration ID: ${record.registrationId}`,
      `📅 Camp date: ${banner.dateEn || banner.dateMl}`,
      '',
      '🔐 *CHECK-IN LINK*',
      'Keep this link and the attached QR pass ready at the camp:',
      verificationUrl,
      '',
      '📋 *IMPORTANT INSTRUCTIONS / പ്രധാന നിർദ്ദേശങ്ങൾ*',
      `🇬🇧 ${instructions.en}`,
      `🇮🇳 ${instructions.ml}`,
      '',
      'We look forward to welcoming you.',
      'ക്യാമ്പിൽ നിങ്ങളെ സ്വാഗതം ചെയ്യുന്നു.',
      '',
      '— *Poomukham Medical Camp Team*',
      '*പൂമുഖം മെഡിക്കൽ ക്യാമ്പ് ടീം*',
    ].join('\n');
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }, [banner.dateEn, banner.dateMl, instructions.en, instructions.ml, record.fullName, record.mobile, record.registrationId, verificationUrl]);

  const handleSend = async (event: FormEvent) => {
    event.preventDefault();
    if (!registrationKey || sending) return;
    setSending(true);
    setError(null);
    setFallbackReady(false);
    try {
      const saved = await saveRegistrationConfirmationForAdmin(record, banner, {
        en: instructions.en,
        ml: instructions.ml,
      });
      setSavedConfirmation(saved);
      setFallbackReady(true);
      setManualConfirmed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send confirmation.');
    } finally {
      setSending(false);
    }
  };

  const handleMarkSent = async () => {
    if (!registrationKey) return;
    setSending(true);
    setError(null);
    try {
      await markConfirmationSentForAdmin(registrationKey);
      setManualConfirmed(true);
      setFallbackReady(false);
      setSavedConfirmation((current) =>
        current ? { ...current, status: 'confirmed' } : current
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update confirmation status.');
    } finally {
      setSending(false);
    }
  };

  const alreadyVerified =
    savedConfirmation?.status === 'verified' || savedConfirmation?.link_active === false;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmation-modal-title"
        className="my-auto max-h-[calc(100vh-1.5rem)] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl sm:max-h-[calc(100vh-3rem)]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
              {record.registrationId}
            </p>
            <h2 id="confirmation-modal-title" className="mt-1 text-lg font-bold text-slate-950">
              {language === 'ml' ? 'രജിസ്ട്രേഷൻ സ്ഥിരീകരണം അയയ്ക്കുക' : 'Send camp confirmation'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {record.fullName} · {record.mobile}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={language === 'ml' ? 'അടയ്ക്കുക' : 'Close'}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSend} className="space-y-5 px-5 py-5 sm:px-7">
          <div className="grid gap-5 sm:grid-cols-[1fr_auto]">
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-sm font-bold text-slate-900">Shared confirmation instructions</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{instructions.en}</p>
                <p lang="ml" className="mt-2 text-sm leading-relaxed text-slate-700">{instructions.ml}</p>
                <p className="mt-3 text-xs text-slate-500">
                  {language === 'ml'
                    ? 'എല്ലാ രജിസ്ട്രേഷനുകൾക്കും ഈ നിർദ്ദേശങ്ങൾ അഡ്മിൻ ക്രമീകരണങ്ങളിലെ സ്ഥിരീകരണ സന്ദേശത്തിൽ മാറ്റാം.'
                    : 'Manage these for all registrations in Admin → Confirmation Message.'}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-center gap-2 sm:w-44">
              {loading ? (
                <div className="flex h-40 w-40 items-center justify-center rounded-xl border border-slate-200 bg-slate-50">
                  <Loader2 className="h-6 w-6 animate-spin text-teal-700" aria-hidden="true" />
                </div>
              ) : (
                <img
                  src={qrImageUrl}
                  alt={`Verification QR code for ${record.registrationId}`}
                  className="h-40 w-40 rounded-xl border border-slate-200 bg-white p-2"
                />
              )}
              <p className="break-all text-center text-xs text-slate-500">{verificationUrl}</p>
              {qrImageUrl && (
                <a
                  href={qrImageUrl}
                  download={`Poomukham-${record.registrationId}-verification.png`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  {language === 'ml' ? 'QR ഡൗൺലോഡ്' : 'Download QR'}
                </a>
              )}
            </div>
          </div>

          {savedConfirmation && (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
              {copy.status}: {savedConfirmation.status}
            </p>
          )}
          {alreadyVerified && (
            <p role="status" className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm font-semibold text-teal-900">
              {copy.alreadyVerified} · {copy.deactivated}
            </p>
          )}
          {fallbackReady && !alreadyVerified && (
            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm leading-relaxed text-amber-950">
                {language === 'ml'
                  ? 'WhatsApp തുറന്ന് തയ്യാറാക്കിയ സന്ദേശം അയയ്ക്കുക. ഡൗൺലോഡ് ചെയ്ത QR ചിത്രം സന്ദേശത്തോടൊപ്പം ചേർക്കുക.'
                  : 'Open WhatsApp to send the prepared message. Attach the downloaded QR image before sending.'}
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  {language === 'ml' ? 'WhatsApp തുറക്കുക' : 'Open WhatsApp'}
                </a>
                <button
                  type="button"
                  onClick={handleMarkSent}
                  disabled={sending || manualConfirmed}
                  className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 disabled:opacity-60"
                >
                  {manualConfirmed
                    ? language === 'ml'
                      ? 'അയച്ചതായി രേഖപ്പെടുത്തി'
                      : 'Marked as sent'
                    : language === 'ml'
                      ? 'അയച്ചതായി അടയാളപ്പെടുത്തുക'
                      : 'Mark as sent'}
                </button>
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </p>
          )}
          {manualConfirmed && (
            <p role="status" className="flex items-center gap-2 text-sm font-semibold text-teal-800">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {language === 'ml' ? 'സ്ഥിരീകരണം അയച്ചതായി രേഖപ്പെടുത്തി.' : 'Confirmation marked as sent.'}
            </p>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {language === 'ml' ? 'അടയ്ക്കുക' : 'Close'}
            </button>
            <button
              type="submit"
              disabled={loading || sending || alreadyVerified}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {sending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {language === 'ml' ? 'സ്ഥിരീകരണം അയയ്ക്കുക' : 'Send Confirmation'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
