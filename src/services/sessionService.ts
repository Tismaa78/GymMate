import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { SessionStatus, TrainingSession } from '@/types';
import { toDateSafe } from '@/utils/helpers';
import { requireFirestore } from './firebase';
import { fetchGyms, fetchProfile } from './profileService';

export async function listUserSessions(userId: string): Promise<TrainingSession[]> {
  const firestore = requireFirestore();
  const q = query(
    collection(firestore, 'trainingSessions'),
    where('members', 'array-contains', userId),
    orderBy('startsAt', 'asc')
  );
  const snap = await getDocs(q);
  const sessions = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<TrainingSession, 'id'>),
  }));

  let gymsMap = new Map<string, string>();
  try {
    const gyms = await fetchGyms();
    gymsMap = new Map(gyms.map((g) => [g.id, g.name]));
  } catch {
    // Affiche gymId si le catalogue est momentanément indisponible
  }

  await Promise.all(
    sessions.map(async (session) => {
      const partnerId = session.members.find((m) => m !== userId) || userId;
      session.gymName = gymsMap.get(session.gymId) || session.gymId;
      try {
        session.partner = (await fetchProfile(partnerId)) || undefined;
      } catch {
        session.partner = undefined;
      }
    })
  );

  return sessions;
}

export async function updateSessionStatus(
  sessionId: string,
  newStatus: Exclude<SessionStatus, 'planned'>
): Promise<void> {
  if (!sessionId) {
    throw new Error('Identifiant de séance invalide.');
  }

  const firestore = requireFirestore();
  const sessRef = doc(firestore, 'trainingSessions', sessionId);
  const snap = await getDoc(sessRef);
  if (!snap.exists()) {
    throw new Error('Séance introuvable.');
  }
  const data = snap.data() as Omit<TrainingSession, 'id'>;
  if (data.status !== 'planned') {
    throw new Error('Cette séance n’est plus en état planifié.');
  }
  if (newStatus === 'done') {
    const endDate = toDateSafe(data.endsAt);
    if (!endDate || Date.now() < endDate.getTime()) {
      throw new Error(
        'Une séance ne peut être marquée terminée qu’après son heure de fin.'
      );
    }
  }

  await updateDoc(sessRef, {
    status: newStatus,
    updatedAt: serverTimestamp(),
  });
}
