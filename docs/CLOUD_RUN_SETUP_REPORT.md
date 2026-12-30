<!-- CLOUD_RUN_SETUP_REPORT.md — Completion report for AssetRadar Cloud Run + Firestore + Secrets + Scheduler + GitHub + Artifact Registry setup (2026-12-30). -->

# AssetRadar — Cloud Run Setup Report (2026-12-30)

- **Project:** `video-studio-516307` (project number `723223152324`)
- **Service:** `assetradar` (`asia-southeast1`)
- **Active Revision:** `assetradar-00002-bcw` (100% traffic)
- **Service URL:** `https://assetradar-723223152324.asia-southeast1.run.app`
- **Runtime Service Account:** `723223152324-compute@developer.gserviceaccount.com`
- **Source Commit:** `f9d39a2` (`Add Google Firestore as a database option for Cloud Run`)
- **Code / Git Changes:** None (no app code edited, no `.env` committed, no `git commit` or `git push`)

---

## 1. What Was Done & Commands Run

*(All secret values were piped via stdin or read in-memory from local `.env` without ever being printed, logged, or echoed. Below, secret values are shown as `<hidden>`.)*

### Step 1 — Database (Firestore)
- Enabled APIs (`firestore.googleapis.com`, `secretmanager.googleapis.com`, `cloudscheduler.googleapis.com`):
  ```bash
  gcloud services enable firestore.googleapis.com secretmanager.googleapis.com cloudscheduler.googleapis.com --project=video-studio-516307 --quiet
  ```
- Checked existing Firestore databases (`[]` — none existed):
  ```bash
  gcloud firestore databases list --project=video-studio-516307 --format="json"
  ```
- Created `(default)` Firestore database in Native mode (`asia-southeast1`, `freeTier: true`):
  ```bash
  gcloud firestore databases create --database="(default)" --location=asia-southeast1 --type=firestore-native --project=video-studio-516307 --quiet
  ```
- Granted `roles/datastore.user` to the Cloud Run runtime service account:
  ```bash
  gcloud projects add-iam-policy-binding video-studio-516307 --member="serviceAccount:723223152324-compute@developer.gserviceaccount.com" --role="roles/datastore.user" --condition=None --quiet
  ```

### Step 2 — Secrets (Secret Manager)
- Ran local secret generator (nothing needed to be added; all 6 generated keys were already set in `.env`):
  ```bash
  node scripts/generate-secrets.mjs
  ```
  Output: `Nothing to add. Kept (already set): CRON_TOKEN, SYNC_SESSION_SECRET, SYNC_PASSPHRASE, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT`
- Optional keys checked in `.env` (**names only**):
  - **Present (non-empty) — created in Secret Manager:** `BPS_API_KEY`, `FINNHUB_API_KEY`
  - **Absent / empty — skipped:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`
- Created **7 secrets** in Secret Manager via stdin (`--data-file=-`) and granted `roles/secretmanager.secretAccessor` to `723223152324-compute@developer.gserviceaccount.com` on each:
  - `CRON_TOKEN`
  - `SYNC_PASSPHRASE`
  - `SYNC_SESSION_SECRET`
  - `VAPID_PUBLIC_KEY`
  - `VAPID_PRIVATE_KEY`
  - `BPS_API_KEY`
  - `FINNHUB_API_KEY`
  ```bash
  # Repeated per secret name above (value piped via stdin):
  gcloud secrets create <SECRET_NAME> --project=video-studio-516307 --replication-policy=automatic --data-file=- --quiet
  gcloud secrets add-iam-policy-binding <SECRET_NAME> --project=video-studio-516307 --member="serviceAccount:723223152324-compute@developer.gserviceaccount.com" --role="roles/secretmanager.secretAccessor" --quiet
  ```
  *(Cost note: Google Cloud Secret Manager Always Free tier includes 6 active secret versions/month. With 7 secrets, 1 version exceeds the free tier at ~$0.06/month ≈ Rp1.000/month.)*

### Step 3 — Redeploy Cloud Run
- Redeployed from current `main` (`f9d39a2`) with the exact same compute/scaling flags plus Firestore env var, `VAPID_SUBJECT` (from `.env`), and all 7 Secret Manager bindings:
  ```bash
  gcloud run deploy assetradar \
    --project=video-studio-516307 \
    --region=asia-southeast1 \
    --source=. \
    --allow-unauthenticated \
    --min-instances=0 \
    --max-instances=1 \
    --memory=1Gi \
    --cpu=1 \
    --timeout=600 \
    --cpu-throttling \
    --set-env-vars="FIRESTORE_PROJECT=video-studio-516307,VAPID_SUBJECT=<hidden>" \
    --set-secrets="CRON_TOKEN=CRON_TOKEN:latest,SYNC_PASSPHRASE=SYNC_PASSPHRASE:latest,SYNC_SESSION_SECRET=SYNC_SESSION_SECRET:latest,VAPID_PUBLIC_KEY=VAPID_PUBLIC_KEY:latest,VAPID_PRIVATE_KEY=VAPID_PRIVATE_KEY:latest,BPS_API_KEY=BPS_API_KEY:latest,FINNHUB_API_KEY=FINNHUB_API_KEY:latest" \
    --quiet
  ```
- Result: Build (lint, test, check-i18n, vite build) and deploy succeeded in 2m12s → revision `assetradar-00002-bcw` serving 100% traffic.

### Step 4 — Cloud Scheduler
- Created job `assetradar-tick` in `asia-southeast1` (`ENABLED`, `5 * * * *`, `Asia/Jakarta`, attempt deadline `300s`, `--max-retry-attempts=0`):
  ```bash
  gcloud scheduler jobs create http assetradar-tick \
    --location=asia-southeast1 \
    --project=video-studio-516307 \
    --schedule="5 * * * *" \
    --time-zone="Asia/Jakarta" \
    --uri="https://assetradar-723223152324.asia-southeast1.run.app/api/cron/tick" \
    --http-method=POST \
    --headers="Authorization=Bearer <hidden>" \
    --attempt-deadline=300s \
    --max-retry-attempts=0 \
    --format="value(name,state,schedule,timeZone)" \
    --quiet
  ```
- Triggered once and waited for completion:
  ```bash
  gcloud scheduler jobs run assetradar-tick --location=asia-southeast1 --project=video-studio-516307 --quiet
  ```
- Result: Completed with HTTP 200 (`{"lastAttemptTime":"2026-12-30T13:37:10.845229Z","state":"ENABLED","status":{}}`).

### Step 5 — GitHub (`Wafflesgh/AssetRadar`)
- Set repository secrets via stdin and enabled `daily-jobs.yml`:
  ```bash
  # Piped via stdin:
  gh secret set APP_URL --repo Wafflesgh/AssetRadar       # value: https://assetradar-723223152324.asia-southeast1.run.app
  gh secret set CRON_TOKEN --repo Wafflesgh/AssetRadar    # value: <hidden>
  gh workflow enable daily-jobs.yml --repo Wafflesgh/AssetRadar
  ```
- Result: Both secrets set and workflow enabled.

### Step 6 — Artifact Registry Cleanup Policy
- Applied cleanup policy to `cloud-run-source-deploy` in `asia-southeast1` (dry run disabled): delete older images while keeping the **2 newest versions**:
  ```bash
  gcloud artifacts repositories set-cleanup-policies cloud-run-source-deploy \
    --project=video-studio-516307 \
    --location=asia-southeast1 \
    --policy="<policy-json>" \
    --quiet
  ```
  Policy JSON:
  ```json
  [
    { "name": "delete-old-images", "action": { "type": "Delete" }, "condition": { "tagState": "ANY" } },
    { "name": "keep-2-newest", "action": { "type": "Keep" }, "mostRecentVersions": { "keepCount": 2 } }
  ]
  ```

---

## 2. Verification Results

### `GET /api/health`
```json
{"ok":true,"host":"cloudRun","serverless":true,"uptimeSec":316}
```

### `GET /api/cron/tick/last`
```json
{
  "serverless": true,
  "last": {
    "startedAt": 1798637830882,
    "alerts": "no active alerts",
    "jobs": {
      "forward": { "date": "2026-12-30", "saved": 318, "scored": 0, "arena": { "saved": 108, "scored": 0 } },
      "analyst": { "date": "2026-12-30", "assets": 176, "sentiment": 176, "scored": 0, "ai": false },
      "fundArena": {
        "date": "2026-12-30",
        "managers": {
          "sentShort": 99.8, "sentMedium": 99.8, "sentLong": 99.8, "advisor": 99.8,
          "logistic": 99.8, "naiveBayes": 99.8, "trend": 99.8, "momentum": 99.8,
          "meanReversion": 99.8, "ensemble": 99.8
        }
      },
      "brief": { "date": "2026-12-30", "telegram": false, "push": 0 }
    },
    "idxTrace": "no time left",
    "scanIdx": "no time left",
    "scanUs": "no time left",
    "screener": "no time left",
    "calendar": "no time left",
    "staples": "no time left",
    "backup": "no time left",
    "results_idx": "no time left",
    "results_us": "no time left",
    "results_crypto": "no time left",
    "finishedAt": 1798637989772
  }
}
```

### `GET /api/diagnostics` + Runtime Feature Checks
- `runtime`: `{"node":"v22.24.0","cloudRun":true,"host":"cloudRun"}`, `region`: `"asia-southeast1"`
- `jobs.database`: **`true`** (`lastRun`: `forward`, `brief`, `arenaLog`, `analyst`, `fundArena` all `"2026-12-30"`)
- `setup[]` reported by `/api/diagnostics`:
  - **On (`configured: true`):** `cron`, `finnhub`, `bps`
  - **Off (`configured: false`):** `database` *(see note below)*, `sync` *(see note below)*, `push` *(see note below)*, `telegram`, `gemini`, `appUrl`
- Direct runtime verification of Firestore, Sync, and Push:
  - `GET /api/sync/status`:
    ```json
    {"enabled":true,"passphraseConfigured":true,"database":"firestore","loggedIn":false,"serverTime":1798638039228}
    ```
  - `GET /api/push/config`:
    ```json
    {"vapidConfigured":true,"publicKey":"<hidden>","serverAlerts":true,"subscriptions":null}
    ```

### Firestore `"kv"` Collection Count
- Queried via Firestore REST `runAggregationQuery` (`COUNT` on collection `kv` in `projects/video-studio-516307/databases/(default)`):
  - **Document count:** **`13`** (count only, no contents read).

### `node scripts/status-check.mjs https://assetradar-723223152324.asia-southeast1.run.app`
```text
AssetRadar status check — https://assetradar-723223152324.asia-southeast1.run.app — 2026-12-30T13:40:19.965Z (WIB 2026-12-30)
OK   | Server | online (cloudRun, serverless), answered in 1057 ms
FAIL | Network / sources | 21/22 sources reachable, region asia-southeast1; DOWN: BIS statistics API (HTTP 503)
INFO | Optional features | on: cron, finnhub, bps; off: database, sync, push, telegram, gemini, appUrl
OK   | Scheduled tick (hourly) | last run finished 30 s ago
OK   | Daily jobs | brief 2026-12-30; forward 2026-12-30; analyst 2026-12-30
WARN | Prices | 176 assets; commodity 11 (10 open, newest 24 s ago, 10 open but stale); idStock 32 (closed, newest 4.4 h ago); usStock 37 (closed, newest 16.6 h ago); globalStock 6 (closed, newest 82 min ago); index 30 (9 open, newest 15 min ago); forex 10 (10 open, newest 10 min ago, 9 open but stale); crypto 50 (closed, newest 0 s ago)
OK   | News | 60 headlines, newest 7 min ago
OK   | Indonesia macro | 82 indicators, computed 3 min ago; older than usual: govDebt, privateCredit, coal; BPS on
OK   | Sentiment scan IDX | monthly 0/0, statements 0/0, analyst 0/0; newest data 20818 days ago
OK   | Sentiment scan US | monthly 0/0, statements 0/0, analyst 0/0; newest data 20818 days ago
WARN | IDX screener | 0/962 stocks with ratios; prices 0 s ago
OK   | IDX calendar | 0 events, 0/962 stocks checked
OK   | Retail SBN | 9 current series, checked 32 s ago
OK   | Binance | ok, 528 pairs, tickers 54 s ago, weight 492/6000
OK   | Monthly commodities | 5 series, latest month 2026-11
INFO | Daily AI analysis | latest report 2026-12-30
INFO | Morning brief | latest 2026-12-30
INFO | AI forward test | 53 predictions saved since 2026-12-30, 0 scored
INFO | Model arena (live) | 54 predictions saved, 0 scored
Summary: 11 OK, 2 WARN, 1 FAIL
```

---

## 3. Findings & Follow-ups for Claude

1. **Bug in `/api/diagnostics` `setup[]` for Firestore (app code not edited):**
   - Firestore IS active and working: `/api/sync/status` returns `"database":"firestore","enabled":true,"passphraseConfigured":true`, `/api/push/config` returns `"vapidConfigured":true,"serverAlerts":true`, `jobs.database` is `true`, and `13` documents were written to Firestore `kv`.
   - However, `/api/diagnostics` `setup[]` still checks only `SUPABASE_URL` + `SUPABASE_SECRET_KEY` for `id: "database"`, which also causes `sync` and `push` to show `configured: false` in `/api/diagnostics` and `status-check.mjs`. Updating `server/diagnostics.ts` to recognize `FIRESTORE_PROJECT` (and expose `database: "firestore"` if desired) will fix that display.
2. **Upstream `BIS statistics API` returned HTTP `503`:** Transient upstream outage during `status-check.mjs` (21/22 sources reachable).
3. **Background scan caches still warming up:** The first tick spent its time budget running all daily jobs (`forward`, `analyst`, `fundArena`, `brief`); `idxTrace`, `scanIdx`, `scanUs`, `screener`, `calendar`, and `staples` reported `"no time left"` and will populate over the next hourly ticks.
4. **Optional keys not set:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (absent in `.env`), `GEMINI_API_KEY` (intentionally omitted), and Cloud Run env var `APP_URL` (set only as GitHub Actions repo secret).

---

## 4. Follow-up Update — Firestore Security Rules & Redeploy (2026-12-30, commit `bce0df8`)

### 4.1 Firestore Security Rules (`(default)` database)
- Enabled `firebaserules.googleapis.com` on `video-studio-516307`:
  ```bash
  gcloud services enable firebaserules.googleapis.com --project=video-studio-516307 --quiet
  ```
- **Rules before:** None deployed (`GET https://firebaserules.googleapis.com/v1/projects/video-studio-516307/releases/cloud.firestore` returned HTTP `404 NOT_FOUND`; `GET .../releases` returned `{}`).
- **Action taken:** Created ruleset `projects/video-studio-516307/rulesets/5e7647fc-479a-4af2-8065-bd34d79a34f0` and released it to `projects/video-studio-516307/releases/cloud.firestore` via Firebase Rules REST API (no other Firestore changes).
- **Rules after (verified by read-back):**
  ```firestore
  rules_version = '2';
  service cloud.firestore {
    match /databases/{database}/documents {
      match /{document=**} {
        allow read, write: if false;
      }
    }
  }
  ```

### 4.2 Redeploy Cloud Run (`bce0df8`)
- Redeployed `assetradar` from current `main` (`bce0df8 Count Firestore as the database in diagnostics; steady a timing test`) with the exact same flags, env vars (`FIRESTORE_PROJECT=video-studio-516307,VAPID_SUBJECT=<hidden>`), and 7 Secret Manager bindings as `assetradar-00002-bcw`.
- **Result:** Build & deploy succeeded in 2m04s → revision **`assetradar-00003-w9b`** serving 100% traffic at `https://assetradar-723223152324.asia-southeast1.run.app`.

### 4.3 Verification Results
- **`GET /api/health`:**
  ```json
  {"ok":true,"host":"cloudRun","serverless":true,"uptimeSec":18}
  ```
- **`GET /api/sync/status`:**
  ```json
  {"enabled":true,"passphraseConfigured":true,"database":"firestore","loggedIn":false,"serverTime":1798638683794}
  ```
- **`GET /api/diagnostics` (`setup[]` items):**
  - `database`: `configured: true` (`["FIRESTORE_PROJECT"]`)
  - `sync`: `configured: true` (`["SYNC_PASSPHRASE"]`)
  - `push`: `configured: true` (`["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"]`)
  - Also `configured: true`: `cron`, `finnhub`, `bps`
  - `configured: false`: `telegram`, `gemini`, `appUrl`
