// One-time (idempotent) seed of the 19 units. Run: npx tsx scripts/seed-units.ts
// Needs GOOGLE_APPLICATION_CREDENTIALS pointing at the service account file (never commit it).
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { buildUnits } from '../src/units';

const db = getFirestore(initializeApp({ credential: applicationDefault() }));
const batch = db.batch();
for (const u of buildUnits()) batch.set(db.doc(`units/${u.id}`), { name: u.name, kind: u.kind }, { merge: true });
await batch.commit();
console.log('seeded units');
