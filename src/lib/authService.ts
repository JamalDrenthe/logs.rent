import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  runTransaction
} from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase';
import { crmos } from './crmos';

export const ADMIN_EMAIL = 'info@jamaldrenthe.com';
export const TEST_GOOGLE_TRADER_EMAIL = 'blxckwaxabi@gmail.com';

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

export function isAllowedGoogleEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return normalized === ADMIN_EMAIL || normalized === TEST_GOOGLE_TRADER_EMAIL;
}

export type AccountApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface FirestoreUserDoc {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  companyName?: string;
  tradingFocus?: string;
  motivation?: string;
  role: 'admin' | 'trader';
  status: AccountApprovalStatus;
  authProvider: 'password' | 'google';
  rejectionReason?: string;
  approvedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface TraderRegistrationInput {
  username: string;
  fullName: string;
  email: string;
  password: string;
  companyName?: string;
  tradingFocus?: string;
  motivation?: string;
}

const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'logsrent',
  'logs-rent',
  'support',
  'root',
  'system',
  'moderator',
  'mod',
  'jamal',
  'jamaldrenthe'
]);

export function validateUsernameFormat(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = raw.trim().toLowerCase();
  if (normalized.length < 3) {
    return { valid: false, normalized, error: 'Gebruikersnaam moet minimaal 3 tekens lang zijn.' };
  }
  if (normalized.length > 24) {
    return { valid: false, normalized, error: 'Gebruikersnaam mag maximaal 24 tekens lang zijn.' };
  }
  if (!/^[a-z0-9_-]+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Alleen kleine letters (a-z), cijfers (0-9), _ en - zijn toegestaan.'
    };
  }
  if (RESERVED_USERNAMES.has(normalized)) {
    return { valid: false, normalized, error: 'Deze gebruikersnaam is gereserveerd.' };
  }
  return { valid: true, normalized };
}

export async function checkUsernameAvailability(rawUsername: string): Promise<{
  available: boolean;
  normalized: string;
  error?: string;
}> {
  const validation = validateUsernameFormat(rawUsername);
  if (!validation.valid) {
    return { available: false, normalized: validation.normalized, error: validation.error };
  }

  try {
    const usernameRef = doc(db, 'usernames', validation.normalized);
    const snap = await getDoc(usernameRef);
    if (snap.exists()) {
      return {
        available: false,
        normalized: validation.normalized,
        error: `Gebruikersnaam "@${validation.normalized}" is al in gebruik.`
      };
    }
    return { available: true, normalized: validation.normalized };
  } catch (err: any) {
    console.error('Username check error:', err);
    return {
      available: false,
      normalized: validation.normalized,
      error:
        err?.code === 'permission-denied'
          ? 'Firestore toegang geweigerd voor gebruikersnaamcontrole. Controleer firestore.rules.'
          : 'Kan beschikbaarheid nu niet controleren. Probeer opnieuw.'
    };
  }
}

export async function registerTrader(input: TraderRegistrationInput): Promise<{
  userDoc: FirestoreUserDoc;
}> {
  const cleanEmail = input.email.trim().toLowerCase();
  if (isAdminEmail(cleanEmail) || cleanEmail === TEST_GOOGLE_TRADER_EMAIL) {
    throw new Error('Dit e-mailadres is gekoppeld aan Google OAuth. Gebruik de Google-knop om in te loggen.');
  }

  const check = await checkUsernameAvailability(input.username);
  if (!check.available) {
    throw new Error(check.error || 'Gebruikersnaam is niet beschikbaar.');
  }

  if (input.password.length < 8) {
    throw new Error('Wachtwoord moet minimaal 8 tekens bevatten.');
  }

  // 1. Create Firebase Auth user
  const credential = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
  const firebaseUser = credential.user;

  try {
    await updateProfile(firebaseUser, {
      displayName: input.fullName.trim()
    });

    const userDoc: FirestoreUserDoc = {
      uid: firebaseUser.uid,
      username: check.normalized,
      displayName: input.fullName.trim(),
      email: cleanEmail,
      companyName: input.companyName?.trim() || '',
      tradingFocus: input.tradingFocus?.trim() || 'Algemeen',
      motivation: input.motivation?.trim() || '',
      role: 'trader',
      status: 'pending',
      authProvider: 'password',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    // 2. Atomically claim username & create user doc in Firestore
    await runTransaction(db, async (tx) => {
      const usernameRef = doc(db, 'usernames', check.normalized);
      const existingUsername = await tx.get(usernameRef);
      if (existingUsername.exists()) {
        throw new Error(`Gebruikersnaam "@${check.normalized}" is zojuist door iemand anders geclaimd.`);
      }
      tx.set(usernameRef, {
        uid: firebaseUser.uid,
        username: check.normalized,
        email: cleanEmail,
        createdAt: serverTimestamp()
      });

      const userRef = doc(db, 'users', firebaseUser.uid);
      tx.set(userRef, userDoc);
    });

    // 3. Sync to CRMos as pending lead/applicant
    const nameParts = input.fullName.trim().split(' ');
    crmos
      .upsertContact({
        first_name: nameParts[0] || check.normalized,
        last_name: nameParts.slice(1).join(' ') || '',
        email: cleanEmail,
        company: input.companyName?.trim() || 'Logs.rent Handelaar (Aanvraag)',
        company_tags: ['#logs-rent'],
        tags: ['#logs-rent', 'Handelaar Aanmelding', 'Wacht op Goedkeuring', `@${check.normalized}`],
        notes: `Nieuwe handelaarsaanmelding via logs.rent. Gebruikersnaam: @${check.normalized}. Focus: ${input.tradingFocus || 'Algemeen'}.`,
        status: 'lead'
      })
      .catch(() => {});

    // 4. Sign out immediately so unapproved trader cannot access member features yet
    await signOut(auth);

    return { userDoc };
  } catch (err) {
    // Cleanup Firebase Auth user if Firestore registration failed
    try {
      await firebaseUser.delete();
    } catch {
      await signOut(auth).catch(() => {});
    }
    throw err;
  }
}

export async function loginTraderWithCredentials(
  identifier: string,
  password: string
): Promise<FirestoreUserDoc> {
  const trimmed = identifier.trim().toLowerCase();
  if (!trimmed) {
    throw new Error('Vul je gebruikersnaam of e-mailadres in.');
  }

  let resolvedEmail = trimmed;

  // If no '@' -> treat as username and look up email in Firestore
  if (!trimmed.includes('@')) {
    const validation = validateUsernameFormat(trimmed);
    const lookupKey = validation.normalized;
    const snap = await getDoc(doc(db, 'usernames', lookupKey));
    if (!snap.exists()) {
      throw new Error(`Geen handelaarsaccount gevonden met gebruikersnaam "@${lookupKey}".`);
    }
    const data = snap.data();
    if (!data?.email) {
      throw new Error('Accountgegevens zijn onvolledig. Neem contact op met de beheerder.');
    }
    resolvedEmail = String(data.email).toLowerCase();
  }

  if (isAdminEmail(resolvedEmail) || resolvedEmail === TEST_GOOGLE_TRADER_EMAIL) {
    throw new Error('Dit account gebruikt Google OAuth. Klik op "Inloggen met Google".');
  }

  const credential = await signInWithEmailAndPassword(auth, resolvedEmail, password);
  const uid = credential.user.uid;

  const userSnap = await getDoc(doc(db, 'users', uid));
  if (!userSnap.exists()) {
    await signOut(auth);
    throw new Error('Geen handelaarsprofiel gevonden in Firestore. Meld je opnieuw aan.');
  }

  const userData = userSnap.data() as FirestoreUserDoc;

  if (userData.status === 'pending') {
    await signOut(auth);
    const err: any = new Error(
      `Je aanmelding (@${userData.username}) wacht nog op goedkeuring door de beheerder (${ADMIN_EMAIL}).`
    );
    err.code = 'auth/pending-approval';
    throw err;
  }

  if (userData.status === 'rejected') {
    await signOut(auth);
    const reasonText = userData.rejectionReason ? ` Reden: ${userData.rejectionReason}` : '';
    const err: any = new Error(`Je aanmelding (@${userData.username}) is afgewezen.${reasonText}`);
    err.code = 'auth/account-rejected';
    throw err;
  }

  return userData;
}

export async function loginWithGoogle(): Promise<FirestoreUserDoc> {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  const userEmail = (user.email || '').trim().toLowerCase();

  if (!isAllowedGoogleEmail(userEmail)) {
    await signOut(auth);
    throw new Error(
      'Google inloggen is uitsluitend toegestaan voor de beheerder (info@jamaldrenthe.com) en het geautoriseerde testaccount. Meld je als handelaar aan met gebruikersnaam en wachtwoord.'
    );
  }

  const isAdmin = isAdminEmail(userEmail);
  const userRef = doc(db, 'users', user.uid);
  const existingSnap = await getDoc(userRef);

  let userDoc: FirestoreUserDoc;

  if (existingSnap.exists()) {
    userDoc = existingSnap.data() as FirestoreUserDoc;
    // Ensure admin or test trader has approved status
    if (userDoc.status !== 'approved' || (isAdmin && userDoc.role !== 'admin')) {
      userDoc = {
        ...userDoc,
        role: isAdmin ? 'admin' : 'trader',
        status: 'approved',
        updatedAt: serverTimestamp()
      };
      await updateDoc(userRef, {
        role: userDoc.role,
        status: 'approved',
        updatedAt: serverTimestamp()
      });
    }
  } else {
    const defaultUsername = isAdmin ? 'admin_jamal' : 'blxckwaxabi';
    userDoc = {
      uid: user.uid,
      username: defaultUsername,
      displayName: user.displayName || (isAdmin ? 'Jamal Drenthe (Admin)' : 'Test Handelaar'),
      email: userEmail,
      companyName: isAdmin ? 'Logs.rent Beheer' : 'Test Trader Account',
      tradingFocus: isAdmin ? 'Platform Beheer' : 'Algemeen',
      role: isAdmin ? 'admin' : 'trader',
      status: 'approved',
      authProvider: 'google',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    await setDoc(userRef, userDoc);
  }

  crmos
    .upsertContact({
      first_name: user.displayName?.split(' ')[0] || userDoc.username,
      last_name: user.displayName?.split(' ').slice(1).join(' ') || '',
      email: userEmail,
      company: 'Logs.rent',
      company_tags: ['#logs-rent'],
      tags: ['#logs-rent', isAdmin ? 'Administrator' : 'Google Test Handelaar'],
      status: 'active'
    })
    .catch(() => {});

  return userDoc;
}

export async function getUserDoc(uid: string): Promise<FirestoreUserDoc | null> {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return snap.data() as FirestoreUserDoc;
}

export async function fetchAllUsers(): Promise<FirestoreUserDoc[]> {
  const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as FirestoreUserDoc), uid: d.id }));
}

export function subscribeAllUsers(
  onData: (users: FirestoreUserDoc[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as FirestoreUserDoc), uid: d.id }));
      onData(list);
    },
    (err) => {
      console.error('Firestore users snapshot error:', err);
      onError?.(err);
    }
  );
}

export async function approveTrader(uid: string, adminEmail: string): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const snap = await getDoc(userRef);
  await updateDoc(userRef, {
    status: 'approved',
    approvedBy: adminEmail,
    rejectionReason: '',
    updatedAt: serverTimestamp()
  });

  if (snap.exists()) {
    const data = snap.data() as FirestoreUserDoc;
    crmos
      .upsertContact({
        first_name: data.displayName?.split(' ')[0] || data.username,
        last_name: data.displayName?.split(' ').slice(1).join(' ') || '',
        email: data.email,
        company: data.companyName || 'Logs.rent Handelaar',
        company_tags: ['#logs-rent'],
        tags: ['#logs-rent', 'Goedgekeurde Handelaar', `@${data.username}`],
        notes: `Handelaarsaccount @${data.username} goedgekeurd door ${adminEmail}.`,
        status: 'active'
      })
      .catch(() => {});
  }
}

export async function rejectTrader(
  uid: string,
  adminEmail: string,
  reason?: string
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  await updateDoc(userRef, {
    status: 'rejected',
    approvedBy: adminEmail,
    rejectionReason: reason?.trim() || 'Aanmelding voldoet niet aan de platformvoorwaarden.',
    updatedAt: serverTimestamp()
  });
}
