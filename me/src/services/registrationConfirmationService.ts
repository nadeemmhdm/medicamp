import {
  get,
  ref,
  set,
  update,
} from 'firebase/database';
import type { BannerConfig, RegistrationRecord } from '../types/medicamp';
import { getFirebaseServices } from '../lib/firebase';
import type { RegistrationConfirmation } from '../types/medicamp';

export function buildConfirmationUrl(registrationKey: string): string {
  const url = new URL('/medical-camp/', 'https://poomukham.org');
  url.searchParams.set('id', registrationKey);
  return url.toString();
}

export async function getPublicConfirmation(
  id: string
): Promise<RegistrationConfirmation> {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase is not configured.');
  const [snapshot, templateSnapshot] = await Promise.all([
    get(ref(services.db, `registrationConfirmations/${id}`)),
    get(ref(services.db, 'campSettings/confirmationMessage')),
  ]);
  if (!snapshot.exists()) throw new Error('Registration confirmation not found.');
  const confirmation = snapshot.val() as RegistrationConfirmation;
  const template = templateSnapshot.val() as
    | { instructionsEn?: string; instructionsMl?: string }
    | null;
  return {
    ...confirmation,
    instructions_en: template?.instructionsEn ?? confirmation.instructions_en,
    instructions_ml: template?.instructionsMl ?? confirmation.instructions_ml,
  };
}

export async function getRegistrationConfirmationForAdmin(
  id: string
): Promise<RegistrationConfirmation | null> {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase is not configured.');
  const snapshot = await get(ref(services.db, `registrationConfirmations/${id}`));
  return snapshot.exists() ? (snapshot.val() as RegistrationConfirmation) : null;
}

export async function saveRegistrationConfirmationForAdmin(
  record: RegistrationRecord,
  banner: BannerConfig,
  instructions: { en: string; ml: string }
): Promise<RegistrationConfirmation> {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase is not configured.');
  if (!record.regKey) throw new Error('The registration has no database key.');

  const confirmationRef = ref(
    services.db,
    `registrationConfirmations/${record.regKey}`
  );
  const existingSnapshot = await get(confirmationRef);
  const existing = existingSnapshot.exists()
    ? (existingSnapshot.val() as RegistrationConfirmation)
    : null;
  if (existing?.status === 'verified' || existing?.link_active === false) {
    throw new Error('This registration verification link is already deactivated.');
  }

  const confirmation: RegistrationConfirmation = {
    id: record.regKey,
    full_name: record.fullName,
    whatsapp_number: record.mobile,
    registration_data: {
      registration_id: record.registrationId,
      full_name: record.fullName,
      age: record.age,
      gender: record.gender,
      whatsapp_number: record.mobile,
      camp_date: banner.dateEn.trim() || banner.dateMl.trim(),
    },
    status: existing?.status ?? 'pending',
    link_active: true,
    instructions_en: instructions.en.trim(),
    instructions_ml: instructions.ml.trim(),
    qr_code_url_or_data: buildConfirmationUrl(record.regKey),
  };

  await set(confirmationRef, confirmation);
  return confirmation;
}

export async function markConfirmationSentForAdmin(id: string): Promise<void> {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase is not configured.');
  const confirmationRef = ref(services.db, `registrationConfirmations/${id}`);
  const snapshot = await get(confirmationRef);
  if (!snapshot.exists()) throw new Error('Save the confirmation before marking it sent.');
  const confirmation = snapshot.val() as RegistrationConfirmation;
  if (confirmation.status === 'verified' || !confirmation.link_active) {
    throw new Error('This registration link has already been verified.');
  }
  await update(confirmationRef, { status: 'confirmed' });
}

