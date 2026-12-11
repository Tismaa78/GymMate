# Cahier de Recette Obligatoire — GymMate (p. 30)

Ce tableau recense les **12 tests obligatoires (T01 à T12)** ainsi que les **4 vérifications complémentaires (T13 à T16)** exigées pour la soutenance.

> **Légende des statuts** :
> - `OK` : exécuté et vérifié sur environnement réel / script vérifié.
> - `À tester (mobile / Firebase)` : code et règles implémentés et compilés sans erreur ; exécution finale sur téléphone(s) physique(s) et/ou simulateur de règles Firebase Console à réaliser avant le passage oral avec capture à l’appui.

---

## 1. Tests obligatoires T01 à T12

| ID | Préconditions | Étapes | Résultat attendu | Résultat observé | Statut | Preuve / Correction |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| **T01** | Compte A (Lina) créé sur Firebase Auth + profil complet + `gym_sqy`, app lancée sur mobile avec `initializeAuth` + `getReactNativePersistence(AsyncStorage)`. | 1. Se connecter avec A.<br>2. Fermer complètement l’app (kill process).<br>3. Relancer l’app. | Session restaurée automatiquement via `onAuthStateChanged`, profil Firestore relu sans repasser par l’onboarding. | Persistance explicite implémentée dans `src/services/firebase.ts` (`getReactNativePersistence(AsyncStorage)`). Non exécutable sur téléphone physique depuis le poste de dev. | **À tester (mobile)** | À capturer sur téléphone : relance directe sur l’onglet *Découvrir* avec Lina. |
| **T02** | Comptes A (Lina) et B (Sami) prêts sur le même projet Firebase. | 1. Se connecter avec A, visiter *Découvrir*, *Demandes*, *Séances*, *Messages*.<br>2. Se déconnecter (`signOut`).<br>3. Se connecter avec B sur le même appareil. | Aucune donnée, erreur ni historique de A n’apparaît chez B ; écoutes nettoyées et requêtes obsolètes ignorées. | Nettoyage d’état au changement d’UID implémenté dans `AuthContext.tsx` (`requestSeqRef` + `activeUidRef`) et tous les onglets (`seqRef`, reset des listes). | **À tester (mobile / Firebase)** | À vérifier après déploiement des règles + captures A puis B. |
| **T03** | A (Lina) et B (Sami) à `gym_sqy` ; C (Nora) à `gym_paris`. | 1. Connecté en A, ouvrir *Découvrir*.<br>2. Tenter d’ouvrir `/member/{uidC}` (lecture directe de C). | A voit B dans *Découvrir* ; C n’apparaît pas et la lecture directe de `users/{uidC}` renvoie `permission-denied` côté Firebase. | Requête `where('gymId', '==', gymId)` sans fallback local + règle `users.read` stricte par `gymId` + écran *Accès refusé* dans `member/[id].tsx`. | **À tester (Firebase + Console)** | Joindre capture *Découvrir* (B visible, C absent) + résultat *Simulated read denied* dans Firebase Rules Playground pour C. |
| **T04** | A connecté, sur la fiche de B (`gym_sqy`). | 1. Remplir un créneau futur (ex. demain 18:30–19:30) et un message.<br>2. Appuyer deux fois rapidement sur *Envoyer la demande*. | Bouton verrouillé immédiatement (`submittingRef` + `disabled`), un seul document `trainingRequests/{requestId}` créé, arrivée sur *Envoyées*. | Verrou synchrone + ID stable généré une fois implémentés dans `src/app/request/new.tsx` et `requestService.ts`. | **À tester (Firebase)** | Capture de l’onglet *Envoyées* et de la collection `trainingRequests` (1 seul doc). |
| **T05** | A connecté à `gym_sqy`, C à `gym_paris`. | 1. Tenter une demande à soi-même (`targetUserId = uidA`).<br>2. Tenter une demande vers C (`gym_paris`).<br>3. Tenter une date passée ou `endsAt <= startsAt`. | L’interface bloque chaque cas ET les règles Firestore (`trainingRequests.create`) refusent toute écriture directe correspondante. | Validations client dans `requestService.ts` + `request/new.tsx` et validations serveur dans `firestore.rules` (`receiverId != auth.uid`, même `gymId`, `startsAt > request.time`, `endsAt > startsAt`). | **À tester (Firebase + Rules Playground)** | Joindre capture des messages d’erreur + refus Rules Playground sur les 3 écritures invalides. |
| **T06** | A et B sans relation préalable ; A envoie une 1re demande `pending` à B. | 1. B ouvre *Demandes → Reçues*.<br>2. B clique sur *Refuser*.<br>3. Vérifier Firestore. | `status: 'rejected'`, `respondedAt` renseigné ; aucune relation dans `relations/`, aucun chat dans `chats/`, aucune séance dans `trainingSessions/`. | `createTrainingRequest` ne crée plus de chat ; `respondToTrainingRequest('rejected')` met uniquement à jour `status` et `respondedAt`. | **À tester (Firebase)** | Capture de la demande `Refusée` + collections `relations`/`chats`/`trainingSessions` vides pour la paire. |
| **T07** | Demande `pending` valide de A vers B. | 1. B clique sur *Accepter la séance*.<br>2. Rejouer une tentative d’acceptation sur la même demande (ou double clic). | Transaction atomique créant 1 `relations/{pairId}`, 1 `chats/{pairId}`, 1 `trainingSessions/{requestId}` ; la 2e tentative retourne `already_processed` sans doublon. | `runTransaction` (lectures puis écritures) + contrôle idempotent + vérification `getAfter()` dans `firestore.rules`. | **À tester (Firebase)** | Captures des 4 documents dans Firestore (1 seule séance d’ID = `requestId`). |
| **T08** | A et B ont déjà une relation, un chat avec messages et une 1re séance. | 1. A envoie une 2e demande future à B.<br>2. B accepte cette 2e demande.<br>3. Vérifier relation, chat, messages et séances. | La relation et le chat existants sont conservés (`createdAt` inchangé), l’historique de messages est intact, une 2e séance (`sessionId = requestId2`) est créée. | Correction majeure appliquée dans `requestService.ts` : `if (!chatSnap.exists()) transaction.set(chatRef, ...)` au lieu d’écraser le chat. | **À tester (Firebase)** | Capture de *Mes séances* (2 séances) + `chats/{pairId}` (`createdAt` inchangé) + messages conservés. |
| **T09** | Deux appareils / sessions : A et B dans la conversation `/chat/{pairId}`. | 1. A envoie un message à B.<br>2. B répond à A sans actualiser.<br>3. Quitter et rouvrir le chat. | Les messages apparaissent en temps réel dans l’ordre chronologique via `onSnapshot` (50 derniers), et l’historique est retrouvé à la réouverture. | `subscribeToMessages` (`orderBy('createdAt', 'desc')`, `limit(50)`, `.reverse()`) + `writeBatch` (`messages/{id}` + `lastMessage`/`updatedAt`). | **À tester (2 sessions Firebase)** | Captures côte à côte des 2 appareils + sous-collection `chats/{pairId}/messages`. |
| **T10** | Chat actif entre A et B (`pairId = uidA__uidB`), C (Nora) connectée. | 1. C tente d’ouvrir `/chat/{pairId}` (lecture `chats/{pairId}` et `messages`).<br>2. C tente d’écrire un message dans `chats/{pairId}/messages` (Rules Playground / test contrôlé). | Firebase renvoie `permission-denied` en lecture ET en écriture ; l’écran affiche *Conversation non autorisée*. | `verifyChatAccess` + règles strictes sur `chats/{pairId}` et `messages/{messageId}` vérifiant l’appartenance à `relations/{pairId}` et `chats/{pairId}`. | **À tester (Firebase + Rules Playground)** | Capture écran *Accès refusé* chez C + captures *Simulated get/create denied* dans Rules Playground. |
| **T11** | Compte A connecté, demande `pending` de A vers B, chat A/B existant. | 1. Tester une écriture dans `chats/{pairId}/messages` avec `senderId = uidB` alors que connecté en A.<br>2. Tester une mise à jour `status: 'accepted'` sur `trainingRequests/{reqId}` par l’expéditeur A. | Firebase refuse les deux écritures (`permission-denied`). | Règles `messages.create` (`senderId == request.auth.uid`) et `trainingRequests.update` (`request.auth.uid == resource.data.receiverId`). | **À tester (Rules Playground / Émulateur)** | Captures des 2 refus dans Firebase Rules Playground. |
| **T12** | Demande `pending` reçue par B. | 1. Couper le réseau sur l’appareil de B.<br>2. Cliquer sur *Accepter la séance*.<br>3. Rétablir le réseau et cliquer à nouveau sur *Accepter la séance*. | Erreur réseau affichée (aucun succès fictif), puis la reprise crée exactement 1 relation, 1 chat et 1 séance sans doublon. | Suppression de tout fallback silencieux dans `requestService.ts` + idempotence dans `runTransaction`. | **À tester (mobile / réseau coupé)** | Capture du bandeau d’erreur hors ligne + résultat propre après reconnexion. |

---

## 2. Vérifications complémentaires (p. 30)

| ID | Scénario | Résultat attendu | Statut |
| :--- | :--- | :--- | :---: |
| **T13** | Annulation d’une séance `planned` par A ou B | Statut passe à `cancelled` dans *Historique*, visible chez les deux après actualisation ; la relation et le chat restent actifs. | **À tester (Firebase)** |
| **T14** | Fin de séance (`planned → done`) | Bouton bloqué avant `endsAt` et écriture `done` refusée par `firestore.rules` (`request.time >= resource.data.endsAt`) ; autorisée après `endsAt`. | **À tester (Firebase + Rules Playground)** |
| **T15** | Accès direct à `/chat/{pairId}` avant la 1re acceptation | `verifyChatAccess` ne trouve ni relation ni chat et affiche *Conversation introuvable* sans rien créer. | **À tester (Firebase)** |
| **T16** | Nettoyage des écoutes `onSnapshot` et stabilité des IDs | Au démontage ou changement de compte/chat, `unsubscribe()` est appelé et `messages` est vidé. `pairId`, `sessionId = requestId`, `requestId` et `messageId` restent stables. | **Vérifié dans le code + tests unitaires** |

---

## 3. Tests techniques réellement exécutés sur le poste

| Vérification | Commande | Résultat observé | Statut |
| :--- | :--- | :--- | :---: |
| Compilation TypeScript stricte | `npx tsc --noEmit` | 0 erreur (les 4 `TS2493` sur `segments[1]` sont corrigées). | **OK** |
| Validation logique métier & règles/index | `node scripts/testCoreRules.mjs` | Voir résultats complets en fin de livraison (tests `getPairId`, validation profil/créneaux, fuseau `Europe/Paris`, index composites, absence d’`email` dans les profils). | **OK** |
| Installation reproductible sur copie propre | `npm ci` + `npx tsc --noEmit` dans un dossier temporaire propre | Installation complète depuis `package-lock.json` et compilation sans erreur. | **OK** |

---

## 4. Procédure pour produire les preuves négatives Firestore (T03, T10, T11, T14)

Dans la console Firebase → **Firestore Database → Règles → Rules Playground** (avec les nouvelles règles publiées) :
1. **T03 (Lecture directe C par A)** : `get` sur `/users/{uidC}`, authentifié avec `uid = uidA` → **Refusé**.
2. **T10a (Lecture chat A/B par C)** : `get` sur `/chats/{uidA__uidB}/messages/msg1`, authentifié avec `uid = uidC` → **Refusé**.
3. **T10b (Écriture chat A/B par C)** : `create` sur `/chats/{uidA__uidB}/messages/msg1`, authentifié avec `uid = uidC` → **Refusé**.
4. **T11a (Faux `senderId`)** : `create` sur `/chats/{uidA__uidB}/messages/msgFake` avec `{ senderId: uidB, text: "test", createdAt: request.time }`, authentifié avec `uid = uidA` → **Refusé**.
5. **T11b (Acceptation par expéditeur)** : `update` sur `/trainingRequests/{reqId}` (`status: "accepted"`), authentifié avec `uid = uidA` (l’expéditeur) → **Refusé**.
6. **T14 (`done` avant la fin)** : `update` sur `/trainingSessions/{reqId}` (`status: "done"` alors que `endsAt` est dans le futur) → **Refusé**.
