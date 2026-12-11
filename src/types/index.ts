export type LevelType = 'beginner' | 'intermediate' | 'advanced';

export interface AvailabilitySlot {
  day: number; // entier de 1 (Lundi) à 7 (Dimanche)
  startMinutes: number; // 0 <= startMinutes < endMinutes <= 1440
  endMinutes: number;
}

/**
 * Profil sportif stocké dans Firestore sous users/{uid}.
 * L'UID est déduit du chemin du document (doc.id) et l'email reste uniquement dans Firebase Auth.
 */
export interface UserProfile {
  uid: string;
  displayName: string;
  city: string;
  level: LevelType;
  goal: string;
  sports: string[];
  availability: AvailabilitySlot[];
  bio: string;
  gymId: string | null;
  photoPath?: string;
  photoUrl?: string;
  createdAt: any;
  updatedAt: any;
}

export interface Gym {
  id: string;
  name: string;
  city: string;
  address: string;
  latitude?: number;
  longitude?: number;
  distance?: number;
  createdAt?: any;
}

export type RequestStatus = 'pending' | 'accepted' | 'rejected';

export interface TrainingRequest {
  id: string;
  senderId: string;
  receiverId: string;
  members: string[];
  gymId: string;
  sport: string;
  startsAt: any;
  endsAt: any;
  timeZone: string;
  message: string;
  status: RequestStatus;
  createdAt: any;
  respondedAt: any | null;
  // Champs résolus pour l'affichage côté client uniquement
  otherUser?: UserProfile;
}

export interface Relation {
  id: string; // pairId canonique : [uidA, uidB].sort().join('__')
  members: string[];
  gymId: string;
  sourceRequestId: string;
  createdAt: any;
  partner?: UserProfile;
}

export type SessionStatus = 'planned' | 'done' | 'cancelled';

export interface TrainingSession {
  id: string; // égal au requestId d'origine
  requestId: string;
  relationId: string;
  members: string[];
  gymId: string;
  sport: string;
  startsAt: any;
  endsAt: any;
  timeZone: string;
  status: SessionStatus;
  createdAt: any;
  updatedAt: any;
  partner?: UserProfile;
  gymName?: string;
}

export interface Chat {
  id: string; // pairId canonique
  relationId: string;
  members: string[];
  createdAt: any;
  lastMessage?: string;
  updatedAt?: any;
  partner?: UserProfile;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  createdAt: any;
}
