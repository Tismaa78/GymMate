import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { AvailabilitySlot, Gym, LevelType, UserProfile } from '@/types';
import { isProfileComplete, isValidLevel, isValidSlot } from '@/utils/helpers';
import { requireFirestore, storage } from './firebase';

export interface ProfileEditableInput {
  displayName?: string;
  city?: string;
  level?: LevelType;
  goal?: string;
  sports?: string[];
  availability?: AvailabilitySlot[];
  bio?: string;
  photoPath?: string;
  photoUrl?: string;
}

function mapUserDoc(uid: string, raw: Record<string, any>): UserProfile {
  return {
    uid,
    displayName: typeof raw.displayName === 'string' ? raw.displayName : '',
    city: typeof raw.city === 'string' ? raw.city : '',
    level: isValidLevel(raw.level) ? raw.level : 'beginner',
    goal: typeof raw.goal === 'string' ? raw.goal : '',
    sports: Array.isArray(raw.sports) ? raw.sports.filter((s) => typeof s === 'string') : [],
    availability: Array.isArray(raw.availability)
      ? raw.availability.filter(isValidSlot)
      : [],
    bio: typeof raw.bio === 'string' ? raw.bio : '',
    gymId: typeof raw.gymId === 'string' ? raw.gymId : null,
    ...(typeof raw.photoPath === 'string' && raw.photoPath ? { photoPath: raw.photoPath } : {}),
    ...(typeof raw.photoUrl === 'string' && raw.photoUrl ? { photoUrl: raw.photoUrl } : {}),
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
  };
}

export async function fetchProfile(uid: string): Promise<UserProfile | null> {
  if (!uid) return null;
  const firestore = requireFirestore();
  const userRef = doc(firestore, 'users', uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    return null;
  }
  return mapUserDoc(snap.id, snap.data());
}

export async function createDraftProfile(
  uid: string,
  displayName: string = ''
): Promise<UserProfile> {
  const cleanName = displayName.trim();
  const firestore = requireFirestore();
  const userRef = doc(firestore, 'users', uid);
  const existingSnap = await getDoc(userRef);
  if (existingSnap.exists()) {
    return mapUserDoc(existingSnap.id, existingSnap.data());
  }

  await setDoc(userRef, {
    displayName: cleanName,
    city: '',
    level: 'beginner' as LevelType,
    goal: '',
    sports: [] as string[],
    availability: [] as AvailabilitySlot[],
    bio: '',
    gymId: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const createdSnap = await getDoc(userRef);
  if (!createdSnap.exists()) {
    throw new Error('Impossible de confirmer la création du profil dans Firestore.');
  }
  return mapUserDoc(createdSnap.id, createdSnap.data());
}

export async function saveProfile(
  uid: string,
  input: ProfileEditableInput
): Promise<UserProfile> {
  if (!uid) {
    throw new Error('Identifiant utilisateur manquant.');
  }

  const cleanedUpdate: Record<string, any> = {};
  if (input.displayName !== undefined) cleanedUpdate.displayName = input.displayName.trim();
  if (input.city !== undefined) cleanedUpdate.city = input.city.trim();
  if (input.level !== undefined) cleanedUpdate.level = input.level;
  if (input.goal !== undefined) cleanedUpdate.goal = input.goal.trim();
  if (input.sports !== undefined) {
    cleanedUpdate.sports = input.sports.map((s) => s.trim()).filter(Boolean);
  }
  if (input.availability !== undefined) {
    cleanedUpdate.availability = input.availability.map((slot) => ({
      day: Math.round(slot.day),
      startMinutes: Math.round(slot.startMinutes),
      endMinutes: Math.round(slot.endMinutes),
    }));
  }
  if (input.bio !== undefined) cleanedUpdate.bio = input.bio.trim();
  if (input.photoPath !== undefined) cleanedUpdate.photoPath = input.photoPath;
  if (input.photoUrl !== undefined) cleanedUpdate.photoUrl = input.photoUrl;

  const firestore = requireFirestore();
  const userRef = doc(firestore, 'users', uid);
  const existingSnap = await getDoc(userRef);

  if (!existingSnap.exists()) {
    await setDoc(userRef, {
      displayName: cleanedUpdate.displayName ?? '',
      city: cleanedUpdate.city ?? '',
      level: cleanedUpdate.level ?? 'beginner',
      goal: cleanedUpdate.goal ?? '',
      sports: cleanedUpdate.sports ?? [],
      availability: cleanedUpdate.availability ?? [],
      bio: cleanedUpdate.bio ?? '',
      gymId: null,
      ...(cleanedUpdate.photoPath ? { photoPath: cleanedUpdate.photoPath } : {}),
      ...(cleanedUpdate.photoUrl ? { photoUrl: cleanedUpdate.photoUrl } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    const existingData = existingSnap.data();
    await updateDoc(userRef, {
      ...cleanedUpdate,
      ...(existingData && 'email' in existingData ? { email: deleteField() } : {}),
      ...(existingData && 'uid' in existingData ? { uid: deleteField() } : {}),
      updatedAt: serverTimestamp(),
    });
  }

  const updatedSnap = await getDoc(userRef);
  if (!updatedSnap.exists()) {
    throw new Error('Impossible de relire le profil après sauvegarde.');
  }
  return mapUserDoc(updatedSnap.id, updatedSnap.data());
}

export async function selectUserGym(uid: string, gymId: string): Promise<UserProfile> {
  if (!uid || !gymId) {
    throw new Error('Utilisateur ou salle de sport invalide.');
  }

  const current = await fetchProfile(uid);
  if (!current) {
    throw new Error('Votre profil sportif doit être créé avant de choisir une salle.');
  }
  if (!isProfileComplete(current)) {
    throw new Error(
      'Votre profil sportif est incomplet. Complétez toutes les informations obligatoires avant de choisir une salle.'
    );
  }
  if (current.gymId && current.gymId !== gymId) {
    throw new Error('Votre salle de sport est déjà définie et ne peut pas être modifiée dans le socle.');
  }

  const firestore = requireFirestore();
  const gymSnap = await getDoc(doc(firestore, 'gyms', gymId));
  if (!gymSnap.exists()) {
    throw new Error('Cette salle de sport n’existe pas dans le catalogue.');
  }

  const userRef = doc(firestore, 'users', uid);
  await updateDoc(userRef, {
    gymId,
    updatedAt: serverTimestamp(),
  });

  const updatedSnap = await getDoc(userRef);
  if (!updatedSnap.exists()) {
    throw new Error('Impossible de confirmer la sélection de la salle.');
  }
  return mapUserDoc(updatedSnap.id, updatedSnap.data());
}

export async function fetchGyms(): Promise<Gym[]> {
  const firestore = requireFirestore();
  const snap = await getDocs(collection(firestore, 'gyms'));
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: String(data.name || ''),
      city: String(data.city || ''),
      address: String(data.address || ''),
      ...(typeof data.latitude === 'number' ? { latitude: data.latitude } : {}),
      ...(typeof data.longitude === 'number' ? { longitude: data.longitude } : {}),
      createdAt: data.createdAt ?? null,
    };
  });
}

export async function fetchGymById(gymId: string): Promise<Gym | null> {
  if (!gymId) return null;
  const firestore = requireFirestore();
  const snap = await getDoc(doc(firestore, 'gyms', gymId));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    id: snap.id,
    name: String(data.name || ''),
    city: String(data.city || ''),
    address: String(data.address || ''),
    ...(typeof data.latitude === 'number' ? { latitude: data.latitude } : {}),
    ...(typeof data.longitude === 'number' ? { longitude: data.longitude } : {}),
    createdAt: data.createdAt ?? null,
  };
}

export async function listGymMembers(
  gymId: string,
  currentUserId: string
): Promise<UserProfile[]> {
  if (!gymId) return [];
  const firestore = requireFirestore();
  const membersQuery = query(
    collection(firestore, 'users'),
    where('gymId', '==', gymId)
  );
  const snap = await getDocs(membersQuery);
  return snap.docs
    .filter((d) => d.id !== currentUserId)
    .map((d) => mapUserDoc(d.id, d.data()));
}

export interface PickedAvatarAsset {
  uri: string;
  mimeType?: string | null;
  fileSize?: number | null;
}

export async function uploadUserAvatar(
  uid: string,
  asset: PickedAvatarAsset
): Promise<{
  photoPath: string;
  photoUrl: string;
  storageUploaded: boolean;
  firestoreUpdated: boolean;
}> {
  let type = asset.mimeType || '';
  let size = asset.fileSize ?? 0;
  let bytes: Uint8Array;

  if (Platform.OS !== 'web') {
    const file = new File(asset.uri);
    type = asset.mimeType ?? file.type ?? 'image/jpeg';
    size = file.size ?? asset.fileSize ?? 0;
    bytes = new Uint8Array(await file.arrayBuffer());
  } else {
    const response = await fetch(asset.uri);
    const blob = await response.blob();
    type = asset.mimeType || blob.type || 'image/jpeg';
    size = asset.fileSize ?? blob.size;
    bytes = new Uint8Array(await blob.arrayBuffer());
  }

  if (type === 'image/jpg') type = 'image/jpeg';

  if (!['image/jpeg', 'image/png'].includes(type) || size > 3 * 1024 ** 2) {
    throw new Error('Choisissez un JPEG ou PNG de 3 Mio maximum.');
  }

  if (!storage) {
    throw new Error('Firebase Storage n’est pas initialisé.');
  }

  const path = `avatars/${uid}/photo`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, bytes, { contentType: type });
  const photoUrl = await getDownloadURL(storageRef);

  try {
    const firestore = requireFirestore();
    await updateDoc(doc(firestore, 'users', uid), {
      photoPath: path,
      photoUrl,
      updatedAt: serverTimestamp(),
    });
    return {
      photoPath: path,
      photoUrl,
      storageUploaded: true,
      firestoreUpdated: true,
    };
  } catch {
    return {
      photoPath: path,
      photoUrl,
      storageUploaded: true,
      firestoreUpdated: false,
    };
  }
}

export async function retrySavePhotoPath(
  uid: string,
  photoPath: string,
  photoUrl?: string
): Promise<boolean> {
  const firestore = requireFirestore();
  await updateDoc(doc(firestore, 'users', uid), {
    photoPath,
    ...(photoUrl ? { photoUrl } : {}),
    updatedAt: serverTimestamp(),
  });
  return true;
}
