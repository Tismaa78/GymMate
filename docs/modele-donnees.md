# Modèle de Données Cloud Firestore — GymMate

Ce document décrit les collections, identifiants, champs, contraintes de validation et relations utilisés dans GymMate en mode Firebase (J4 à J10).

---

## Vue d’ensemble des relations

```mermaid
erDiagram
    GYMS ||--o{ USERS : "gymId"
    USERS ||--o{ TRAINING_REQUESTS : "senderId / receiverId"
    TRAINING_REQUESTS ||--|| TRAINING_SESSIONS : "sessionId = requestId"
    TRAINING_REQUESTS }o--|| RELATIONS : "sourceRequestId / pairId"
    RELATIONS ||--|| CHATS : "relationId = pairId"
    CHATS ||--o{ MESSAGES : "sous-collection"
```

---

## 1. Collection `gyms/{gymId}`
- **ID** : clé stable administrateur (`gym_sqy`, `gym_versailles`, `gym_paris`).
- **Accès** : lecture par tout utilisateur authentifié ; écritures client interdites (`allow write: if false`).

| Champ | Type | Obligatoire | Contraintes |
| :--- | :--- | :---: | :--- |
| `name` | `string` | Oui | Nom officiel de la salle |
| `city` | `string` | Oui | Ville |
| `address` | `string` | Oui | Adresse fictive explicitement signalée |
| `latitude` | `number` | Non (bonus) | Coordonnée GPS indicative |
| `longitude` | `number` | Non (bonus) | Coordonnée GPS indicative |
| `createdAt` | `Timestamp` | Oui | Date serveur |

---

## 2. Collection `users/{uid}`
- **ID** : **exactement l’UID Firebase Auth** (déduit de `doc.id`, jamais dupliqué dans les champs).
- **Sécurité** : **aucun champ `email`** dans Firestore (l’e-mail reste dans Firebase Auth). Lecture autorisée au propriétaire ou aux membres de la **même salle non nulle**. Écriture réservée au propriétaire. `createdAt` et `gymId` (une fois fixé) sont immuables.

| Champ | Type | Obligatoire | Contraintes |
| :--- | :--- | :---: | :--- |
| `displayName` | `string` | Oui | 2 à 40 caractères (0..40 en brouillon) |
| `city` | `string` | Oui | 2 à 60 caractères (0..60 en brouillon) |
| `level` | `string` | Oui | `'beginner' \| 'intermediate' \| 'advanced'` |
| `goal` | `string` | Oui | 1 à 120 caractères (0..120 en brouillon) |
| `sports` | `string[]` | Oui | Au moins 1 sport lors du choix de salle (max 10) |
| `availability` | `AvailabilitySlot[]` | Oui | Au moins 1 créneau `{ day: 1..7, startMinutes: 0..1439, endMinutes: 1..1440, startMinutes < endMinutes }` |
| `bio` | `string` | Oui | Chaîne vide ou 280 caractères max |
| `gymId` | `string \| null` | Oui | `null` en brouillon ; doit exister dans `gyms/{gymId}` et devient immuable une fois fixé |
| `photoPath` | `string` | Non (bonus) | `avatars/{uid}/photo` uniquement |
| `photoUrl` | `string` | Non (bonus) | URL de téléchargement Storage (≤ 2048 car.) |
| `createdAt` | `Timestamp` | Oui | `serverTimestamp()`, immuable |
| `updatedAt` | `Timestamp` | Oui | `serverTimestamp()` à chaque mise à jour |

---

## 3. Collection `trainingRequests/{requestId}`
- **ID** : référence auto-générée Firestore (`doc(collection(db, 'trainingRequests')).id`) créée **une seule fois** par soumission (réutilisée en cas de réessai).
- **Accès** : lecture par expéditeur ou destinataire ; création par l’expéditeur (`senderId == auth.uid`) ; réponse uniquement par le destinataire (`receiverId == auth.uid`) depuis `status == 'pending'`.

| Champ | Type | Contraintes |
| :--- | :--- | :--- |
| `senderId` | `string` | Égal à `request.auth.uid` |
| `receiverId` | `string` | Distinct de `senderId`, même `gymId` non nul |
| `members` | `string[]` | Exactement `[senderId, receiverId]` (2 UID distincts) |
| `gymId` | `string` | Identique au `gymId` des deux profils |
| `sport` | `string` | 1 à 50 caractères |
| `startsAt` | `Timestamp` | Strictement futur à la création et à l’acceptation |
| `endsAt` | `Timestamp` | Strictement supérieur à `startsAt` |
| `timeZone` | `string` | `'Europe/Paris'` |
| `message` | `string` | Facultatif, nettoyé, 0 à 500 caractères |
| `status` | `string` | `'pending'` à la création, puis `'accepted'` ou `'rejected'` |
| `createdAt` | `Timestamp` | `serverTimestamp()` |
| `respondedAt` | `Timestamp \| null` | `null` à la création, `serverTimestamp()` à la décision |

---

## 4. Collection `relations/{pairId}`
- **ID** : `pairId = [uidA, uidB].sort().join('__')` (clé canonique stable).
- **Accès** : `get` autorisé aux membres (ou à un UID inclus dans `pairId` lorsque le document n’existe pas encore, pour permettre `transaction.get()`) ; `list` aux membres ; `create` uniquement dans la transaction de première acceptation ; `update`/`delete` interdits.

| Champ | Type | Contraintes |
| :--- | :--- | :--- |
| `members` | `string[]` | Tableau canonique `[uidMin, uidMax]` |
| `gymId` | `string` | Copié depuis la demande source |
| `sourceRequestId` | `string` | ID de la demande acceptée |
| `createdAt` | `Timestamp` | `serverTimestamp()` |

---

## 5. Collection `trainingSessions/{sessionId}`
- **ID** : **égal à `requestId`** (empêche tout doublon en cas de validations concurrentes ou de reprise réseau).
- **Accès** : lecture par les membres ; création uniquement dans la transaction d’acceptation ; mise à jour limitée à `status` et `updatedAt` (`planned → cancelled` ou `planned → done` après `endsAt`).

| Champ | Type | Contraintes |
| :--- | :--- | :--- |
| `requestId` | `string` | Égal à `sessionId` |
| `relationId` | `string` | Égal au `pairId` canonique |
| `members` | `string[]` | Tableau canonique `[uidMin, uidMax]` |
| `gymId` | `string` | Copié depuis la demande (immuable) |
| `sport` | `string` | Copié depuis la demande (immuable) |
| `startsAt` | `Timestamp` | Copié depuis la demande (immuable) |
| `endsAt` | `Timestamp` | Copié depuis la demande (immuable) |
| `timeZone` | `string` | `'Europe/Paris'` (immuable) |
| `status` | `string` | `'planned' \| 'cancelled' \| 'done'` |
| `createdAt` | `Timestamp` | `serverTimestamp()` (immuable) |
| `updatedAt` | `Timestamp` | `serverTimestamp()` |

---

## 6. Collection `chats/{pairId}` et sous-collection `chats/{pairId}/messages/{messageId}`
- **ID du chat** : `pairId` canonique (identique à `relations/{pairId}`).
- **ID du message** : généré une fois côté client (`doc(collection(...)).id`) pour garantir l’idempotence en cas de réessai.
- **Accès** :
  - `chats/{pairId}` : créé uniquement lors de la **première acceptation** (jamais recréé/écrasé lors d’une 2e acceptation) ; mise à jour limitée à `lastMessage` + `updatedAt` par un membre de la relation.
  - `messages/{messageId}` : lecture et création réservées aux membres d’un chat lié à une relation existante ; `senderId == request.auth.uid`, `text` de 1 à 1000 caractères, `createdAt == request.time` ; **immuables** (`update`/`delete` interdits).

---

## 7. Index composites (`firestore.indexes.json`)

| Collection | Champs indexés | Requête associée |
| :--- | :--- | :--- |
| `trainingRequests` | `receiverId ASC`, `createdAt DESC` | `listReceivedRequests(uid)` |
| `trainingRequests` | `senderId ASC`, `createdAt DESC` | `listSentRequests(uid)` |
| `trainingSessions` | `members ARRAY_CONTAINS`, `startsAt ASC` | `listUserSessions(uid)` |

*(L’ancien index invalide mono-champ sur `messages.createdAt` a été supprimé : Firestore gère automatiquement les index simples.)*
