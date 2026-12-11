# GymMate — Trouve ton partenaire de sport

> **Projet fil rouge React Native + Expo + TypeScript + Firebase**  
> Formation React Native + Firebase (DIGINOVA | Hanane SADEG)

GymMate met en relation les sportifs inscrits dans une **même salle de sport** pour proposer des séances d’entraînement sur des créneaux précis, confirmer une séance de façon atomique (relation + séance + chat) et discuter en temps réel après acceptation.

---

## 1. Fonctionnalités réellement terminées

### Socle obligatoire (J1 à J10)
- **Navigation & protection des routes (J1–J3)** : parcours complet Bienvenue → Connexion/Inscription → Profil sportif → Choix unique de salle → 5 onglets (`Découvrir`, `Demandes`, `Séances`, `Messages`, `Profil`), routes paramétrées (`/member/[id]`, `/request/new`, `/chat/[id]`), page 404 (`+not-found.tsx`), protection des routes privées hors `(tabs)` et correction des 4 erreurs `TS2493`.
- **Firebase Auth & persistance mobile (J4–J5)** : initialisation unique dans `src/services/firebase.ts`, persistance explicite `initializeAuth` + `getReactNativePersistence(AsyncStorage)` sur mobile (et `browserLocalPersistence` sur Web) avec gestion de `auth/already-initialized`, session pilotée par `onAuthStateChanged`, nettoyage complet au changement d’UID et reprise si la création du brouillon Firestore échoue.
- **Profils sportifs, salles & Découvrir (J5–J6)** : édition complète des disponibilités (jours + horaires début/fin `0 ≤ début < fin ≤ 1440`), erreurs par champ, suppression de l’`email` du document Firestore `users/{uid}`, catalogue des 3 salles (`gym_sqy`, `gym_versailles`, `gym_paris`), choix unique de la salle dans le socle, requête `users` filtrée par `gymId` avec exclusion de soi-même.
- **Demandes, décision atomique, relations & séances (J7–J8)** : formulaire de créneau libre (date `AAAA-MM-JJ` + heures `HH:MM` en `Europe/Paris`, `Timestamp` Firestore), idempotence par ID de demande généré une fois, blocage des doubles soumissions, refus sans création de chat/relation/séance, acceptation dans `runTransaction` (`relations/{pairId}`, `chats/{pairId}`, `trainingSessions/{requestId}`), conservation de la relation et du chat lors des acceptations suivantes, section **Mes relations**, annulation de séance et clôture `done` conditionnée à l’heure de fin.
- **Chat temps réel (J9)** : contrôle d’accès explicite sur `chats/{pairId}` et `relations/{pairId}` avant écoute `onSnapshot` (50 derniers messages affichés dans l’ordre chronologique), envoi atomique par `writeBatch` avec ID de message stable, conservation du brouillon en cas d’échec et désabonnement propre au changement de chat/compte ou démontage.
- **Sécurité & livrables (J10)** : règles strictes dans [`firestore.rules`](./firestore.rules) (avec `getAfter()`, distinction `get`/`list`, immutabilité de `gymId` et des messages), index alignés dans [`firestore.indexes.json`](./firestore.indexes.json), configuration CLI dans [`firebase.json`](./firebase.json), documentation dans [`docs/`](./docs/).

### Options / Bonus (p. 32 — hors socle principal)
Le socle complet fonctionne **sans** ces options :
- **Filtres / recherche / badges** : présents sur Découvrir (`src/app/(tabs)/index.tsx`) et le choix de salle (`src/app/(auth)/select-gym.tsx`).
- **Géolocalisation indicative (`expo-location`)** : bouton optionnel de tri par proximité dans `select-gym.tsx` (aucune permission demandée au démarrage).
- **Photo de profil (`expo-image-picker` + `expo-file-system` + Firebase Storage)** : boutons optionnels dans `profile.tsx` + [`storage.rules`](./storage.rules). *Non requis pour la démo du socle ; nécessite l’activation de Firebase Storage sur le projet si testé en réel.*

---

## 2. Environnement et versions exactes (`package-lock.json`)

Testé sur Windows avec :
- **Node.js** : `v20.19.6`
- **npm** : `9.6.2`

Versions verrouillées dans `package-lock.json` :

| Dépendance | Version exacte |
| :--- | :--- |
| `expo` | `57.0.23` |
| `expo-router` | `57.0.21` |
| `react` | `19.2.3` |
| `react-native` | `0.86.3` |
| `react-native-web` | `0.21.2` |
| `firebase` | `12.19.0` |
| `@react-native-async-storage/async-storage` | `2.2.0` |
| `expo-location` | `57.0.23` |
| `expo-image-picker` | `57.0.22` |
| `expo-file-system` | `57.0.7` |
| `typescript` | `6.0.3` |

---

## 3. Installation reproductible

```bash
npm ci
```

Vérification TypeScript :

```bash
npx tsc --noEmit
```

---

## 4. Configuration Firebase (projet dédié)

1. **Créer un projet Firebase dédié** dans la console Firebase (ex. `gymmate-366c5`).
2. **Enregistrer une application Web** dans *Paramètres du projet → Vos applications → Web (`</>`)*.
   > Cet enregistrement Web sert uniquement à obtenir la configuration du **SDK JavaScript Firebase** utilisé par l’application Expo. **La démonstration obligatoire de soutenance reste mobile** (deux appareils ou deux sessions distinctes sur le même `projectId`).
3. **Activer Authentication → Email/Password**.
4. **Créer la base Cloud Firestore par défaut** en mode production.
   - **Région recommandée en France / Europe** : `eur3` (Europe multi-region) ou `europe-west1` (Belgique). Notez la région effectivement retenue dans la console et vérifiez que **tous les appareils de test pointent sur le même `projectId`**.
5. **Configurer `.env.local`** à partir de [`.env.example`](./.env.example) (fichier ignoré par Git via `.gitignore`) :

```env
EXPO_PUBLIC_FIREBASE_API_KEY=...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
EXPO_PUBLIC_FIREBASE_APP_ID=...
```

> Les variables `EXPO_PUBLIC_*` sont intégrées côté client et ne constituent pas un secret : la sécurité repose exclusivement sur **Firebase Authentication** et les **règles Cloud Firestore**.

### Publier les règles et les index

- **Via Firebase CLI** (grâce au fichier [`firebase.json`](./firebase.json) fourni) :
  ```bash
  npx firebase-tools login
  npx firebase-tools deploy --project VOTRE_PROJECT_ID --only firestore:rules,firestore:indexes
  ```
- **Ou via la console Firebase** :
  - Copier [`firestore.rules`](./firestore.rules) dans *Firestore Database → Règles → Publier*.
  - Créer les 3 index composites définis dans [`firestore.indexes.json`](./firestore.indexes.json) dans *Firestore Database → Index*.

### Préparer les 3 salles et les comptes de démo A / B / C

Les écritures client sur `gyms` étant interdites par les règles de sécurité, les 3 salles doivent être créées côté console Firebase (ou Admin SDK). Affichez les 3 documents exacts (adresses fictives signalées) avec :

```bash
node scripts/seedFirestore.mjs --print-gyms
```

Documents attendus dans la collection `gyms` (avec `createdAt` = Timestamp) :
- `gym_sqy` : **Campus Gym SQY**, Guyancourt
- `gym_versailles` : **Studio Forme Versailles**, Versailles
- `gym_paris` : **Campus Training Paris**, Paris

Une fois les 3 salles créées et les règles publiées, créez les comptes A, B, C avec de **vrais UID Firebase Auth** (et sans aucun champ `email` dans Firestore) :

```powershell
$env:SEED_DEMO_PASSWORD="MotDePasseTest123!"
node scripts/seedFirestore.mjs --seed-users
```

Comptes créés :
- **Compte A — Lina** (`lina.demo@gymmate.test`) : `gym_sqy`, `beginner`, *Remise en forme*
- **Compte B — Sami** (`sami.demo@gymmate.test`) : `gym_sqy`, `intermediate`, *Régularité*
- **Compte C — Nora** (`nora.demo@gymmate.test`) : `gym_paris`, `beginner`, *Cardio*

### Données existantes incompatibles (migration ciblée)
Si la base Firebase a déjà été utilisée avec d’anciennes règles permissives ou un ancien mode hybride, vérifiez manuellement dans la console Firestore (sans suppression globale) :
- dans `users/` : retirer tout ancien document de démo sans compte Auth (`demo_user_*`, `user_lina_001`) et supprimer tout champ `email` résiduel sur un profil existant ;
- dans `chats/` : retirer tout document chat sans document `relations/{pairId}` correspondant ;
- dans `trainingRequests/` : retirer les éventuelles demandes de test au format obsolète (`req_*` sans `respondedAt: null` ou avec `startsAt` non-Timestamp).

---

## 5. Architecture Firebase uniquement (aucun mode hybride)

L’application fonctionne exclusivement en **mode Firebase réel** (Authentication + Cloud Firestore) :
- Aucune donnée fictive n’est mélangée aux profils, demandes, séances ou messages réels.
- Toute erreur de configuration (`.env.local` incomplet), d’autorisation (`permission-denied`) ou de réseau remonte explicitement à l’écran.

---

## 6. Lancement Expo et procédure mobile

```bash
npx expo start
```

- **Mobile (recommandé pour la soutenance)** : scanner le QR code avec **Expo Go** (SDK 57) ou lancer sur émulateur Android / simulateur iOS (`npm run android` / `npm run ios`).
  - Sur deux téléphones distincts (ou 1 téléphone + 1 émulateur) connectés au **même `projectId`** : ouvrir la session **Lina (A)** sur le premier et **Sami (B)** sur le second pour la démonstration en direct sans rechargement.
- **Web (aperçu secondaire sur poste)** : `npm run web` (ouvre `http://localhost:8081`).

---

## 7. Documentation du projet

- [`docs/modele-donnees.md`](./docs/modele-donnees.md) : schéma complet des collections Firestore, champs, types, IDs et règles.
- [`docs/suivi.md`](./docs/suivi.md) : journal J1 à J10, différences Expo / Firebase / Auth, préparation orale et bug réel corrigé.
- [`docs/tests.md`](./docs/tests.md) : cahier de recette obligatoire T01 à T12 + tests complémentaires et preuves négatives Firestore.
