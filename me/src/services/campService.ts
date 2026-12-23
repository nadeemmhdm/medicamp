import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  get,
  onValue,
  push,
  ref,
  runTransaction,
  set,
  update,
  type Unsubscribe,
} from 'firebase/database';
import { DEFAULT_BANNER_CONFIG, DEFAULT_DEPARTMENTS } from '../data/defaults';
import { CAMP_EDITION_CODE, getFirebaseServices } from '../lib/firebase';
import {
  buildRegistrationId,
  computeDedupeKey,
  generateSecureQrToken,
  normalizeMobileNumber,
} from '../lib/validation';
import type {
  BannerConfig,
  CampAnnouncement,
  CampSettings,
  ConfirmationMessageTemplate,
  DepartmentConfig,
  HeroConfig,
  Language,
  RegistrationFormInput,
  RegistrationRecord,
} from '../types/medicamp';
import { DEFAULT_CONFIRMATION_INSTRUCTIONS } from '../i18n/registrationConfirmation';

export class RegistrationServiceError extends Error {
  code:
    | 'FIREBASE_NOT_CONFIGURED'
    | 'DATABASE_WRITE_REJECTED'
    | 'SUBMISSION_FAILED';

  constructor(
    code:
      | 'FIREBASE_NOT_CONFIGURED'
      | 'DATABASE_WRITE_REJECTED'
      | 'SUBMISSION_FAILED',
    message: string
  ) {
    super(message);
    this.code = code;
  }
}

export function normalizeDepartmentsList(raw: unknown): DepartmentConfig[] {
  if (!raw) return DEFAULT_DEPARTMENTS;

  const rawList: Array<Partial<DepartmentConfig> & { showDoctor?: boolean }> = Array.isArray(raw)
    ? raw
    : Object.values(raw as Record<string, Partial<DepartmentConfig> & { showDoctor?: boolean }>);

  if (rawList.length === 0) return DEFAULT_DEPARTMENTS;

  const byOrder = new Map<number, DepartmentConfig>();
  DEFAULT_DEPARTMENTS.forEach((def) => byOrder.set(def.order, def));

  rawList.forEach((item, index) => {
    const order = typeof item.order === 'number' ? item.order : index + 1;
    const fallback = byOrder.get(order) ?? DEFAULT_DEPARTMENTS[index % 10];
    if (fallback && order >= 1 && order <= 10) {
      const normalizedItem = { ...item };
      delete normalizedItem.showDoctor;
      byOrder.set(order, {
        ...fallback,
        ...normalizedItem,
        order,
      });
    }
  });

  return Array.from(byOrder.values())
    .sort((a, b) => a.order - b.order)
    .slice(0, 10);
}

export function normalizeAnnouncements(raw: unknown): CampAnnouncement[] {
  if (!raw) return [];
  const entries: Array<[string, Partial<CampAnnouncement>]> = Array.isArray(raw)
    ? raw.map((item, idx) => [String(idx), (item ?? {}) as Partial<CampAnnouncement>])
    : Object.entries(raw as Record<string, Partial<CampAnnouncement>>);

  return entries
    .filter(([, item]) => item && typeof item.title === 'string' && item.title.trim().length > 0 && item.visible !== false)
    .map(([key, item], index) => ({
      id: item.id?.trim() || key,
      title: item.title!.trim(),
      titleMl: item.titleMl?.trim(),
      description: item.description?.trim(),
      descriptionMl: item.descriptionMl?.trim(),
      date: item.date?.trim(),
      dateMl: item.dateMl?.trim(),
      venue: item.venue?.trim(),
      venueMl: item.venueMl?.trim(),
      hours: item.hours?.trim(),
      hoursMl: item.hoursMl?.trim(),
      imageUrl: item.imageUrl?.trim(),
      status: item.status,
      registrationOpen: item.registrationOpen !== false,
      additionalInfo: item.additionalInfo?.trim(),
      additionalInfoMl: item.additionalInfoMl?.trim(),
      visible: item.visible !== false,
      order: typeof item.order === 'number' ? item.order : index + 1,
      updatedAt: item.updatedAt,
    }))
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
}

export function subscribeCampSettings(
  onUpdate: (settings: CampSettings) => void
): Unsubscribe {
  const services = getFirebaseServices();
  if (!services) {
    onUpdate({
      banner: DEFAULT_BANNER_CONFIG,
      departments: DEFAULT_DEPARTMENTS,
      showDoctorNames: true,
      hasLiveBanner: false,
      announcements: [],
      confirmationMessage: {
        instructionsEn: DEFAULT_CONFIRMATION_INSTRUCTIONS.en,
        instructionsMl: DEFAULT_CONFIRMATION_INSTRUCTIONS.ml,
      },
    });
    return () => {};
  }

  const settingsRef = ref(services.db, 'campSettings');
  return onValue(
    settingsRef,
    (snapshot) => {
      const value = snapshot.val() as {
        banner?: Partial<BannerConfig>;
        departments?: unknown;
        showDoctorNames?: boolean;
        hero?: Partial<HeroConfig>;
        announcements?: unknown;
        confirmationMessage?: Partial<ConfirmationMessageTemplate>;
      } | null;

      const hasLiveBanner = Boolean(
        value?.banner &&
          typeof value.banner.titleEn === 'string' &&
          value.banner.titleEn.trim().length > 0
      );

      const hero: HeroConfig | undefined = value?.hero
        ? {
            imageUrl: typeof value.hero.imageUrl === 'string' ? value.hero.imageUrl : '',
            altText: typeof value.hero.altText === 'string' ? value.hero.altText : '',
            useCustomImage: Boolean(value.hero.useCustomImage),
            updatedAt: value.hero.updatedAt,
          }
        : undefined;

      onUpdate({
        banner: {
          ...DEFAULT_BANNER_CONFIG,
          ...(value?.banner ?? {}),
        },
        departments: normalizeDepartmentsList(value?.departments),
        showDoctorNames: value?.showDoctorNames !== false,
        hero,
        hasLiveBanner,
        announcements: normalizeAnnouncements(value?.announcements),
        confirmationMessage: {
          instructionsEn:
            typeof value?.confirmationMessage?.instructionsEn === 'string'
              ? value.confirmationMessage.instructionsEn
              : DEFAULT_CONFIRMATION_INSTRUCTIONS.en,
          instructionsMl:
            typeof value?.confirmationMessage?.instructionsMl === 'string'
              ? value.confirmationMessage.instructionsMl
              : DEFAULT_CONFIRMATION_INSTRUCTIONS.ml,
          updatedAt: value?.confirmationMessage?.updatedAt,
        },
      });
    },
    () => {
      onUpdate({
        banner: DEFAULT_BANNER_CONFIG,
        departments: DEFAULT_DEPARTMENTS,
        showDoctorNames: true,
        hasLiveBanner: false,
        announcements: [],
        confirmationMessage: {
          instructionsEn: DEFAULT_CONFIRMATION_INSTRUCTIONS.en,
          instructionsMl: DEFAULT_CONFIRMATION_INSTRUCTIONS.ml,
        },
      });
    }
  );
}

export async function submitRegistration(
  input: RegistrationFormInput,
  departments: DepartmentConfig[],
  language: Language
): Promise<RegistrationRecord> {
  const services = getFirebaseServices();
  if (!services) {
    throw new RegistrationServiceError(
      'FIREBASE_NOT_CONFIGURED',
      'Firebase Realtime Database is not configured.'
    );
  }

  const normalizedMobile = normalizeMobileNumber(input.mobile);
  const dedupeKey = await computeDedupeKey(normalizedMobile, input.fullName, CAMP_EDITION_CODE);

  const counterRef = ref(services.db, 'counters/registrationIdSeq');
  const createdAt = Date.now();
  let sequenceValue: number;
  try {
    const txResult = await runTransaction(counterRef, (current) => {
      if (typeof current === 'number' && Number.isFinite(current)) {
        if (current >= 9999) return;
        return current + 1;
      }
      return 2001;
    });
    const nextSequence = txResult.snapshot.val();
    if (!txResult.committed || typeof nextSequence !== 'number') {
      throw new Error('Registration sequence update was not committed.');
    }
    sequenceValue = nextSequence;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new RegistrationServiceError(
      'SUBMISSION_FAILED',
      `Could not allocate a unique registration ID: ${message}`
    );
  }

  const registrationId = buildRegistrationId(sequenceValue, createdAt);
  const qrToken = generateSecureQrToken();
  const regListRef = ref(services.db, 'registrations');
  const newRegRef = push(regListRef);
  const regKey = newRegRef.key;

  if (!regKey) {
    throw new RegistrationServiceError('SUBMISSION_FAILED', 'Could not allocate registration key.');
  }

  const selectedDepts = departments.filter((d) => input.selectedDepartments.includes(d.id));

  const record: RegistrationRecord = {
    registrationId,
    qrToken,
    fullName: input.fullName.trim(),
    age: Number(input.age),
    gender: input.gender || 'prefer_not_to_say',
    mobile: normalizedMobile,
    ...(input.email.trim() ? { email: input.email.trim() } : {}),
    houseName: input.houseName.trim(),
    place: input.place.trim(),
    ...(input.emergencyContact.trim()
      ? { emergencyContact: input.emergencyContact.trim() }
      : {}),
    hasMedicalConditions: Boolean(input.hasMedicalConditions),
    medicalConditions: input.hasMedicalConditions ? input.medicalConditions : [],
    ...(input.hasMedicalConditions && input.medicalNotes.trim()
      ? { medicalNotes: input.medicalNotes.trim() }
      : {}),
    selectedDepartments: selectedDepts.map((d) => d.id),
    selectedDepartmentNamesEn: selectedDepts.map((d) => d.nameEn),
    selectedDepartmentNamesMl: selectedDepts.map((d) => d.nameMl),
    bloodDonationWillingness: input.bloodDonationWillingness || 'no',
    ...(input.bloodGroup ? { bloodGroup: input.bloodGroup } : {}),
    status: 'registered',
    language,
    campEdition: CAMP_EDITION_CODE,
    createdAt,
  };

  try {
    await update(ref(services.db), {
      [`registrations/${regKey}`]: record,
      [`registrationLocks/${dedupeKey}`]: {
        registrationId,
        createdAt,
      },
      [`qrIndex/${qrToken}`]: {
        registrationId,
        regKey,
        status: 'registered',
        createdAt,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.toLowerCase().includes('permission_denied') || message.toLowerCase().includes('permission')) {
      throw new RegistrationServiceError(
        'DATABASE_WRITE_REJECTED',
        'Firebase rejected the registration write. Check the registration lock and database security rules.'
      );
    }
    throw new RegistrationServiceError('SUBMISSION_FAILED', message);
  }

  return {
    ...record,
    regKey,
  };
}

export function subscribeAuthState(callback: (user: User | null) => void): Unsubscribe {
  const services = getFirebaseServices();
  if (!services) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(services.auth, callback);
}

export async function signInStaff(email: string, password: string): Promise<User> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase is not configured.');
  }
  const cred = await signInWithEmailAndPassword(services.auth, email.trim(), password);
  return cred.user;
}

export async function signOutStaff(): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  await signOut(services.auth);
}

export async function checkIsAdmin(uid: string): Promise<boolean> {
  const services = getFirebaseServices();
  if (!services) return false;
  try {
    const snap = await get(ref(services.db, `admins/${uid}`));
    return snap.exists() && snap.val() === true;
  } catch {
    return false;
  }
}

export function subscribeRegistrations(
  onData: (records: RegistrationRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const services = getFirebaseServices();
  if (!services) {
    onData([]);
    return () => {};
  }

  const regRef = ref(services.db, 'registrations');
  return onValue(
    regRef,
    (snapshot) => {
      const val = snapshot.val() as Record<string, RegistrationRecord> | null;
      if (!val) {
        onData([]);
        return;
      }
      const list = Object.entries(val)
        .map(([regKey, item]) => ({
          ...item,
          regKey,
        }))
        .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
      onData(list);
    },
    (err) => {
      onError(err);
    }
  );
}

export async function markRegistrationCheckedIn(
  regKey: string,
  qrToken: string
): Promise<void> {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase is not configured.');

  await update(ref(services.db), {
    [`registrations/${regKey}/status`]: 'checked_in',
    [`qrIndex/${qrToken}/status`]: 'checked_in',
  });
}

export async function saveBannerConfig(banner: BannerConfig): Promise<void> {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase is not configured.');
  await set(ref(services.db, 'campSettings/banner'), {
    ...banner,
    updatedAt: Date.now(),
  });
}

export async function saveHeroConfig(hero: HeroConfig): Promise<void> {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase is not configured.');
  await set(ref(services.db, 'campSettings/hero'), {
    imageUrl: hero.imageUrl.trim(),
    altText: (hero.altText ?? '').trim(),
    useCustomImage: Boolean(hero.useCustomImage),
    updatedAt: Date.now(),
  });
}

export async function saveDepartmentsConfig(
  departments: DepartmentConfig[]
): Promise<void> {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase is not configured.');
  const normalized = normalizeDepartmentsList(departments);
  const payload: Record<string, DepartmentConfig> = {};
  normalized.forEach((dept) => {
    payload[dept.id] = dept;
  });
  await set(ref(services.db, 'campSettings/departments'), payload);
}

export async function saveDoctorNamesVisibility(showDoctorNames: boolean): Promise<void> {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase is not configured.');
  await set(ref(services.db, 'campSettings/showDoctorNames'), showDoctorNames);
}

export async function saveConfirmationMessageTemplate(
  template: Pick<ConfirmationMessageTemplate, 'instructionsEn' | 'instructionsMl'>
): Promise<void> {
  const services = getFirebaseServices();
  if (!services) throw new Error('Firebase is not configured.');
  await set(ref(services.db, 'campSettings/confirmationMessage'), {
    instructionsEn: template.instructionsEn.trim(),
    instructionsMl: template.instructionsMl.trim(),
    updatedAt: Date.now(),
  });
}
