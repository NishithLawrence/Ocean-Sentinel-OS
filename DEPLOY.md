# Deploy Ocean Sentinel OS

**Status: Neon integration and local acceptance completed; Git publication, model distribution, and Render/Vercel deployment remain pending approval.** This is a noncommercial university demonstration. It uses Vercel for the Vite SPA, Render for one FastAPI/ONNX Runtime CPU worker, and Neon for persistent PostgreSQL. The browser sends HTTPS API requests directly to Render. Prediction PDFs are generated from persisted rows.

Read-only checks returned HTTP 200 for the existing Vercel landing page and direct Coral Scan path. The existing Render health response returned HTTP 200 with `status: ok` and no model readiness fields. The public GitHub Releases API returned an empty list. These checks did not establish the live branch, plan, environment, or current deployed scan workflow.

## 1. Prerequisites and free hosting

Use the existing GitHub repository, the existing Render and Vercel projects, a free Neon project, and an authorized CARTO basemap key. Keep all accounts on free plans. Review plan eligibility and quotas in each dashboard. Do not add payment methods or upgrade just to finish this setup.

Official sources checked **2026-11-30**.

| Provider | Verified terms relevant to the demo | Sources |
|---|---|---|
| Render | Free web services have 512 MB RAM and 750 running instance hours per workspace per month. They spin down after 15 minutes idle. Runtime filesystem changes are lost on restarts, redeploys and spin-down. Persistent disks and shell access are unavailable on Free. Free Render Postgres expires after 30 days. Deploy command timeouts are 120 minutes for build and 15 minutes for start. Monthly build and outbound bandwidth allowances are tracked per workspace. The free quickstart requires no payment. | [Free services](https://render.com/docs/free), [compute limits](https://render.com/pricing), [build and start limits](https://render.com/docs/deploys), [Python version](https://render.com/docs/python-version), [free quickstart](https://render.com/docs/your-first-deploy) |
| Vercel | Hobby is free for personal, noncommercial use. The published limits include a 45-minute build, 100 MB CLI source upload, and one concurrent build. This app uses statically hosted Vite output and no Vercel functions. | [Hobby](https://vercel.com/docs/plans/hobby), [limits](https://vercel.com/docs/limits), [Vite SPA](https://vercel.com/docs/frameworks/frontend/vite), [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) |
| GitHub | Releases can carry binary assets outside Git history. Individual assets must be under 2 GiB. Assets in this public repository are public after publication. Release management requires write access. | [About releases and quotas](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases) |
| Neon | Pricing lists Free without a credit card, 100 CU-hours per month and 1 GB storage per project. Use the dashboard-provided Postgres URL and TLS. Older Neon announcements list different quotas. | [Current pricing](https://neon.com/pricing), [secure connections](https://neon.com/docs/connect/connect-securely) |
| CARTO | External Leaflet basemap requests require a key. A free noncommercial key allows up to five million tile requests monthly under the published terms. Preserve visible CARTO and OpenStreetMap attribution. | [Get a key](https://carto.com/basemaps/apikey/), [terms](https://carto.com/legal/basemap-terms/), [attribution](https://carto.com/attribution/) |

Check the Render workspace usage page before deployment. The Hobby Starter build pipeline has 500 minutes/month, 8 GB RAM and a 16 GB build disk limit. These resources are separate from the 512 MB web service. Check the spend limit if the workspace already has a payment method. [Render build pipeline and usage limits](https://render.com/docs/build-pipeline)

Dashboard plan settings, proxy allowlists and project configuration were not accessible for verification. Check any domain restrictions for the existing CARTO key privately with its owner.

## 2. Repository and service roots

The Git remote is [NishithLawrence/Ocean-Sentinel-OS](https://github.com/NishithLawrence/Ocean-Sentinel-OS). The unauthenticated GitHub API reported a public repository with default branch `main`. Write access was not established. The local integration branch is `feature/app`.

- `frontend/` contains the Vite SPA and its Vercel rewrite configuration. Configure the existing Vercel project root as `frontend`.
- `backend/` contains the Python application, requirements, build-time downloader and model artifacts. Configure Render root as `backend`.
- `ml/` contains model documentation, metrics and figures. `ml/examples.png` includes dataset photographs and `ml/split.csv` contains source image paths; exclude both until provenance and redistribution rights are resolved. Review the model card before staging it.
- Root `neon.ts`, `package.json` and `package-lock.json` declare only Neon configuration tooling. The Vercel project must remain rooted at `frontend/`, where its own package files control the build.

The root and frontend Vercel rewrite configs both target `/index.html`. The root copy is a legacy fallback. The recommended project root selects `frontend/vercel.json`, which defines the Vite build. Keep the actual project rooted at `frontend`.

## 3. Model distribution and integrity

Use an approved, versioned GitHub Release asset for real deployment. **Model publication is blocked until the user reviews dataset provenance, redistribution rights and the model card, then explicitly approves release publication.** Existing repository visibility stays unchanged. A private approved HTTPS artifact URL may be considered separately if it can be accessed without sharing private credentials or opening the repository.

| Local artifact | Bytes | SHA-256 |
|---|---:|---|
| `backend/models/model.onnx` | 93,967,653 | `4e0ffaf01b94d93f769b5020ab3e9ded2c81c979b990e124eaff171675b600fb` |
| `backend/models/labels.json` | 23 | `c0109323d807222b43c5a81ef38e5722e31eb23f8263000cb1ef75f715b014bb` |
| `backend/models/preprocess.json` | 358 | `2f4785f1d3ce7f2c657ce3d6b275768bd1e3c2891400e387a3648d9f6ce9f197` |

Keep the two JSON files in the reviewed source. Never stage the ONNX weights, checkpoints, training archives or private databases. Keep the versioned release asset at the reviewed checksum. Copy the actual asset URL from the approved release into Render privately.

The build step `python scripts/fetch_model.py` reuses a matching local artifact. Otherwise it downloads from the configured HTTPS URL into a same-directory temporary file, enforces size and network/time limits, verifies SHA-256, then atomically replaces the target. It rejects HTTPS downgrades and sanitizes failures. The runtime checks the file hash again before loading. The expected class order is `["bleached","healthy"]`. Input `input` is RGB resized directly to 224×224 with no crop, normalized using ImageNet means and standard deviations and laid out as NCHW float32. Output `probabilities` already includes softmax.

Render's build produces the files used by the start command. A separate pre-deploy command uses a different filesystem and is unavailable for free web services. Download the model during build and verify its presence at the first start. Runtime-generated files disappear on spin-down. A new process should load the model from that deployment's build output. No routine startup download is configured. Verify this boundary in the actual Render service. [Render deploy steps](https://render.com/docs/deploys)

## 4. Database and demo initialization

The existing free Neon project `lingering-star-82097761`, branch `production`, is linked with the Neon CLI and its Postgres-only policy was deployed. Use the **pooled** `DATABASE_URL` for the web application, keep its TLS parameters, and store it only in Render. Reserve `DATABASE_URL_UNPOOLED` for direct connection tasks such as migrations. The application accepts `postgresql://` and uses psycopg with two pooled connections and one overflow connection. Connection checks and timeouts are enabled. History filters use UTC dates explicitly on PostgreSQL. SQLite remains supported for local work.

The schema uses SQLAlchemy metadata creation for a fresh demo database. Keep existing data when upgrading. `create_all` does not migrate existing PostgreSQL columns. Review and apply an explicit migration for any future existing schema change. PostgreSQL startup serializes schema creation and demo seeding with transaction advisory locks. No migration of original local records is approved.

Set `DEMO_SEED=true` for the demo. The authorized Neon initialization created eight tables, 11 reef sites and one **simulated** observation on its first reef with DHW 4.0 and SST anomaly 1.0 °C. This is a demonstration input. No missions, teams, predictions or historical results are seeded. Repeated initialization preserved row counts and existing records. Local acceptance scans subsequently created real inference prediction rows in Neon. The original SQLite database was not migrated.

If external PostgreSQL cannot be provisioned, the explicit fallback is `ALLOW_EPHEMERAL_SQLITE=true` plus `DATABASE_URL=sqlite:///./ocean_sentinel.db`. Expect loss of scans and accounts on restart, spin-down, or redeploy on Render Free. Prediction PDF regeneration relies on preserved database rows. Legacy mission PDF files stored on the service filesystem are subject to the same runtime filesystem lifecycle.

## 5. Evaluator account

1. The approved Neon seed already created a dedicated **Marine Conservation Officer** evaluator with a bcrypt password hash. The Git-ignored local acceptance file holds its credentials; keep them out of Git, logs and chat.
2. Existing evaluator passwords are preserved on later seed runs. An email collision requires private review. Render does not need `EVALUATOR_EMAIL` or `EVALUATOR_PASSWORD` to reuse this Neon account; add both only for an approved first-time account provision on a different database.
3. Share credentials through an approved private channel, such as a password manager share. For an ephemeral SQLite demo, account availability after restart requires reprovisioning.
5. Verify with a separate ordinary test account that history is scoped and PDF access to another owner's scan returns 404.

## 6. Render settings

Use the existing service after confirming its identity. `render.yaml` is a reviewable template. Do not import a new Blueprint if that would create a duplicate service.

| Setting | Value |
|---|---|
| Branch and auto-deploy | `main`, Off until approved |
| Root and plan | `backend`, Free |
| Runtime | Python 3.13.5 |
| Build | `python -m pip install -r requirements.txt && python scripts/fetch_model.py` |
| Start | `python -m uvicorn app.main:app --host 0.0.0.0 --port "$PORT" --workers 1 --no-proxy-headers` |
| HTTP health | `/health` |

A missing artifact or checksum mismatch leaves the inference service degraded if the app starts. Predictions return 503 and never switch to stub. A failed build keeps the previous release. Render's HTTP probe alone cannot distinguish a degraded JSON body from successful model readiness. Verify the JSON before deploying the frontend.

### Backend environment

| Name | Value or action |
|---|---|
| `PYTHON_VERSION` | `3.13.5` |
| `ENVIRONMENT` | `production` |
| `JWT_SECRET_KEY` | Strong unique production secret. Generate at least 32 random bytes in a password manager and store privately. This repository uses this exact variable name. |
| `DATABASE_URL` | Copy the approved Neon pooled DSN privately, with `sslmode=require` or stronger. Preserve any provider-supplied channel binding parameter. Never place it in a Vite variable. |
| `CORS_ORIGINS` | `https://ocean-sentinel-os.vercel.app`. Add `http://localhost:5173` only for approved development testing. |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | `60` |
| `MODEL_MODE` | `onnx` |
| `MODEL_DOWNLOAD_URL` | Actual approved HTTPS release asset URL. |
| `MODEL_SHA256` | ONNX SHA-256 above. |
| `DEMO_SEED` | `true` for the initial demo. |
| `EVALUATOR_EMAIL`, `EVALUATOR_PASSWORD` | Optional pair used for first provisioning only; leave unset when reusing the existing Neon evaluator. |
| `ALLOW_EPHEMERAL_SQLITE` | False or unset with Neon. True only for the agreed disposable fallback. |
| `PORT` | Provided by Render. |

The deployment deliberately leaves forwarded-address handling disabled until the immediate Render proxy peers and trusted ingress behavior are confirmed. Login throttling remains enforced, though clients sharing a proxy may share a quota. Prediction throttling is keyed by authenticated user ID. In-memory limits reset on restart and each worker tracks its own counters. Keep one worker and never configure blanket forwarding trust. Verify the cloud ingress settings against official provider guidance before choosing an allowlist. [Render proxy guidance](https://render.com/articles/how-render-handles-ddos-attacks)

## 7. Vercel settings

Reuse the existing Ocean Sentinel OS project and verify its Git source, production branch and aliases in the dashboard. Configure root `frontend`, framework Vite, Node 24.x, install `npm ci`, build `npm run build`, output `dist`, and production branch `main` once approved. The SPA rewrite covers `/login`, `/dashboard`, `/coral-scan`, `/history`, and `/reports`. Verify route restoration from a signed-out production browser.

| Name | Value or action |
|---|---|
| `VITE_API_BASE_URL` | Actual approved Render HTTPS service URL followed by `/api/v1`. Confirm the live Render hostname before entry. |
| `VITE_PREDICTION_MOCK` | `false` |
| `VITE_CARTO_BASEMAP_KEY` | Existing authorized browser-facing CARTO key. Verify any key restrictions privately. |

Vite environment variables are visible to the browser. Store backend secrets, PostgreSQL credentials and GitHub tokens only in backend or private operator settings. The Vercel production build rejects missing or non-HTTPS API URLs, local or numeric hosts, credentials embedded in URLs and mock configuration. The health call targets the backend origin at `/health`.

## 8. Reviewed Git publication plan

**Review and obtain explicit approval before each commit, push, merge, release publication or production deploy.** The M2–M8 integration was committed locally on `feature/app` as `f2a4637`. The follow-up team recommendation fix requires a separate reviewed commit. A team is recommended only when its specialization matches and it is available with members; otherwise the response has null team fields and says "No suitable team available." Keep `ml/examples.png`, `ml/split.csv` and `backend/models/model.onnx` out of Git while dataset rights are unresolved.

Review at repository root. Close or disable automatic production and preview deployment paths before any publication. Verify Render Auto-Deploy Off and Vercel Git production/preview behavior in the dashboards. If a push would trigger an unapproved deployment, postpone the push.

```powershell
git status --short --branch --untracked-files=all
git diff --stat
git diff -- frontend/src backend/app/config.py backend/app/database.py backend/requirements.txt
git ls-files --others --exclude-standard -- frontend/src backend/app backend/models
git check-ignore backend/models/model.onnx backend/ocean_sentinel.db backend/.env frontend/.env pushlog.txt
```

The following commands stage only reviewed application and deployment paths. Review the complete frontend source list shown above first. Stage `ml/` only after reviewing its redistribution rights and contents.

```powershell
git add -- .gitignore DEPLOY.md render.yaml frontend/.env.example frontend/vercel.json frontend/vite.config.js
git add -- neon.ts package.json package-lock.json
git add -- frontend/src
git add -- backend/.env.example backend/requirements.txt backend/requirements-test.txt backend/models/labels.json backend/models/preprocess.json
git add -- backend/app/database.py backend/app/main.py backend/app/models/__init__.py backend/app/models/prediction.py backend/app/ai/risk_engine.py
git add -- backend/app/auth/dependencies.py backend/app/routers/admin_router.py backend/app/routers/auth_router.py backend/app/routers/prediction_router.py
git add -- backend/app/schemas/prediction.py backend/app/services/image_preprocessing.py backend/app/services/inference_service.py backend/app/services/prediction_service.py
git add -- backend/app/services/demo_seed.py backend/app/middleware/rate_limits.py backend/app/reports/report_generator.py backend/app/tests backend/scripts/fetch_model.py
git add -- backend/app/config.py backend/app/schemas/risk_assessment.py backend/app/services/risk_assessment_service.py backend/app/services/ai_recommendation_service.py
git diff --cached --name-only
git diff --cached --stat
git diff --cached --check
```

Confirm the staged tree contains no private configuration, database, weights, archives, logs or unrelated user edits. Re-run acceptance against the reviewed source. After explicit commit approval, `git commit -m "Integrate Ocean Sentinel OS demo and deployment preparation"` commits the staged set. After separate push approval, `git push -u origin feature/app` publishes the branch without modifying `main`. After merge approval, merge a reviewed PR into `main` on GitHub. Do not force push.

## 9. Dashboard handoff and deployment order

1. Reuse the already-provisioned free Neon project. Copy its pooled TLS DSN privately into the existing Render service when deployment is approved.
2. Review the training dataset provenance and artifact redistribution rights. After explicit approval, use GitHub **Releases → Draft a new release**, target the approved commit, choose a versioned tag such as `resnet50-v1`, attach only the verified local `model.onnx`, and publish the approved release. Copy the actual asset URL.
3. Open the existing Render service and confirm its repository, branch, free plan and domain. Keep automatic deploys off while preparing.
4. Set its root, build, start and health path as specified above. Add the backend variables privately. The existing Neon evaluator does not require reprovisioning.
5. After deploy approval, manually deploy the reviewed commit. In logs, verify the artifact was downloaded or already matched, startup completed, and the CPU model ready line appeared. Check for database errors or restart loops.
6. Verify `/health` and record the actual JSON. Check Render memory metrics during startup, after model load, first scan, a few sequential scans, a PDF download and after requests settle.
7. Configure the existing Vercel project's production environment and root. Confirm the Render HTTPS URL and the CORS origin match the deployed frontend. Deploy only after approval and after ONNX readiness is confirmed.
8. Use an independent fresh browser. Open `/coral-scan` directly, sign in as the evaluator, confirm route restoration, load a site and upload an authorized JPEG or PNG. Check both probabilities, risk and actions, simulated telemetry, and `resnet50-v1`. Download and open the PDF. Confirm the scan remains in History after refresh.
9. Check Dashboard and CARTO map, signed-out and cross-owner restrictions, sign-out, fresh independent-tab isolation, and 390 px layout. Capture deployed status, measured memory and the actual response. Verify persistence across a redeploy only after separate approval.

## 10. Health, demo warm-up and memory

The recorded backend is `https://ocean-sentinel-api.onrender.com`. Confirm it is the actual service hostname before using the command. Run it once about two minutes before presenting. Do not set up automated periodic warm-up.

```powershell
$health = Invoke-RestMethod 'https://ocean-sentinel-api.onrender.com/health' -TimeoutSec 90
if ($health.status -ne 'ok' -or $health.model_loaded -ne $true -or $health.mode -ne 'onnx' -or $health.model_version -ne 'resnet50-v1') {
  throw 'Trained model is not ready. Inspect Render logs before presenting.'
}
$health
```

Expected successful response:

```json
{"status":"ok","model_loaded":true,"model_version":"resnet50-v1","mode":"onnx"}
```

| Cloud phase | Render service memory |
|---|---|
| Before initialization, where visible | Pending approved deploy |
| Model loaded | Pending approved deploy |
| First prediction | Pending approved deploy |
| Repeated sequential predictions | Pending approved deploy |
| PDF generation | Pending approved deploy |
| Settled after requests | Pending approved deploy |

Record timestamps, service/container metric and graph interval. If available on the platform, record process RSS separately. Free service metrics may be too coarse to resolve short peaks. Watch for process OOMs and restarts. The ONNX file size and local Windows measurements do not establish whether the model fits within the 512 MB service cap.

## 11. Troubleshooting and rollback

- **Build fails or hash differs** — verify the approved release, checksum, access and HTTPS URL. Fix the build rather than substituting weights.
- **Degraded model health** — inspect the startup log for missing file, hash mismatch or ONNX/metadata initialization failure. Verify service root and build output.
- **Out of memory** — record the observed maximum and restart reason. Keep one worker. Test any thread, arena or optimization changes against the exact pinned file and verify parity before deploying. If measured changes still fail, obtain approval before evaluating EfficientNetB0 or an alternative free CPU inference host.
- **Connection error** — check the database URL, TLS, free tier limits and service connectivity privately. Do not print the DSN.
- **Login or CORS error** — verify the actual Origin and frontend API URL, expiry, and both service logs. Keep the exact allowlist.
- **History lost** — check for a local ephemeral SQLite URL or a database switch. Neon should survive approved service replacement.
- **Front-end deep link 404** — verify the Vercel root, output directory and SPA rewrite.
- **Rollback** — after approval, roll back to a known-good Render deployment and the matching Vercel deployment. Render Free offers the two most recent rollback targets. Keep the same database and model version pair when compatible. Review database schema compatibility before a rollback. Restore from a provider backup only as a separately approved data operation.

## 12. Local regression results

- Backend `python -m pytest -q` returned 55 passed after the team recommendation regression tests, with two existing deprecation warnings. `pip check` found no broken requirements.
- The binary-only resolver downloaded the CPython 3.13 x86-64 Linux runtime wheels, including ONNX Runtime CPU and psycopg binary. This checked dependency availability. It did not run a Render Linux container.
- A production-settings run using an explicitly opted-in temporary SQLite database loaded the actual pinned ONNX artifact and returned HTTP 200 for evaluator login, prediction, filtered history, and PDF. The repeated seed left 11 reefs, one ordinary evaluator, one simulated observation and zero predictions before the test upload.
- The frontend build and lint exited successfully. The simulated Vercel production build rejected an HTTP loopback API URL and rejected mock mode. It succeeded with the approved-format HTTPS URL and mock disabled.
- Neon CLI initialization and Postgres-only deployment completed. A live psycopg/TLS connection, eight tables, 11 reefs, one simulated observation, password hashing, evaluator login, real ONNX prediction persistence, ownership restrictions, history and PDF were verified. Prediction ID 1 remained accessible after restarting an isolated backend. The user reported a passing manual browser scan, history with three saved predictions and an opened PDF. The original SQLite database and model artifact were unchanged.
- Render memory, proxy trust, build-time cloud model retrieval and the deployed Render/Vercel workflow remain pending approval and verification.
