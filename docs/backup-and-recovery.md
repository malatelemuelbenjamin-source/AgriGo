# AgriGo — Backup, Restore & Disaster Recovery Plan

**Project:** AgriGo (`gen-lang-client-0478259006`)  
**Firestore Database:** `ai-studio-a47c11c9-21bc-49d1-a61f-9cb452bbeed0`  
**Coverage:** Marinduque, Philippines (expandable nationwide)

> **Important Status Notice:** Automated scheduled Firestore exports and Point-in-Time Recovery (PITR) are **NOT automatically provisioned** by this repository. An authorized Google Cloud / Firebase project owner must enable them in Google Cloud Console before public production launch.

## 1. Critical Assets & Recovery Scope

| Asset | Location | Recovery Source |
| :--- | :--- | :--- |
| Application Source & Rules | Git repository (`src/`, `server/`, `server.ts`, `firestore.rules`, `firebase-blueprint.json`) | Tagged Git commit / branch rollback |
| Cloud Firestore Data | Database `ai-studio-a47c11c9-21bc-49d1-a61f-9cb452bbeed0` | Managed Firestore Export / PITR (must be enabled by owner) |
| Firebase Auth Accounts | Firebase Authentication (`gen-lang-client-0478259006`) | Firebase Auth CLI export (`firebase auth:export`) stored encrypted |
| Runtime Secrets | AI Studio Secrets / Cloud Run Env (`FIREBASE_SERVICE_ACCOUNT_JSON`, `GEMINI_API_KEY`) | Secure password vault / GCP Secret Manager (never Git) |

## 2. Recommended Backup Schedule & Retention Policy

1. **Daily Automated Firestore Export (Recommended):**
   - Run daily managed exports to a dedicated versioned Cloud Storage bucket (`gs://<project-backup-bucket>/firestore-daily`).
   - Retain daily snapshots for **30 days** and monthly archives for **12 months**.
2. **Point-in-Time Recovery (PITR):**
   - Enable 7-day PITR in Cloud Firestore Enterprise/Standard settings where supported.
3. **Firebase Auth Export:**
   - Perform periodic Auth metadata exports via an authorized admin workstation to encrypted storage (never commit exports to Git).
4. **Configuration & Rules Versioning:**
   - Tag every production release in Git together with `firestore.rules` and `firebase-blueprint.json`.

## 3. Isolated Restore Procedure (Never Overwrite Live Production)

1. Provision a **separate staging/recovery Firestore database** inside the project (or isolated GCP project).
2. Import the selected snapshot into the **isolated database only**:
   ```bash
   gcloud firestore import gs://<project-backup-bucket>/firestore-daily/<timestamp> \
     --database=<isolated-recovery-db-id> \
     --project=gen-lang-client-0478259006
   ```
3. Verify collection counts, sample order totals, revenue ledger consistency, and user profile isolation on the isolated copy.
4. Only after owner sign-off, plan targeted document recovery or controlled cutover.

## 4. Application Deployment Rollback Procedure

1. Revert to the last known good Git tag/revision.
2. Run `npm run lint` (`tsc --noEmit`) and `npm run build` (`vite build`).
3. If Firestore rules were changed in the faulty release, restore the previous `firestore.rules` and redeploy via the authorized Firebase console/CLI.
4. Verify live health checks:
   - `GET /api/health` → `{ ok: true }`
   - `GET /api/orders/capabilities` → `{ serverTransactionsReady: true }`
   - `GET /api/ai/status` → verify configuration state

## 5. Roles & Recovery Responsibilities

- **Platform Owner / Super Admin (`malate.lemuelbenjamin@marsu.edu.ph`):** Approves backups, restores, credential rotation, and production rollbacks.
- **On-Call Engineer / Maintainer:** Executes isolated restore tests, validates ledger integrity, and documents incident timelines.
- **Key Rotation Trigger:** Immediately rotate `GEMINI_API_KEY` or `FIREBASE_SERVICE_ACCOUNT_JSON` if any accidental exposure is suspected.
