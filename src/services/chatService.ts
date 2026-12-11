import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Chat, ChatMessage, Relation } from '@/types';
import { formatFirestoreError, toDateSafe } from '@/utils/helpers';
import { requireFirestore } from './firebase';
import { fetchProfile } from './profileService';

export type ChatAccessResult =
  | {
      status: 'ok';
      chat: Chat;
      relation: Relation;
      partnerId: string;
    }
  | { status: 'not_found' }
  | { status: 'permission_denied' }
  | { status: 'network_error'; message: string };

export async function listUserChats(userId: string): Promise<Chat[]> {
  const firestore = requireFirestore();
  const q = query(
    collection(firestore, 'chats'),
    where('members', 'array-contains', userId)
  );
  const snap = await getDocs(q);
  const chats = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Chat, 'id'>),
  }));

  await Promise.all(
    chats.map(async (chat) => {
      const partnerId = chat.members.find((m) => m !== userId) || userId;
      try {
        chat.partner = (await fetchProfile(partnerId)) || undefined;
      } catch {
        chat.partner = undefined;
      }
    })
  );

  chats.sort((a, b) => {
    const ta = toDateSafe(a.updatedAt || a.createdAt)?.getTime() ?? 0;
    const tb = toDateSafe(b.updatedAt || b.createdAt)?.getTime() ?? 0;
    return tb - ta;
  });

  return chats;
}

export async function verifyChatAccess(
  chatId: string,
  userId: string
): Promise<ChatAccessResult> {
  if (!chatId || !userId) {
    return { status: 'not_found' };
  }

  try {
    const firestore = requireFirestore();
    const [chatSnap, relationSnap] = await Promise.all([
      getDoc(doc(firestore, 'chats', chatId)),
      getDoc(doc(firestore, 'relations', chatId)),
    ]);

    if (!chatSnap.exists() || !relationSnap.exists()) {
      return { status: 'not_found' };
    }

    const chat = {
      id: chatSnap.id,
      ...(chatSnap.data() as Omit<Chat, 'id'>),
    };
    const relation = {
      id: relationSnap.id,
      ...(relationSnap.data() as Omit<Relation, 'id'>),
    };

    if (
      !Array.isArray(chat.members) ||
      !Array.isArray(relation.members) ||
      !chat.members.includes(userId) ||
      !relation.members.includes(userId)
    ) {
      return { status: 'permission_denied' };
    }

    const partnerId = chat.members.find((m) => m !== userId) || '';
    return { status: 'ok', chat, relation, partnerId };
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      return { status: 'permission_denied' };
    }
    return {
      status: 'network_error',
      message: formatFirestoreError(
        err,
        'Impossible de vérifier l’accès à cette conversation.'
      ),
    };
  }
}

export function generateMessageId(chatId: string): string {
  const firestore = requireFirestore();
  return doc(collection(firestore, 'chats', chatId, 'messages')).id;
}

export async function sendChatMessage(
  chatId: string,
  senderId: string,
  text: string,
  messageId?: string
): Promise<string> {
  const cleanText = text.trim();
  if (!cleanText || cleanText.length > 1000) {
    throw new Error('Le message doit contenir entre 1 et 1 000 caractères.');
  }
  if (!chatId || !senderId) {
    throw new Error('Conversation ou expéditeur invalide.');
  }

  const stableMessageId = messageId || generateMessageId(chatId);
  const firestore = requireFirestore();
  const msgRef = doc(firestore, 'chats', chatId, 'messages', stableMessageId);
  const chatRef = doc(firestore, 'chats', chatId);

  const batch = writeBatch(firestore);
  batch.set(msgRef, {
    senderId,
    text: cleanText,
    createdAt: serverTimestamp(),
  });
  batch.update(chatRef, {
    lastMessage: cleanText,
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
  return stableMessageId;
}

export function subscribeToMessages(
  chatId: string,
  onUpdate: (messages: ChatMessage[]) => void,
  onError: (err: any) => void
): Unsubscribe {
  const firestore = requireFirestore();
  const q = query(
    collection(firestore, 'chats', chatId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          senderId: String(data.senderId || ''),
          text: String(data.text || ''),
          createdAt: data.createdAt ?? null,
        };
      });
      onUpdate(rows.reverse());
    },
    (error) => {
      onError(error);
    }
  );
}
