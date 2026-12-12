// Creates the first Admin invite. Run once: FIRST_ADMIN_EMAIL=viroj@petloverscentre.com npx tsx scripts/seed-admin.ts
// Then that person opens the app, chooses "รับคำเชิญ" and sets their own password.
// More Admins later: invite them with role "admin", or change `role` on users/{uid} in the Firebase console.
// Needs GOOGLE_APPLICATION_CREDENTIALS (service account file, never commit it).
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { buildInvite } from '../src/auth/auth';

const email = process.env.FIRST_ADMIN_EMAIL;
if (!email) throw new Error('Set FIRST_ADMIN_EMAIL');
const invite = buildInvite({ email, unitId: null, role: 'admin' });
const db = getFirestore(initializeApp({ credential: applicationDefault() }));
await db.doc(`invites/${invite.emailLower}`).set(invite);
console.log(`invited first admin: ${invite.emailLower}`);
