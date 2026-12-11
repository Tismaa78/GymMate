import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { Auth, browserLocalPersistence, getAuth, initializeAuth, Persistence } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';
import { FirebaseStorage, getStorage } from 'firebase/storage';
import { firebaseConfig, isFirebaseConfigValid, missingFirebaseEnvVars } from './firebaseConfig';

type ReactNativePersistenceFactory = (storage: typeof AsyncStorage) => Persistence;

function createAuthInstance(app: FirebaseApp): Auth {
  try {
    if (Platform.OS === 'web') {
      return initializeAuth(app, {
        persistence: browserLocalPersistence,
      });
    }

    const getReactNativePersistence = (
      FirebaseAuth as unknown as {
        getReactNativePersistence?: ReactNativePersistenceFactory;
      }
    ).getReactNativePersistence;

    if (typeof getReactNativePersistence === 'function') {
      return initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      });
    }

    return getAuth(app);
  } catch (error: any) {
    if (error?.code === 'auth/already-initialized') {
      return getAuth(app);
    }
    throw error;
  }
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;
let firebaseInitError: string | null = null;

if (isFirebaseConfigValid) {
  try {
    appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    authInstance = createAuthInstance(appInstance);
    dbInstance = getFirestore(appInstance);
    storageInstance = getStorage(appInstance);
  } catch (error: any) {
    firebaseInitError =
      error?.message || 'Erreur lors de l’initialisation du SDK Firebase.';
  }
} else {
  firebaseInitError = `Configuration Firebase incomplète dans .env.local. Variables manquantes : ${missingFirebaseEnvVars.join(', ')}.`;
}

export const firebaseApp = appInstance;
export const auth = authInstance;
export const db = dbInstance;
export const storage = storageInstance;
export { isFirebaseConfigValid, firebaseInitError, missingFirebaseEnvVars };

export function requireFirebaseAuth(): Auth {
  if (!isFirebaseConfigValid || !authInstance) {
    throw new Error(
      firebaseInitError || 'Firebase Authentication n’est pas configuré.'
    );
  }
  return authInstance;
}

export function requireFirestore(): Firestore {
  if (!isFirebaseConfigValid || !dbInstance) {
    throw new Error(firebaseInitError || 'Cloud Firestore n’est pas configuré.');
  }
  return dbInstance;
}
