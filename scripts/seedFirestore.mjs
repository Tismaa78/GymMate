/**
 * Script de préparation des comptes de démonstration A/B/C avec de VRAIS UID Firebase Auth.
 *
 * IMPORTANT :
 * - Les 3 documents `gyms` (`gym_sqy`, `gym_versailles`, `gym_paris`) sont en lecture seule
 *   pour le client (firestore.rules : allow write: if false) et doivent être créés depuis
 *   la console Firebase ou via un outil administrateur (Admin SDK).
 *   Lancez `node scripts/seedFirestore.mjs --print-gyms` pour afficher les 3 documents exacts.
 *
 * - Ce script ne stocke JAMAIS l'email dans Firestore (`users/{uid}`) et ne contient
 *   AUCUN mot de passe en dur : fournissez `SEED_DEMO_PASSWORD` dans votre environnement.
 *
 * Usage :
 *   1. Afficher les 3 salles à créer côté console / Admin SDK :
 *        node scripts/seedFirestore.mjs --print-gyms
 *   2. Créer/connecter les 3 comptes Auth A (Lina), B (Sami), C (Nora) et leurs profils Firestore :
 *        $env:SEED_DEMO_PASSWORD="VotreMotDePasseTest123!"
 *        node scripts/seedFirestore.mjs --seed-users
 */
import fs from 'fs';
import path from 'path';
import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

const GYMS_CATALOG = [
  {
    id: 'gym_sqy',
    name: 'Campus Gym SQY',
    city: 'Guyancourt',
    address: "12 Rue de l'Université, 78280 Guyancourt (adresse fictive)",
    latitude: 48.77,
    longitude: 2.08,
  },
  {
    id: 'gym_versailles',
    name: 'Studio Forme Versailles',
    city: 'Versailles',
    address: '45 Avenue de Paris, 78000 Versailles (adresse fictive)',
    latitude: 48.8,
    longitude: 2.13,
  },
  {
    id: 'gym_paris',
    name: 'Campus Training Paris',
    city: 'Paris',
    address: '88 Rue de Rivoli, 75004 Paris (adresse fictive)',
    latitude: 48.86,
    longitude: 2.35,
  },
];

// Comptes de démonstration A, B, C conformes au sujet (sans email dans Firestore)
const DEMO_ACCOUNTS = [
  {
    label: 'Compte A (Lina · SQY)',
    authEmail: 'lina.demo@gymmate.test',
    profile: {
      displayName: 'Lina',
      city: 'Guyancourt',
      level: 'beginner',
      goal: 'Remise en forme',
      sports: ['Musculation', 'Fitness'],
      availability: [
        { day: 1, startMinutes: 1080, endMinutes: 1200 },
        { day: 3, startMinutes: 1080, endMinutes: 1200 },
      ],
      bio: 'Débutante motivée à Campus Gym SQY, objectif remise en forme.',
      gymId: 'gym_sqy',
    },
  },
  {
    label: 'Compte B (Sami · SQY)',
    authEmail: 'sami.demo@gymmate.test',
    profile: {
      displayName: 'Sami',
      city: 'Guyancourt',
      level: 'intermediate',
      goal: 'Régularité',
      sports: ['Musculation', 'Crossfit'],
      availability: [
        { day: 2, startMinutes: 1080, endMinutes: 1200 },
        { day: 4, startMinutes: 1080, endMinutes: 1200 },
      ],
      bio: 'Pratique régulière à Campus Gym SQY, partant pour des séances en binôme.',
      gymId: 'gym_sqy',
    },
  },
  {
    label: 'Compte C (Nora · Paris)',
    authEmail: 'nora.demo@gymmate.test',
    profile: {
      displayName: 'Nora',
      city: 'Paris',
      level: 'beginner',
      goal: 'Cardio',
      sports: ['Cardio', 'Course'],
      availability: [{ day: 6, startMinutes: 600, endMinutes: 720 }],
      bio: 'Inscrite à Campus Training Paris, objectif cardio et endurance.',
      gymId: 'gym_paris',
    },
  },
];

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  const envConfig = {};
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf-8');
    content.split('\n').forEach((line) => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const [key, ...vals] = trimmed.split('=');
        envConfig[key.trim()] = vals.join('=').trim();
      }
    });
  }
  return { ...envConfig, ...process.env };
}

function printGymsCatalog() {
  console.log('=== Catalogue gyms à créer dans la console Firebase (Firestore Database) ===');
  console.log('Ajoutez un champ createdAt (Timestamp serveur) pour chaque document :\n');
  for (const gym of GYMS_CATALOG) {
    const { id, ...fields } = gym;
    console.log(`Collection: gyms | Document ID: ${id}`);
    console.log(JSON.stringify(fields, null, 2));
    console.log('');
  }
}

async function seedAuthUsers() {
  const env = loadEnvLocal();
  const password = env.SEED_DEMO_PASSWORD;
  if (!password || password.length < 6) {
    console.error(
      'Erreur : définissez la variable d’environnement SEED_DEMO_PASSWORD (6 caractères min.) avant de lancer --seed-users.'
    );
    process.exit(1);
  }

  const firebaseConfig = {
    apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    appId: env.EXPO_PUBLIC_FIREBASE_APP_ID,
  };

  if (
    !firebaseConfig.apiKey ||
    !firebaseConfig.authDomain ||
    !firebaseConfig.projectId ||
    !firebaseConfig.appId
  ) {
    console.error('Erreur : .env.local incomplet (4 variables EXPO_PUBLIC_FIREBASE_* requises).');
    process.exit(1);
  }

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);

  console.log(`Projet Firebase cible : ${firebaseConfig.projectId}\n`);

  for (const entry of DEMO_ACCOUNTS) {
    let uid;
    try {
      const cred = await createUserWithEmailAndPassword(auth, entry.authEmail, password);
      uid = cred.user.uid;
      console.log(`+ Compte Auth créé : ${entry.label} -> ${entry.authEmail} (UID: ${uid})`);
    } catch (err) {
      if (err?.code === 'auth/email-already-in-use') {
        const cred = await signInWithEmailAndPassword(auth, entry.authEmail, password);
        uid = cred.user.uid;
        console.log(`= Compte Auth existant : ${entry.label} -> ${entry.authEmail} (UID: ${uid})`);
      } else {
        throw err;
      }
    }

    // Vérifier que la salle existe dans Firestore avant de rattacher gymId
    const gymSnap = await getDoc(doc(db, 'gyms', entry.profile.gymId));
    if (!gymSnap.exists()) {
      throw new Error(
        `La salle gyms/${entry.profile.gymId} est absente dans Firestore. Créez d'abord les 3 salles (--print-gyms).`
      );
    }

    const userRef = doc(db, 'users', uid);
    const existingProfile = await getDoc(userRef);

    if (!existingProfile.exists()) {
      await setDoc(userRef, {
        ...entry.profile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      console.log(`  -> Profil Firestore créé : users/${uid} (gymId=${entry.profile.gymId})`);
    } else {
      const current = existingProfile.data();
      const { gymId, ...editableFields } = entry.profile;
      const updatePayload = {
        ...editableFields,
        ...(current.gymId == null ? { gymId } : {}),
        updatedAt: serverTimestamp(),
      };
      await updateDoc(userRef, updatePayload);
      console.log(`  -> Profil Firestore mis à jour : users/${uid}`);
    }

    await signOut(auth);
  }

  console.log('\n✅ Comptes A, B, C prêts avec de vrais UID Firebase Auth et sans email dans Firestore.');
}

const arg = process.argv[2];
if (arg === '--print-gyms') {
  printGymsCatalog();
  process.exit(0);
} else if (arg === '--seed-users') {
  seedAuthUsers()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Échec du seed :', err?.message || err);
      process.exit(1);
    });
} else {
  console.log('Usage :');
  console.log('  node scripts/seedFirestore.mjs --print-gyms   # Affiche les 3 documents gyms à créer');
  console.log('  node scripts/seedFirestore.mjs --seed-users   # Crée/met à jour les comptes Auth A/B/C');
  process.exit(0);
}
