import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { requireFirebaseAuth } from './firebase';

export function mapFirebaseAuthError(err: any, context: 'login' | 'register'): string {
  const code = err?.code || '';

  if (code === 'auth/network-request-failed') {
    return 'Connexion réseau impossible. Vérifiez votre accès Internet et réessayez.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Trop de tentatives. Patientez quelques instants avant de réessayer.';
  }

  if (context === 'login') {
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/user-not-found' ||
      code === 'auth/wrong-password' ||
      code === 'auth/invalid-email'
    ) {
      return 'Identifiants invalides. Vérifiez votre adresse e-mail et votre mot de passe.';
    }
    return 'Connexion impossible pour le moment. Veuillez réessayer.';
  }

  if (code === 'auth/email-already-in-use') {
    return 'Cette adresse e-mail est déjà utilisée par un autre compte. Connectez-vous ou utilisez une autre adresse.';
  }
  if (code === 'auth/weak-password') {
    return 'Mot de passe trop faible : utilisez au moins 6 caractères.';
  }
  if (code === 'auth/invalid-email') {
    return 'Adresse e-mail invalide.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'L’inscription par e-mail/mot de passe n’est pas activée dans votre projet Firebase.';
  }

  return err?.message || 'Erreur lors de la création du compte.';
}

export async function registerUser(email: string, password: string): Promise<string> {
  const cleanEmail = email.trim().toLowerCase();
  const firebaseAuth = requireFirebaseAuth();
  try {
    // Ne jamais modifier silencieusement le mot de passe (pas de .trim())
    const credential = await createUserWithEmailAndPassword(
      firebaseAuth,
      cleanEmail,
      password
    );
    return credential.user.uid;
  } catch (err: any) {
    const wrapped = new Error(mapFirebaseAuthError(err, 'register')) as Error & {
      code?: string;
    };
    wrapped.code = err?.code;
    throw wrapped;
  }
}

export async function loginUser(email: string, password: string): Promise<string> {
  const cleanEmail = email.trim().toLowerCase();
  const firebaseAuth = requireFirebaseAuth();
  try {
    // Ne jamais modifier silencieusement le mot de passe (pas de .trim())
    const credential = await signInWithEmailAndPassword(
      firebaseAuth,
      cleanEmail,
      password
    );
    return credential.user.uid;
  } catch (err: any) {
    const wrapped = new Error(mapFirebaseAuthError(err, 'login')) as Error & {
      code?: string;
    };
    wrapped.code = err?.code;
    throw wrapped;
  }
}

export async function logoutUser(): Promise<void> {
  const firebaseAuth = requireFirebaseAuth();
  await signOut(firebaseAuth);
}
