import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  User,
  updateProfile,
} from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc } from 'firebase/firestore';
import firebaseConfigData from '../../firebase-applet-config.json';

// Initialize Firebase App
const app = !getApps().length ? initializeApp(firebaseConfigData) : getApp();

export const auth = getAuth(app);

// Use specified database ID if present, otherwise default database
const customDbId = (firebaseConfigData as Record<string, any>).firestoreDatabaseId;
export const db = customDbId
  ? getFirestore(app, customDbId)
  : getFirestore(app);

// Standard Google Provider without invasive permission scopes.
// Grants fast, simple, and safe 1-click Google authentication (name, email, photo)
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

// In-memory & Persistent token cache for optional Drive file management
let cachedDriveAccessToken: string | null = null;

export function getCachedDriveAccessToken(): string | null {
  if (typeof window !== 'undefined' && !cachedDriveAccessToken) {
    cachedDriveAccessToken =
      localStorage.getItem('bbr_gdrive_access_token') ||
      sessionStorage.getItem('bbr_gdrive_access_token');
  }
  return cachedDriveAccessToken;
}

export function setCachedDriveAccessToken(token: string | null): void {
  cachedDriveAccessToken = token;
  if (typeof window !== 'undefined') {
    if (token) {
      localStorage.setItem('bbr_gdrive_access_token', token);
    } else {
      localStorage.removeItem('bbr_gdrive_access_token');
      sessionStorage.removeItem('bbr_gdrive_access_token');
    }
  }
}

/**
 * Recursively strips keys with `undefined` values from any data payload,
 * preventing Firestore "Function setDoc() called with invalid data. Unsupported field value: undefined" errors.
 */
export function cleanFirestoreData<T>(obj: T): T {
  if (obj === null || obj === undefined) {
    return null as unknown as T;
  }
  if (typeof obj === 'number') {
    if (isNaN(obj) || !isFinite(obj)) {
      return null as unknown as T;
    }
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj
      .filter((item) => item !== undefined)
      .map((item) => cleanFirestoreData(item)) as unknown as T;
  }
  if (typeof obj === 'object' && !(obj instanceof Date)) {
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        cleaned[key] = cleanFirestoreData(value);
      }
    }
    return cleaned as T;
  }
  return obj;
}

/**
 * Connect Google Drive on-demand with minimal file-only scope (only when user explicitly connects in Drive tab)
 */
export async function connectGoogleDrive(): Promise<{ user: User; accessToken: string }> {
  const driveProvider = new GoogleAuthProvider();
  driveProvider.addScope('https://www.googleapis.com/auth/drive.file');
  driveProvider.addScope('https://www.googleapis.com/auth/drive');
  driveProvider.setCustomParameters({
    prompt: 'select_account',
  });
  const result = await signInWithPopup(auth, driveProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('No se pudo obtener el token de acceso de Google Drive.');
  }
  setCachedDriveAccessToken(credential.accessToken);
  return { user: result.user, accessToken: credential.accessToken };
}

/**
 * Sign in with Google (Gmail)
 */
export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;

  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedDriveAccessToken = credential.accessToken;
  }

  // Persist or update user profile in Firestore
  try {
    const userRef = doc(db, 'users', user.uid);
    await setDoc(
      userRef,
      {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || user.email?.split('@')[0] || 'Asesor Inmobiliario',
        photoURL: user.photoURL || null,
        lastLogin: new Date().toISOString(),
        role: 'agent',
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Could not save user profile to Firestore:', err);
  }

  return user;
}

/**
 * Sign in with Email & Password
 */
export async function signInWithEmail(email: string, pass: string): Promise<User> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), pass);
  const user = result.user;

  try {
    const userRef = doc(db, 'users', user.uid);
    await setDoc(
      userRef,
      {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || user.email?.split('@')[0] || 'Asesor Inmobiliario',
        lastLogin: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Could not update last login:', err);
  }

  return user;
}

/**
 * Register new user with Email & Password
 */
export async function registerWithEmail(email: string, pass: string, name?: string): Promise<User> {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), pass);
  const user = result.user;

  if (name && name.trim()) {
    try {
      await updateProfile(user, { displayName: name.trim() });
    } catch (e) {
      console.warn('Error updating profile displayName:', e);
    }
  }

  try {
    const userRef = doc(db, 'users', user.uid);
    await setDoc(userRef, {
      uid: user.uid,
      email: user.email,
      displayName: name?.trim() || user.email?.split('@')[0] || 'Asesor Inmobiliario',
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
      role: 'agent',
    });
  } catch (err) {
    console.warn('Could not save new user document:', err);
  }

  return user;
}

/**
 * Send password reset email
 */
export async function resetUserPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

/**
 * Sign out
 */
export async function logOut(): Promise<void> {
  cachedDriveAccessToken = null;
  await signOut(auth);
}

export { onAuthStateChanged };
export type { User };
