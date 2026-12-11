const rawApiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim() || '';
const rawAuthDomain = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || '';
const rawProjectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim() || '';
const rawAppId = process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim() || '';
const rawStorageBucket = process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || '';

const PLACEHOLDERS = new Set([
  'your_api_key_here',
  'your_project_id',
  'your_project_id.firebaseapp.com',
  '1:1234567890:web:abcdef123456',
]);

function isValidEnvValue(value: string): boolean {
  return Boolean(value) && !PLACEHOLDERS.has(value);
}

export const firebaseConfig = {
  apiKey: rawApiKey,
  authDomain: rawAuthDomain,
  projectId: rawProjectId,
  storageBucket:
    rawStorageBucket || (isValidEnvValue(rawProjectId) ? `${rawProjectId}.firebasestorage.app` : ''),
  appId: rawAppId,
};

export const missingFirebaseEnvVars: string[] = [
  !isValidEnvValue(rawApiKey) ? 'EXPO_PUBLIC_FIREBASE_API_KEY' : null,
  !isValidEnvValue(rawAuthDomain) ? 'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN' : null,
  !isValidEnvValue(rawProjectId) ? 'EXPO_PUBLIC_FIREBASE_PROJECT_ID' : null,
  !isValidEnvValue(rawAppId) ? 'EXPO_PUBLIC_FIREBASE_APP_ID' : null,
].filter((v): v is string => v !== null);

export const isFirebaseConfigValid = missingFirebaseEnvVars.length === 0;
