import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Request } from 'express';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ADMIN_EMAIL = 'malate.lemuelbenjamin@marsu.edu.ph';

interface AppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

const configPath = path.resolve(__dirname, '..', 'firebase-applet-config.json');
const appletConfig: AppletConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

let serviceAccountParseError = false;

function initAdminApp(): App {
  const existing = getApps();
  if (existing.length > 0) return existing[0];

  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawSa) {
    try {
      const parsed = JSON.parse(rawSa);
      return initializeApp({
        credential: cert(parsed),
        projectId: appletConfig.projectId,
      });
    } catch {
      serviceAccountParseError = true;
      console.warn('FIREBASE_SERVICE_ACCOUNT_JSON could not be parsed; falling back to default credentials.');
    }
  }

  return initializeApp({
    projectId: appletConfig.projectId,
  });
}

const adminApp = initAdminApp();
export const adminAuth: Auth = getAuth(adminApp);
export const adminDb: Firestore = getFirestore(adminApp, appletConfig.firestoreDatabaseId);

let lastProbeAt = 0;
let lastProbeOk = false;
let lastProbeReason: string | null = null;
const READY_CACHE_MS = 180_000;
const UNREADY_CACHE_MS = 15_000;

export async function checkServerFirestoreReady(): Promise<{
  ready: boolean;
  reason: string | null;
}> {
  const now = Date.now();
  const ttl = lastProbeOk ? READY_CACHE_MS : UNREADY_CACHE_MS;
  if (lastProbeAt > 0 && now - lastProbeAt < ttl) {
    return { ready: lastProbeOk, reason: lastProbeReason };
  }
  const probeRef = adminDb.collection('_system_probes').doc('tx_readiness');
  try {
    await adminDb.runTransaction(async (tx) => {
      await tx.get(probeRef);
      tx.set(probeRef, {
        ok: true,
        checkedAt: Date.now(),
      });
    });
    await probeRef.delete();
    lastProbeAt = now;
    lastProbeOk = true;
    lastProbeReason = null;
  } catch (err) {
    lastProbeAt = now;
    lastProbeOk = false;
    const msg = err instanceof Error ? err.message : String(err);
    if (serviceAccountParseError) {
      lastProbeReason =
        'FIREBASE_SERVICE_ACCOUNT_JSON could not be parsed and default credentials lack Firestore write-transaction access.';
    } else if (
      msg.includes('PERMISSION_DENIED') ||
      msg.includes('Could not load the default credentials') ||
      msg.includes('UNAUTHENTICATED')
    ) {
      lastProbeReason =
        'Server-side Firestore write-transaction credentials are not configured or lack Datastore User IAM permission.';
    } else {
      lastProbeReason = 'Unable to execute trusted Firestore transactions from the backend right now.';
    }
  }
  return { ready: lastProbeOk, reason: lastProbeReason };
}

export interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  isAdmin: boolean;
}

export async function verifyBearerUser(req: Request): Promise<VerifiedCaller> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    const err = new Error('Authentication required. Please sign in and retry.');
    (err as { status?: number }).status = 401;
    throw err;
  }
  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    const err = new Error('Invalid authentication token.');
    (err as { status?: number }).status = 401;
    throw err;
  }

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(idToken);
  } catch {
    const err = new Error('Your sign-in session expired or is invalid. Please sign in again.');
    (err as { status?: number }).status = 401;
    throw err;
  }

  const email = (decoded.email || '').toLowerCase();
  const emailVerified = Boolean(decoded.email_verified);
  let isAdmin = emailVerified && email === ADMIN_EMAIL.toLowerCase();

  if (!isAdmin && emailVerified) {
    try {
      const admSnap = await adminDb.collection('admins').doc(decoded.uid).get();
      isAdmin = admSnap.exists;
    } catch {
      // Leave isAdmin false if Firestore probe fails
    }
  }

  return {
    uid: decoded.uid,
    email,
    emailVerified,
    name: typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim().slice(0, 120) : 'AgriGo Member',
    isAdmin,
  };
}
