# Journal de Suivi Pédagogique & Préparation Soutenance — GymMate

Projet fil rouge React Native + Expo + TypeScript + Firebase.  
**Auteure pédagogique** : DIGINOVA | Hanane SADEG  
**Projet** : `mon-premier-projet` (GymMate)

---

## 1. Différence fondamentale : App Expo / Projet Firebase / Identité Auth

Pour éviter toute confusion lors de la soutenance :
- **L’application Expo (`mon-premier-projet`)** est le client mobile React Native + TypeScript exécuté sur le téléphone (Expo Go / build natif). Elle contient l’interface, la navigation Expo Router et les appels au SDK JS Firebase.
- **Le projet Firebase** (identifié par son `projectId`, ex. `gymmate-366c5`) est le backend cloud partagé par tous les appareils. L’application Web déclarée dans la console sert uniquement à fournir la configuration du SDK JS (`apiKey`, `authDomain`, `projectId`, `appId`) au client Expo.
- **L’identité Firebase Auth** représente un utilisateur connecté (e-mail, mot de passe haché, jeton JWT et `uid` unique). Son profil sportif partageable est stocké séparément dans Cloud Firestore sous `users/{uid}`, **sans l’adresse e-mail**.

---

## 2. Synthèse réelle des Jalons (J1 à J10)

| Jalon | Intitulé | État code & vérifications | Reste à valider sur appareil / console |
| :--- | :--- | :--- | :--- |
| **J1** | Démarrer | ✅ Terminé (`_layout.tsx`, `SafeAreaProvider`, écrans lisibles) | Capture mobile Expo Go |
| **J2** | Interagir | ✅ Terminé (`MemberCard`, `PrimaryButton`, `EmptyState`, formulaires validés par champ, anti-double clic) | Vérification clavier sur téléphone |
| **J3** | Naviguer | ✅ Terminé (5 onglets, routes paramétrées, `+not-found.tsx`, protection des routes hors `(tabs)`, 4 `TS2493` corrigées) | Test liens directs et retour arrière sur mobile |
| **J4** | Connecter | ✅ Terminé (`firebaseConfig.ts`, `initializeAuth` + `getReactNativePersistence(AsyncStorage)`, isolation stricte du mode local) | Test T01 (fermeture/relance complète sur téléphone) |
| **J5** | Identifier | ✅ Terminé (Auth email/password, `users/{uid}` sans `email`, reprise en cas d’échec du brouillon, édition des horaires) | Test T02 (passage A → B sur même appareil) |
| **J6** | Découvrir | ✅ Terminé (`where('gymId', '==', gymId)`, exclusion de soi-même, choix unique de salle, suppression du seed client auto) | Création console des 3 `gyms` + test T03 |
| **J7** | Demander | ✅ Terminé (`Timestamp`, `Europe/Paris`, date/heures libres, ID stable anti-doublon, retrait de `ensureChatExists`) | Tests T04 et T05 sur Firebase |
| **J8** | Relier | ✅ Terminé (`runTransaction`, préservation chat/relation à la 2e acceptation, section *Mes relations*, `cancelled`/`done`) | Tests T06, T07, T08, T12, T13, T14 |
| **J9** | Échanger | ✅ Terminé (`verifyChatAccess` relation + chat, `onSnapshot` 50 derniers, `writeBatch` atomique, nettoyage des écoutes) | Tests T09, T10, T15, T16 sur 2 sessions |
| **J10** | Livrer | ✅ Terminé (`firestore.rules` avec `getAfter()`, `firestore.indexes.json` nettoyé, `firebase.json`, `README.md`, `docs/`) | Publication règles/index + captures finales + démo orale |

---

## 3. Difficultés rencontrées et corrections réelles appliquées

1. **4 erreurs TypeScript `TS2493` dans `src/app/_layout.tsx`**
   - *Cause* : avec `typedRoutes: true` dans Expo Router, `useSegments()` renvoie une union de tuples incluant des tuples de longueur 1 (`['index']`). L’accès direct `segments[1]` échouait à la compilation alors que l’ancien suivi indiquait que `tsc` était valide.
   - *Correction* : typage explicite `const segmentList: readonly string[] = rawSegments` puis lecture sécurisée `segmentList[0] ?? ''` et `segmentList[1] ?? ''`, et protection de toutes les routes privées hors `(tabs)` (`member`, `request`, `chat`, `explore`).
2. **Mélange silencieux entre Firebase et données locales (mode hybride dangereux)**
   - *Cause* : les anciens services (`profileService`, `requestService`, `sessionService`, `chatService`) attrapaient les erreurs Firestore (notamment `permission-denied`) et renvoyaient silencieusement des données fictives ou du cache local, masquant les vrais refus de sécurité et simulant de faux succès.
   - *Correction* : suppression complète des données fictives et des fallbacks locaux des services (`profileService`, `requestService`, `sessionService`, `chatService`). L’application est 100 % connectée à Firebase : toute erreur remonte à l’écran avec un bouton *Réessayer*.
3. **Persistance mobile Firebase Auth non configurée**
   - *Cause* : `@react-native-async-storage/async-storage` était installé mais `firebase.ts` utilisait simplement `getAuth(app)` sans `initializeAuth(..., { persistence: getReactNativePersistence(AsyncStorage) })`.
   - *Correction* : configuration explicite mobile (`getReactNativePersistence(AsyncStorage)`) et Web (`browserLocalPersistence`) avec gestion de `auth/already-initialized`.
4. **Création prématurée et écrasement du chat lors d’une 2e acceptation**
   - *Cause* : `createTrainingRequest` et la fiche membre créaient le document `chats/{pairId}` avant toute acceptation, et `respondToTrainingRequest` réécrivait le document `chats/{pairId}` à chaque acceptation (`transaction.set(..., { merge: true })` avec `createdAt: serverTimestamp()`).
   - *Correction* : suppression de `ensureChatExists` ; `chats/{pairId}` est créé **uniquement** dans `runTransaction` lors de la première acceptation (`if (!chatSnap.exists())`), préservant `createdAt`, `lastMessage` et l’historique de messages lors des séances suivantes.
5. **Règles Firestore trop permissives et index composite invalide**
   - *Cause* : les règles autorisaient `users` en lecture globale, `chats` en écriture à tout connecté et la modification de comptes démo ; `firestore.indexes.json` contenait un index composite à un seul champ (`messages.createdAt`).
   - *Correction* : réécriture complète de `firestore.rules` avec clés exactes, `getAfter()` pour la cohérence transactionnelle, distinction `get`/`list` sur `relations` et `chats`, immutabilité de `gymId` et des messages, et nettoyage de `firestore.indexes.json`.
6. **Déconnexion sur Web et éditeur de créneaux figé**
   - *Cause* : `Alert.alert` avec callbacks ne s’exécutait pas sous `react-native-web` ; les horaires de disponibilités et de proposition de séance étaient figés à des heures rondes.
   - *Correction* : gestion dédiée `Platform.OS === 'web'` + éditeurs complets de date (`AAAA-MM-JJ`) et d’horaires (`HH:MM`).

---

## 4. Préparation de la soutenance orale (p. 31–32)

### Déroulé de la démonstration en direct (2 sessions sur le même `projectId`)
1. **Session 1 — Lina (A, `gym_sqy`)** : ouvre *Découvrir*, voit **Sami (B)**, ne voit pas **Nora (C)**. Ouvre la fiche de Sami : montrer l’absence de chat avant acceptation.
2. **Proposition** : Lina propose un créneau futur (date + heures en `Europe/Paris` + message) → arrive sur *Envoyées* (`pending`).
3. **Session 2 — Sami (B, `gym_sqy`)** : ouvre *Demandes → Reçues* et clique sur **Accepter la séance**.
4. **Preuve Firestore** : montrer dans la console la demande `accepted`, `relations/{pairId}`, `trainingSessions/{requestId}` et `chats/{pairId}`.
5. **Chat en direct** : Lina et Sami s’envoient un message dans chaque sens sans rafraîchir (temps réel `onSnapshot`).
6. **Test négatif avec Nora (C, `gym_paris`)** : montrer le refus Firebase en lecture et écriture sur le chat A/B (écran *Accès refusé* + Rules Playground).

### Points techniques clés à expliquer à l’oral
- **`onAuthStateChanged` & persistance mobile** : l’écouteur Auth est la seule source de vérité ; sur mobile `initializeAuth` reçoit `getReactNativePersistence(AsyncStorage)` pour restaurer le jeton après fermeture complète ; à chaque changement d’UID, un compteur monotone (`requestSeqRef`) annule les réponses asynchrones tardives de l’ancien compte.
- **Filtre de salle & règle Firestore** : les règles ne filtrent pas à la place du client. Le client exécute `where('gymId', '==', profile.gymId)` ET la règle `users.read` vérifie que le document lu a le même `gymId` non nul que le profil du lecteur (`userDoc(request.auth.uid).data.gymId == resource.data.gymId`).
- **`runTransaction` & `getAfter()`** : dans la transaction, toutes les lectures (`reqSnap`, `relationSnap`, `chatSnap`, `sessionSnap`) précèdent les écritures. Côté sécurité, `getAfter()` permet aux règles de vérifier que la demande acceptée, la relation, le chat et la séance existent et ont des participants/créneaux cohérents à la fin de la transaction (y compris lors de la 2e acceptation où `relation` et `chat` existent déjà).
- **`pairId` et `sessionId` stables** : `pairId = [uidA, uidB].sort().join('__')` garantit une seule relation et un seul chat par binôme quel que soit l’ordre expéditeur/destinataire ; `sessionId = requestId` garantit qu’une demande acceptée deux fois en concurrence ne crée qu’une seule séance.
- **`onSnapshot` & nettoyage** : `chat/[id].tsx` vérifie d’abord `chats/{pairId}` et `relations/{pairId}`, puis souscrit aux 50 derniers messages (`orderBy('createdAt', 'desc'), limit(50)`) inversés en ordre chronologique. Le `return () => cleanupSubscription()` dans `useEffect` désabonne l’écoute et vide les messages au démontage ou au changement de chat/compte.

### Bug réel choisi pour la présentation au jury
- **Bug** : écrasement de `chats/{pairId}` lors d’une 2e acceptation + création prématurée du chat dès la demande.
- **Code corrigé** : `src/services/requestService.ts` (`if (!chatSnap.exists()) transaction.set(chatRef, ...)` et suppression de `ensureChatExists`) + `firestore.rules` (`chats.create` exigeant `existsAfter(/relations/{pairId})`).
- **Tests qui confirment la correction** : **T06** (refus ne crée aucun chat), **T08** (2e séance conserve `chats/{pairId}.createdAt` et l’historique de messages) et **T15** (accès direct au chat avant acceptation introuvable).

---

## 5. Limites connues et état des bonus
- **Changement de salle** : volontairement retiré du parcours principal du socle (et interdit dans `firestore.rules` une fois `gymId` fixé) car son impact sur les relations/séances existantes dépasse le périmètre du socle.
- **Pagination au-delà de 50 messages** : hors socle (limite fixée à 50 derniers messages conformément à J9).
- **Bonus présents dans le code** : géolocalisation indicative (`expo-location` dans `select-gym.tsx`), avatar photo (`expo-image-picker` / `expo-file-system` / `storage.rules` dans `profile.tsx`), filtres par sport et recherche sur *Découvrir*. Le parcours principal fonctionne intégralement sans activer ces options.
