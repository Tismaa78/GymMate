import { AvailabilitySlot, LevelType, UserProfile } from '@/types';

export const PARIS_TIME_ZONE = 'Europe/Paris';

/**
 * Calcule la distance approximative en kilomètres (à vol d'oiseau) entre deux coordonnées GPS.
 */
export function km(a: number, b: number, c: number, d: number): number {
  const rad = Math.PI / 180;
  const x = (d - b) * rad * Math.cos(((a + c) * rad) / 2);
  return 6371 * Math.hypot(x, (c - a) * rad);
}

/**
 * Génère l'identifiant canonique unique pour une paire d'utilisateurs.
 * Trie les identifiants pour garantir que getPairId(A, B) === getPairId(B, A).
 */
export function getPairId(uidA: string, uidB: string): string {
  if (!uidA || !uidB) return '';
  return [uidA, uidB].sort().join('__');
}

/**
 * Convertit un Timestamp Firestore, Date, nombre ou ISO string en objet Date valide (ou null).
 */
export function toDateSafe(rawDate: any): Date | null {
  if (!rawDate) return null;
  if (rawDate instanceof Date) {
    return isNaN(rawDate.getTime()) ? null : rawDate;
  }
  if (typeof rawDate?.toDate === 'function') {
    const d = rawDate.toDate();
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof rawDate?.seconds === 'number') {
    const d = new Date(rawDate.seconds * 1000);
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(rawDate);
  return isNaN(d.getTime()) ? null : d;
}

export function isPastDate(rawDate: any, nowMs: number = Date.now()): boolean {
  const d = toDateSafe(rawDate);
  if (!d) return false;
  return d.getTime() <= nowMs;
}

/**
 * Traduction française des niveaux sportifs.
 */
export function getLevelLabel(level: LevelType): string {
  switch (level) {
    case 'beginner':
      return 'Débutant';
    case 'intermediate':
      return 'Intermédiaire';
    case 'advanced':
      return 'Avancé';
    default:
      return level;
  }
}

/**
 * Conversion d'un numéro de jour (1-7) en libellé français.
 */
export function getDayLabel(dayNumber: number): string {
  const days = [
    'Lundi',
    'Mardi',
    'Mercredi',
    'Jeudi',
    'Vendredi',
    'Samedi',
    'Dimanche',
  ];
  return days[dayNumber - 1] || `Jour ${dayNumber}`;
}

export function getShortDayLabel(dayNumber: number): string {
  const days = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  return days[dayNumber - 1] || `J${dayNumber}`;
}

/**
 * Convertit des minutes depuis minuit en chaîne d'heure lisible (ex: 1080 -> "18 h 00" ou "18 h 30").
 */
export function formatMinutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')} h ${String(mins).padStart(2, '0')}`;
}

/**
 * Convertit des minutes depuis minuit en chaîne "HH:MM" pour les champs d'édition.
 */
export function minutesToHHMM(minutes: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(minutes)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/**
 * Parse une saisie "HH:MM" (ou "HHhMM" / "HH") en minutes (0..1440), ou retourne null si invalide.
 */
export function parseTimeToMinutes(raw: string): number | null {
  const trimmed = raw.trim().toLowerCase().replace('h', ':');
  const match = /^(\d{1,2})(?::(\d{1,2}))?$/.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = match[2] !== undefined ? Number(match[2]) : 0;
  if (!Number.isInteger(hours) || !Number.isInteger(mins)) return null;
  if (mins < 0 || mins > 59) return null;
  if (hours === 24 && mins === 0) return 1440;
  if (hours < 0 || hours > 23) return null;
  return hours * 60 + mins;
}

/**
 * Formate un créneau de minutes en plage lisible (ex: "18 h 00 - 19 h 30").
 */
export function formatSlotTime(startMinutes: number, endMinutes: number): string {
  return `${formatMinutesToTime(startMinutes)} - ${formatMinutesToTime(endMinutes)}`;
}

function getParisDayKey(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: PARIS_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate()
    ).padStart(2, '0')}`;
  }
}

/**
 * Formate une date/timestamp Firestore dans le fuseau Europe/Paris ("Aujourd'hui", "Demain", "ven. 18 sept.").
 */
export function formatDateLabel(rawDate: any): string {
  const date = toDateSafe(rawDate);
  if (!date) return '';

  const now = new Date();
  const todayKey = getParisDayKey(now);
  const tomorrowKey = getParisDayKey(new Date(now.getTime() + 24 * 3600 * 1000));
  const yesterdayKey = getParisDayKey(new Date(now.getTime() - 24 * 3600 * 1000));
  const targetKey = getParisDayKey(date);

  if (targetKey === todayKey) return "Aujourd'hui";
  if (targetKey === tomorrowKey) return 'Demain';
  if (targetKey === yesterdayKey) return 'Hier';

  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: PARIS_TIME_ZONE,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(date);
  } catch {
    return date.toLocaleDateString('fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }
}

export function formatTimeInParis(rawDate: any): string {
  const date = toDateSafe(rawDate);
  if (!date) return '—';
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: PARIS_TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
}

/**
 * Formate un créneau complet dans le fuseau Europe/Paris (ex: "Demain · 18:00 - 19:30 (Europe/Paris)").
 */
export function formatSlotFull(startsAt: any, endsAt: any): string {
  const startDate = toDateSafe(startsAt);
  const endDate = toDateSafe(endsAt);

  if (!startDate || !endDate) {
    return 'Créneau défini';
  }

  const dateLabel = formatDateLabel(startDate);
  const startStr = formatTimeInParis(startDate);
  const endStr = formatTimeInParis(endDate);
  return `${dateLabel} · ${startStr} - ${endStr}`;
}

/**
 * Formate une heure pour un message de chat ("18:30") ou "Envoi…" si le serverTimestamp est en attente.
 */
export function formatChatTime(rawDate: any): string {
  if (!rawDate) return 'Envoi…';
  const date = toDateSafe(rawDate);
  if (!date) return 'Envoi…';
  return formatTimeInParis(date);
}

/**
 * Validation basique de format email.
 */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidSlot(slot: AvailabilitySlot): boolean {
  return (
    Number.isInteger(slot.day) &&
    slot.day >= 1 &&
    slot.day <= 7 &&
    Number.isInteger(slot.startMinutes) &&
    Number.isInteger(slot.endMinutes) &&
    slot.startMinutes >= 0 &&
    slot.startMinutes < slot.endMinutes &&
    slot.endMinutes <= 1440
  );
}

export function isValidLevel(level: any): level is LevelType {
  return level === 'beginner' || level === 'intermediate' || level === 'advanced';
}

export function isProfileComplete(profile: UserProfile | null | undefined): boolean {
  if (!profile) return false;
  const name = (profile.displayName || '').trim();
  const city = (profile.city || '').trim();
  const goal = (profile.goal || '').trim();
  const bio = (profile.bio || '').trim();

  return (
    name.length >= 2 &&
    name.length <= 40 &&
    city.length >= 2 &&
    city.length <= 60 &&
    isValidLevel(profile.level) &&
    goal.length >= 1 &&
    goal.length <= 120 &&
    Array.isArray(profile.sports) &&
    profile.sports.length >= 1 &&
    Array.isArray(profile.availability) &&
    profile.availability.length >= 1 &&
    profile.availability.every(isValidSlot) &&
    bio.length <= 280
  );
}

export function formatFirestoreError(err: any, fallback: string): string {
  const code = err?.code || '';
  if (code === 'permission-denied') {
    return 'Accès refusé par les règles de sécurité Firebase.';
  }
  if (code === 'unavailable' || code === 'network-request-failed') {
    return 'Connexion réseau indisponible. Vérifiez votre connexion et réessayez.';
  }
  if (code === 'failed-precondition') {
    return 'Opération impossible dans l’état actuel des données (ou index Firestore manquant).';
  }
  if (code === 'not-found') {
    return 'Ressource introuvable.';
  }
  return err?.message || fallback;
}

export function getAvatarBgColor(identifier?: string): string {
  const palette = [
    '#252320',
    '#C84B24',
    '#1F6B48',
    '#2B4C65',
    '#9A5B0C',
    '#6B344D',
  ];
  if (!identifier) return palette[0];
  let hash = 0;
  for (let i = 0; i < identifier.length; i++) {
    hash = identifier.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % palette.length;
  return palette[index];
}
