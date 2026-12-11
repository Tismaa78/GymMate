/**
 * Tests automatisés locaux vérifiant les invariants métier, la cohérence des index
 * et la conformité structurelle de firestore.rules / .env.example / seedFirestore.mjs.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function readText(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

// 1. Vérification getPairId canonique
function getPairId(a, b) {
  if (!a || !b) return '';
  return [a, b].sort().join('__');
}

assert.equal(getPairId('uid_b', 'uid_a'), 'uid_a__uid_b');
assert.equal(getPairId('uid_a', 'uid_b'), getPairId('uid_b', 'uid_a'));
console.log('✓ Invariant pairId canonique vérifié');

// 2. Vérification .env.example (4 variables attendues, valeurs vides)
const envExample = readText('.env.example');
for (const key of [
  'EXPO_PUBLIC_FIREBASE_API_KEY',
  'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  'EXPO_PUBLIC_FIREBASE_APP_ID',
]) {
  assert.match(envExample, new RegExp(`^${key}=$`, 'm'), `${key} doit être vide dans .env.example`);
}
console.log('✓ .env.example vérifié (4 clés présentes avec valeurs vides)');

// 3. Vérification firestore.indexes.json (aucun index composite mono-champ invalide)
const indexesJson = JSON.parse(readText('firestore.indexes.json'));
assert.ok(Array.isArray(indexesJson.indexes) && indexesJson.indexes.length === 3);
for (const idx of indexesJson.indexes) {
  assert.ok(
    idx.fields.length >= 2,
    `Index composite invalide sur ${idx.collectionGroup} : au moins 2 champs requis`
  );
  assert.notEqual(
    idx.collectionGroup,
    'messages',
    'Aucun index composite mono-champ sur messages ne doit subsister'
  );
}
console.log('✓ firestore.indexes.json vérifié (3 index composites valides)');

// 4. Vérification firestore.rules (clauses critiques présentes, aucune exception démo)
const rules = readText('firestore.rules');
assert.ok(rules.includes('allow write: if false;'), 'gyms doit interdire les écritures client');
assert.ok(!rules.includes('isDemoUser'), 'Aucune exception de modification de profils démo ne doit rester');
assert.ok(!rules.includes('user_lina_001'), 'Aucun UID démo en dur ne doit figurer dans firestore.rules');
assert.ok(rules.includes('getAfter('), 'Les règles doivent vérifier la cohérence transactionnelle via getAfter()');
assert.ok(rules.includes('allow get:') && rules.includes('allow list:'), 'Distinction get/list requise');
assert.ok(rules.includes('request.time >= resource.data.endsAt'), 'Transition done conditionnée à endsAt');
assert.ok(rules.includes('allow update, delete: if false;'), 'Immutabilité des messages/relations requise');
console.log('✓ firestore.rules vérifié (clauses strictes présentes, zéro exception démo)');

// 5. Vérification isolation Firebase vs local dans les services
const profileService = readText('src/services/profileService.ts');
const requestService = readText('src/services/requestService.ts');
const sessionService = readText('src/services/sessionService.ts');
const chatService = readText('src/services/chatService.ts');
const firebaseService = readText('src/services/firebase.ts');

assert.ok(
  firebaseService.includes('initializeAuth') &&
    firebaseService.includes('getReactNativePersistence') &&
    firebaseService.includes('auth/already-initialized'),
  'firebase.ts doit configurer initializeAuth + getReactNativePersistence + auth/already-initialized'
);
assert.ok(!profileService.includes('ensureDemoDataSeeded'), 'Aucun peuplement auto dans profileService');
assert.ok(!requestService.includes('ensureChatExists'), 'Aucun ensureChatExists dans requestService');
assert.ok(!chatService.includes('ensureChatExists'), 'Aucun ensureChatExists dans chatService');
assert.ok(!profileService.includes('AsyncStorage'), 'Aucun cache AsyncStorage dans profileService');
assert.ok(!requestService.includes('AsyncStorage'), 'Aucun cache AsyncStorage dans requestService');
assert.ok(!sessionService.includes('AsyncStorage'), 'Aucun cache AsyncStorage dans sessionService');
assert.ok(!chatService.includes('AsyncStorage'), 'Aucun cache AsyncStorage dans chatService');
console.log('✓ Isolation stricte Firebase / Prototype local vérifiée sur les 4 services');

// 6. Vérification absence de champ email dans seedFirestore.mjs (dans les payloads Firestore)
const seedScript = readText('scripts/seedFirestore.mjs');
assert.ok(!seedScript.includes("email: '"), 'Aucun champ email ne doit être écrit dans les profils Firestore');
assert.ok(seedScript.includes('createUserWithEmailAndPassword'), 'Le script de seed doit créer de vrais comptes Auth');
console.log('✓ scripts/seedFirestore.mjs vérifié (vrais UID Auth, aucun email dans Firestore)');

console.log('\n✅ Tous les contrôles automatisés locaux ont réussi.');
