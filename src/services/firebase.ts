import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged as firebaseOnAuthStateChanged,
  User,
  updateProfile,
} from 'firebase/auth';
import { getFirestore, doc, setDoc } from 'firebase/firestore';
import firebaseConfigData from '../../firebase-applet-config.json';

// ══════════════════════════════════════════════════════════════════════════════
// MODO 0% DEPENDENCIA DE FIREBASE / GOOGLE CLOUD (ACTIVO POR DEFECTO)
// Todas las operaciones del CRM corren 100% sobre el servidor propio + Supabase
// + respaldos locales. Solo se inicializa Firebase si VITE_ENABLE_FIREBASE=true.
// ══════════════════════════════════════════════════════════════════════════════
export const IS_FIREBASE_ENABLED =
  typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_ENABLE_FIREBASE === 'true';

const app = IS_FIREBASE_ENABLED
  ? (!getApps().length ? initializeApp(firebaseConfigData) : getApp())
  : null;

export const auth: any = IS_FIREBASE_ENABLED && app ? getAuth(app) : null;

const customDbId = (firebaseConfigData as Record<string, any>).firestoreDatabaseId;
export const db: any =
  IS_FIREBASE_ENABLED && app
    ? (customDbId ? getFirestore(app, customDbId) : getFirestore(app))
    : null;

const googleProvider = IS_FIREBASE_ENABLED ? new GoogleAuthProvider() : null;
if (googleProvider) {
  googleProvider.setCustomParameters({
    prompt: 'select_account',
  });
}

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
  if (!IS_FIREBASE_ENABLED || !auth) {
    throw new Error('Firebase desactivado (modo 100% independiente). Usa la conexión OAuth nativa de Google Drive en el módulo Drive.');
  }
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
  if (!IS_FIREBASE_ENABLED || !auth || !googleProvider) {
    throw new Error('Inicio de sesión independiente activo: ingresa con tu correo y contraseña de asesor del CRM.');
  }
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;

  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedDriveAccessToken = credential.accessToken;
  }

  if (db) {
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
  }

  return user;
}

/**
 * Sign in with Email & Password
 */
export async function signInWithEmail(email: string, pass: string): Promise<User> {
  if (!IS_FIREBASE_ENABLED || !auth) {
    throw new Error('Autenticación independiente del servidor CRM activa.');
  }
  const result = await signInWithEmailAndPassword(auth, email.trim(), pass);
  return result.user;
}

/**
 * Register new user with Email & Password
 */
export async function registerWithEmail(email: string, pass: string, name?: string): Promise<User> {
  if (!IS_FIREBASE_ENABLED || !auth) {
    throw new Error('Registro administrado por el Asesor Titular en el servidor CRM.');
  }
  const result = await createUserWithEmailAndPassword(auth, email.trim(), pass);
  const user = result.user;
  if (name && name.trim()) {
    try {
      await updateProfile(user, { displayName: name.trim() });
    } catch (_) {}
  }
  return user;
}

/**
 * Send password reset email
 */
export async function resetUserPassword(email: string): Promise<void> {
  if (!IS_FIREBASE_ENABLED || !auth) return;
  await sendPasswordResetEmail(auth, email.trim());
}

/**
 * Sign out
 */
export async function logOut(): Promise<void> {
  cachedDriveAccessToken = null;
  if (!IS_FIREBASE_ENABLED || !auth) return;
  try {
    await signOut(auth);
  } catch (_) {}
}

export function onAuthStateChanged(authInstance: any, callback: (user: User | null) => void): () => void {
  if (!IS_FIREBASE_ENABLED || !authInstance) {
    callback(null);
    return () => {};
  }
  return firebaseOnAuthStateChanged(authInstance, callback);
}
export type { User };
