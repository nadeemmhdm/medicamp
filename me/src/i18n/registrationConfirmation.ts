import type { Language } from '../types/medicamp';

export const DEFAULT_CONFIRMATION_INSTRUCTIONS = {
  en: 'Please bring a valid government ID proof copy (e.g., Aadhaar card copy) when attending the medical camp.',
  ml: 'മെഡിക്കൽ ക്യാമ്പിൽ പങ്കെടുക്കുമ്പോൾ ഏതെങ്കിലും സർക്കാർ തിരിച്ചറിയൽ രേഖയുടെ പകർപ്പ് (ഉദാഹരണത്തിന് ആധാർ കാർഡ് കോപ്പി) കൈയിൽ കരുതുക.',
} as const;

export const REGISTRATION_CONFIRMATION_COPY: Record<
  Language,
  {
    title: string;
    loading: string;
    missingId: string;
    invalidLink: string;
    name: string;
    age: string;
    gender: string;
    phone: string;
    registrationId: string;
    campDate: string;
    status: string;
    instructions: string;
    qrPass: string;
    qrGenerating: string;
    qrGenerationFailed: string;
    downloadQr: string;
    verified: string;
    deactivated: string;
    alreadyVerified: string;
    verifiedAt: string;
    pending: string;
    confirmed: string;
  }
> = {
  en: {
    title: 'Medical Camp Registration Pass',
    loading: 'Loading registration details…',
    missingId: 'A registration link ID is required.',
    invalidLink: 'This registration link is invalid or unavailable.',
    name: 'Full name',
    age: 'Age',
    gender: 'Gender',
    phone: 'WhatsApp number',
    registrationId: 'Registration ID',
    campDate: 'Camp date',
    status: 'Status',
    instructions: 'Instructions',
    qrPass: 'Registration QR Pass',
    qrGenerating: 'Creating QR code…',
    qrGenerationFailed: 'QR code could not be created',
    downloadQr: 'Download QR image',
    verified: 'Verified',
    deactivated: 'Link deactivated',
    alreadyVerified: 'Already verified',
    verifiedAt: 'Verified at',
    pending: 'Pending',
    confirmed: 'Confirmed',
  },
  ml: {
    title: 'മെഡിക്കൽ ക്യാമ്പ് രജിസ്ട്രേഷൻ പാസ്',
    loading: 'രജിസ്ട്രേഷൻ വിവരങ്ങൾ ലോഡ് ചെയ്യുന്നു…',
    missingId: 'രജിസ്ട്രേഷൻ ലിങ്ക് ഐഡി ആവശ്യമാണ്.',
    invalidLink: 'ഈ രജിസ്ട്രേഷൻ ലിങ്ക് അസാധുവാണ് അല്ലെങ്കിൽ ലഭ്യമല്ല.',
    name: 'പൂർണ്ണ പേര്',
    age: 'പ്രായം',
    gender: 'ലിംഗം',
    phone: 'വാട്സ്ആപ്പ് നമ്പർ',
    registrationId: 'രജിസ്ട്രേഷൻ ഐഡി',
    campDate: 'ക്യാമ്പ് തീയതി',
    status: 'നില',
    instructions: 'നിർദ്ദേശങ്ങൾ',
    qrPass: 'രജിസ്ട്രേഷൻ QR പാസ്',
    qrGenerating: 'QR കോഡ് തയ്യാറാക്കുന്നു…',
    qrGenerationFailed: 'QR കോഡ് തയ്യാറാക്കാനായില്ല',
    downloadQr: 'QR ചിത്രം ഡൗൺലോഡ് ചെയ്യുക',
    verified: 'സ്ഥിരീകരിച്ചു',
    deactivated: 'ലിങ്ക് നിർജ്ജീവമാക്കി',
    alreadyVerified: 'ഇതിനകം സ്ഥിരീകരിച്ചു',
    verifiedAt: 'സ്ഥിരീകരിച്ച സമയം',
    pending: 'പരിശോധനയിൽ',
    confirmed: 'സ്ഥിരീകരിച്ചു',
  },
};

export function getConfirmationStatusLabel(
  status: 'pending' | 'confirmed' | 'verified',
  language: Language
): string {
  if (status === 'verified') return REGISTRATION_CONFIRMATION_COPY[language].verified;
  return REGISTRATION_CONFIRMATION_COPY[language][status];
}
