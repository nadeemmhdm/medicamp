import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { defineSecret, defineString } from 'firebase-functions/params';
import { onRequest } from 'firebase-functions/v2/https';
import QRCode from 'qrcode';

if (getApps().length === 0) {
  const firebaseConfig = process.env.FIREBASE_CONFIG
    ? JSON.parse(process.env.FIREBASE_CONFIG)
    : {};
  initializeApp(firebaseConfig);
}

const ACCESS_TOKEN = defineSecret('WHATSAPP_ACCESS_TOKEN');
const PHONE_NUMBER_ID = defineString('WHATSAPP_PHONE_NUMBER_ID', { default: '' });
const GRAPH_API_VERSION = defineString('WHATSAPP_GRAPH_API_VERSION', {
  default: 'v22.0',
});

const DEFAULT_INSTRUCTIONS = {
  en: 'Please bring a valid government ID proof copy (e.g., Aadhaar card copy) when attending the medical camp.',
  ml: 'മെഡിക്കൽ ക്യാമ്പിൽ പങ്കെടുക്കുമ്പോൾ ഏതെങ്കിലും സർക്കാർ തിരിച്ചറിയൽ രേഖയുടെ പകർപ്പ് (ഉദാഹരണത്തിന് ആധാർ കാർഡ് കോപ്പി) കൈയിൽ കരുതുക.',
};

const allowedOrigins = [
  'https://poomukham.org',
  'https://www.poomukham.org',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

function isValidRegistrationKey(id) {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id);
}

function sendJson(res, status, body) {
  res.status(status).set('Cache-Control', 'no-store').json(body);
}

function getIdFromPath(pathname, includeSend = false) {
  const path = pathname.replace(/^\/api/, '');
  const match = path.match(
    includeSend
      ? /^\/medical-camp\/confirmations\/([A-Za-z0-9_-]{1,128})\/send\/?$/
      : /^\/medical-camp\/confirmations\/([A-Za-z0-9_-]{1,128})(?:\/verify)?\/?$/
  );
  return match?.[1] ?? null;
}

function publicConfirmation(value) {
  return {
    id: value.id,
    full_name: value.full_name,
    whatsapp_number: value.whatsapp_number,
    registration_data: {
      registration_id: value.registration_data.registration_id,
      full_name: value.registration_data.full_name,
      age: value.registration_data.age,
      gender: value.registration_data.gender,
      whatsapp_number: value.registration_data.whatsapp_number,
      camp_date: value.registration_data.camp_date,
    },
    status: value.status,
    link_active: value.link_active,
    ...(typeof value.verified_at === 'number' ? { verified_at: value.verified_at } : {}),
    instructions_en: value.instructions_en,
    instructions_ml: value.instructions_ml,
    qr_code_url_or_data: value.qr_code_url_or_data,
  };
}

async function handlePublicApi(req, res) {
  const id = getIdFromPath(req.path);
  if (!id) {
    sendJson(res, 400, { error: 'A valid registration ID is required.' });
    return;
  }

  const confirmationRef = getDatabase().ref(`registrationConfirmations/${id}`);
  if (req.method === 'GET' && /\/verify\/?$/.test(req.path)) {
    sendJson(res, 405, { error: 'Use POST to verify a registration.' });
    return;
  }

  if (req.method === 'GET') {
    const snapshot = await confirmationRef.get();
    if (!snapshot.exists()) {
      sendJson(res, 404, { error: 'Registration confirmation not found.' });
      return;
    }
    const confirmation = snapshot.val();
    if (
      confirmation.link_active !== true &&
      confirmation.status !== 'verified'
    ) {
      sendJson(res, 410, { error: 'This registration link is no longer active.' });
      return;
    }
    sendJson(res, 200, { confirmation: publicConfirmation(confirmation) });
    return;
  }

  if (req.method !== 'POST' || !/\/verify\/?$/.test(req.path)) {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const result = await confirmationRef.transaction((current) => {
    if (!current || current.link_active !== true) return;
    if (current.status !== 'pending' && current.status !== 'confirmed') return;
    return {
      ...current,
      status: 'verified',
      link_active: false,
      verified_at: Date.now(),
    };
  });

  if (!result.committed || !result.snapshot.exists()) {
    const current = result.snapshot.val();
    if (current?.status === 'verified' && current?.link_active === false) {
      sendJson(res, 200, {
        confirmation: publicConfirmation(current),
        already_verified: true,
      });
      return;
    }
    sendJson(res, 409, { error: 'This registration link is no longer active.' });
    return;
  }

  sendJson(res, 200, { confirmation: publicConfirmation(result.snapshot.val()) });
}

async function requireAdmin(req) {
  const authorization = req.get('Authorization') ?? '';
  const match = authorization.match(/^Bearer (.+)$/);
  if (!match) return false;

  let decoded;
  try {
    decoded = await getAuth().verifyIdToken(match[1]);
  } catch {
    return false;
  }

  const adminSnapshot = await getDatabase().ref(`admins/${decoded.uid}`).get();
  return adminSnapshot.val() === true;
}

async function handleWhatsAppSend(req, res) {
  const id = getIdFromPath(req.path, true);
  if (!id) {
    sendJson(res, 400, { error: 'A valid registration ID is required.' });
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  if (!(await requireAdmin(req))) {
    sendJson(res, 403, { error: 'Administrator access is required.' });
    return;
  }

  const token = ACCESS_TOKEN.value().trim();
  const phoneNumberId = PHONE_NUMBER_ID.value().trim();
  if (!token || !phoneNumberId) {
    sendJson(res, 503, {
      code: 'WHATSAPP_NOT_CONFIGURED',
      error: 'WhatsApp Cloud API credentials are not configured.',
    });
    return;
  }

  const confirmationRef = getDatabase().ref(`registrationConfirmations/${id}`);
  const snapshot = await confirmationRef.get();
  if (!snapshot.exists()) {
    sendJson(res, 404, { error: 'Save the confirmation details before sending.' });
    return;
  }
  const confirmation = snapshot.val();
  if (confirmation.status === 'verified' || confirmation.link_active !== true) {
    sendJson(res, 409, { error: 'This registration link has already been verified.' });
    return;
  }

  const recipient = `91${String(confirmation.whatsapp_number).replace(/\D/g, '')}`;
  const verificationUrl = confirmation.qr_code_url_or_data;
  const qrBuffer = await QRCode.toBuffer(verificationUrl, {
    type: 'png',
    width: 640,
    margin: 2,
    errorCorrectionLevel: 'M',
  });

  const formData = new FormData();
  formData.append('messaging_product', 'whatsapp');
  formData.append('file', new Blob([qrBuffer], { type: 'image/png' }), 'camp-registration-qr.png');
  const version = GRAPH_API_VERSION.value().trim() || 'v22.0';
  const uploadResponse = await fetch(
    `https://graph.facebook.com/${version}/${phoneNumberId}/media`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    }
  );
  const uploadBody = await uploadResponse.json();
  if (!uploadResponse.ok || typeof uploadBody.id !== 'string') {
    console.error('WhatsApp media upload failed:', uploadBody);
    sendJson(res, 502, { error: 'WhatsApp could not accept the QR image.' });
    return;
  }

  const message = [
    '🌿 *POOMUKHAM CHARITABLE TRUST*',
    '🏥 *MEDICAL CAMP | രജിസ്ട്രേഷൻ സ്ഥിരീകരണം*',
    '',
    `പ്രിയ *${confirmation.full_name}*,`,
    '',
    '✅ Your registration is confirmed.',
    'മെഡിക്കൽ ക്യാമ്പിലേക്കുള്ള നിങ്ങളുടെ രജിസ്ട്രേഷൻ സ്ഥിരീകരിച്ചു.',
    '',
    '🧾 *REGISTRATION DETAILS*',
    `🆔 Registration ID: ${confirmation.registration_data.registration_id}`,
    `📅 Camp date: ${confirmation.registration_data.camp_date}`,
    '',
    '🔐 *CHECK-IN LINK*',
    'Keep this link and the attached QR pass ready at the camp:',
    verificationUrl,
    '',
    '📋 *IMPORTANT INSTRUCTIONS / പ്രധാന നിർദ്ദേശങ്ങൾ*',
    `🇬🇧 ${confirmation.instructions_en}`,
    `🇮🇳 ${confirmation.instructions_ml}`,
    '',
    'We look forward to welcoming you.',
    'ക്യാമ്പിൽ നിങ്ങളെ സ്വാഗതം ചെയ്യുന്നു.',
    '',
    '— *Poomukham Medical Camp Team*',
    '*പൂമുഖം മെഡിക്കൽ ക്യാമ്പ് ടീം*',
  ].join('\n');
  const textResponse = await fetch(
    `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'text',
        text: { body: message, preview_url: false },
      }),
    }
  );
  const textBody = await textResponse.json();
  if (!textResponse.ok) {
    console.error('WhatsApp confirmation text failed:', textBody);
    sendJson(res, 502, { error: 'WhatsApp could not deliver the confirmation.' });
    return;
  }

  const imageResponse = await fetch(
    `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'image',
        image: { id: uploadBody.id },
      }),
    }
  );
  const imageBody = await imageResponse.json();
  if (!imageResponse.ok) {
    console.error('WhatsApp QR image send failed:', imageBody);
    sendJson(res, 502, { error: 'WhatsApp sent the confirmation but could not deliver the QR image.' });
    return;
  }

  const updateResult = await confirmationRef.transaction((current) => {
    if (!current || current.link_active !== true || current.status === 'verified') return;
    return { ...current, status: 'confirmed' };
  });
  sendJson(res, 200, {
    status: updateResult.snapshot.val()?.status ?? 'confirmed',
    message_ids: [
      textBody.messages?.[0]?.id ?? null,
      imageBody.messages?.[0]?.id ?? null,
    ],
  });
}

export const medicalCampApi = onRequest(
  {
    region: 'asia-south1',
    cors: allowedOrigins,
  },
  async (req, res) => {
    try {
      await handlePublicApi(req, res);
    } catch (error) {
      console.error('Medical camp API request failed:', error);
      sendJson(res, 500, { error: 'The registration service is temporarily unavailable.' });
    }
  }
);

export const sendWhatsAppConfirmation = onRequest(
  {
    region: 'asia-south1',
    cors: allowedOrigins,
    secrets: [ACCESS_TOKEN],
  },
  async (req, res) => {
    try {
      await handleWhatsAppSend(req, res);
    } catch (error) {
      console.error('WhatsApp confirmation request failed:', error);
      sendJson(res, 500, { error: 'The WhatsApp confirmation could not be sent.' });
    }
  }
);
