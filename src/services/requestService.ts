import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { Relation, TrainingRequest } from '@/types';
import { getPairId, PARIS_TIME_ZONE, toDateSafe } from '@/utils/helpers';
import { requireFirestore } from './firebase';
import { fetchProfile } from './profileService';

export interface CreateRequestInput {
  requestId?: string;
  senderId: string;
  receiverId: string;
  sport: string;
  startsAt: Date;
  endsAt: Date;
  message?: string;
}

export interface CreateRequestResult {
  requestId: string;
  alreadyExisted: boolean;
}

export interface RespondRequestResult {
  outcome: 'accepted' | 'rejected' | 'already_processed';
  pairId?: string;
  sessionId?: string;
}

export function generateRequestId(): string {
  const firestore = requireFirestore();
  return doc(collection(firestore, 'trainingRequests')).id;
}

export async function createTrainingRequest(
  input: CreateRequestInput
): Promise<CreateRequestResult> {
  const cleanSport = input.sport.trim();
  const cleanMessage = (input.message || '').trim();

  if (!input.senderId || !input.receiverId) {
    throw new Error('Expéditeur ou destinataire manquant.');
  }
  if (input.senderId === input.receiverId) {
    throw new Error('Vous ne pouvez pas vous envoyer une demande d’entraînement à vous-même.');
  }
  if (!cleanSport) {
    throw new Error('Veuillez sélectionner un sport autorisé.');
  }
  if (cleanMessage.length > 500) {
    throw new Error('Le message ne doit pas dépasser 500 caractères.');
  }
  if (!(input.startsAt instanceof Date) || isNaN(input.startsAt.getTime())) {
    throw new Error('La date de début est invalide.');
  }
  if (!(input.endsAt instanceof Date) || isNaN(input.endsAt.getTime())) {
    throw new Error('La date de fin est invalide.');
  }
  if (input.startsAt.getTime() <= Date.now()) {
    throw new Error('Le créneau proposé doit être strictement dans le futur.');
  }
  if (input.endsAt.getTime() <= input.startsAt.getTime()) {
    throw new Error('L’heure de fin doit être strictement postérieure à l’heure de début.');
  }

  const [senderProfile, receiverProfile] = await Promise.all([
    fetchProfile(input.senderId),
    fetchProfile(input.receiverId),
  ]);

  if (!senderProfile || !senderProfile.gymId) {
    throw new Error('Votre profil doit être rattaché à une salle avant d’envoyer une demande.');
  }
  if (!receiverProfile) {
    throw new Error('Le membre destinataire est introuvable ou inaccessible.');
  }
  if (!receiverProfile.gymId || receiverProfile.gymId !== senderProfile.gymId) {
    throw new Error('Impossible d’envoyer une demande à un membre d’une autre salle de sport.');
  }

  const requestId = input.requestId || generateRequestId();
  const members = [input.senderId, input.receiverId];

  const firestore = requireFirestore();
  const reqRef = doc(firestore, 'trainingRequests', requestId);

  const existingSnap = await getDoc(reqRef);
  if (existingSnap.exists()) {
    return { requestId, alreadyExisted: true };
  }

  await setDoc(reqRef, {
    senderId: input.senderId,
    receiverId: input.receiverId,
    members,
    gymId: senderProfile.gymId,
    sport: cleanSport,
    startsAt: Timestamp.fromDate(input.startsAt),
    endsAt: Timestamp.fromDate(input.endsAt),
    timeZone: PARIS_TIME_ZONE,
    message: cleanMessage,
    status: 'pending',
    createdAt: serverTimestamp(),
    respondedAt: null,
  });

  return { requestId, alreadyExisted: false };
}

export async function listReceivedRequests(userId: string): Promise<TrainingRequest[]> {
  const firestore = requireFirestore();
  const q = query(
    collection(firestore, 'trainingRequests'),
    where('receiverId', '==', userId),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(q);
  const list = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<TrainingRequest, 'id'>),
  }));

  await Promise.all(
    list.map(async (item) => {
      try {
        item.otherUser = (await fetchProfile(item.senderId)) || undefined;
      } catch {
        item.otherUser = undefined;
      }
    })
  );

  return list;
}

export async function listSentRequests(userId: string): Promise<TrainingRequest[]> {
  const firestore = requireFirestore();
  const q = query(
    collection(firestore, 'trainingRequests'),
    where('senderId', '==', userId),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(q);
  const list = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<TrainingRequest, 'id'>),
  }));

  await Promise.all(
    list.map(async (item) => {
      try {
        item.otherUser = (await fetchProfile(item.receiverId)) || undefined;
      } catch {
        item.otherUser = undefined;
      }
    })
  );

  return list;
}

export async function respondToTrainingRequest(
  requestId: string,
  newStatus: 'accepted' | 'rejected',
  userId: string
): Promise<RespondRequestResult> {
  if (!requestId || !userId) {
    throw new Error('Paramètres de décision invalides.');
  }

  const firestore = requireFirestore();
  const reqRef = doc(firestore, 'trainingRequests', requestId);

  if (newStatus === 'rejected') {
    return runTransaction(firestore, async (transaction) => {
      const reqSnap = await transaction.get(reqRef);
      if (!reqSnap.exists()) {
        throw new Error('Demande introuvable.');
      }
      const reqData = reqSnap.data() as Omit<TrainingRequest, 'id'>;
      if (reqData.receiverId !== userId) {
        throw new Error('Seul le destinataire peut refuser cette demande.');
      }
      if (reqData.status === 'rejected') {
        return { outcome: 'already_processed' as const };
      }
      if (reqData.status !== 'pending') {
        throw new Error('Cette demande a déjà été acceptée.');
      }

      transaction.update(reqRef, {
        status: 'rejected',
        respondedAt: serverTimestamp(),
      });

      return { outcome: 'rejected' as const };
    });
  }

  return runTransaction(firestore, async (transaction) => {
    const reqSnap = await transaction.get(reqRef);
    if (!reqSnap.exists()) {
      throw new Error('Demande introuvable.');
    }

    const reqData = reqSnap.data() as Omit<TrainingRequest, 'id'>;
    if (reqData.receiverId !== userId) {
      throw new Error('Seul le destinataire peut accepter cette demande.');
    }

    const pairId = getPairId(reqData.senderId, reqData.receiverId);
    const relationRef = doc(firestore, 'relations', pairId);
    const chatRef = doc(firestore, 'chats', pairId);
    const sessionRef = doc(firestore, 'trainingSessions', requestId);

    const [relationSnap, chatSnap, sessionSnap] = await Promise.all([
      transaction.get(relationRef),
      transaction.get(chatRef),
      transaction.get(sessionRef),
    ]);

    if (
      reqData.status === 'accepted' &&
      relationSnap.exists() &&
      chatSnap.exists() &&
      sessionSnap.exists()
    ) {
      return {
        outcome: 'already_processed' as const,
        pairId,
        sessionId: requestId,
      };
    }

    if (reqData.status !== 'pending') {
      throw new Error('Cette demande n’est plus en attente.');
    }

    const startsDate = toDateSafe(reqData.startsAt);
    if (!startsDate || startsDate.getTime() <= Date.now()) {
      throw new Error(
        'Le créneau de cette demande est expiré. Proposez un nouveau créneau.'
      );
    }

    const sortedMembers = [reqData.senderId, reqData.receiverId].sort();

    transaction.update(reqRef, {
      status: 'accepted',
      respondedAt: serverTimestamp(),
    });

    if (!relationSnap.exists()) {
      transaction.set(relationRef, {
        members: sortedMembers,
        gymId: reqData.gymId,
        sourceRequestId: requestId,
        createdAt: serverTimestamp(),
      });
    }

    if (!chatSnap.exists()) {
      transaction.set(chatRef, {
        relationId: pairId,
        members: sortedMembers,
        createdAt: serverTimestamp(),
      });
    }

    if (!sessionSnap.exists()) {
      transaction.set(sessionRef, {
        requestId,
        relationId: pairId,
        members: sortedMembers,
        gymId: reqData.gymId,
        sport: reqData.sport,
        startsAt: reqData.startsAt,
        endsAt: reqData.endsAt,
        timeZone: reqData.timeZone || PARIS_TIME_ZONE,
        status: 'planned',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      outcome: 'accepted' as const,
      pairId,
      sessionId: requestId,
    };
  });
}

export async function listUserRelations(userId: string): Promise<Relation[]> {
  const firestore = requireFirestore();
  const q = query(
    collection(firestore, 'relations'),
    where('members', 'array-contains', userId)
  );
  const snap = await getDocs(q);
  const relations = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Relation, 'id'>),
  }));

  await Promise.all(
    relations.map(async (rel) => {
      const partnerId = rel.members.find((m) => m !== userId) || userId;
      try {
        rel.partner = (await fetchProfile(partnerId)) || undefined;
      } catch {
        rel.partner = undefined;
      }
    })
  );

  relations.sort((a, b) => {
    const da = toDateSafe(a.createdAt)?.getTime() ?? 0;
    const dbTime = toDateSafe(b.createdAt)?.getTime() ?? 0;
    return dbTime - da;
  });

  return relations;
}

export async function fetchRelationBetweenUsers(
  uidA: string,
  uidB: string
): Promise<Relation | null> {
  const pairId = getPairId(uidA, uidB);
  if (!pairId) return null;

  const firestore = requireFirestore();
  const snap = await getDoc(doc(firestore, 'relations', pairId));
  if (!snap.exists()) return null;
  return {
    id: snap.id,
    ...(snap.data() as Omit<Relation, 'id'>),
  };
}
