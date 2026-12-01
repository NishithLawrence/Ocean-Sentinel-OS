# Ocean Sentinel OS

Ocean Sentinel OS is a university demonstration of coral image classification and reef operations. A React frontend connects to a FastAPI backend that runs a ResNet50 ONNX model and stores predictions in PostgreSQL. The model assists review; it has **not** been scientifically validated for operational conservation decisions.

- [Production website](https://ocean-sentinel-os.vercel.app)
- [Production API health](https://ocean-sentinel-api.onrender.com/health)

## Features

JWT login protects coral scans, scan history, authenticated PDF reports, reef data, missions, teams, alerts and analytics. Coral Scan accepts a JPEG or PNG up to 5 MiB and displays class probabilities, a low-confidence warning, risk explanation and the source of any **simulated** telemetry. History filters scans by site and UTC dates. The dashboard and reef map display stored demo data; simulated values are labelled. Administrative profile editing, password changes and remote session management are not available in this demo.

## Stack and repository

| Path | Purpose |
| --- | --- |
| `backend/` | FastAPI, SQLAlchemy, psycopg 3, ONNX Runtime CPU, model downloader and tests |
| `frontend/` | React, Vite, Tailwind, Leaflet and frontend utility tests |
| `ml/` | Training documentation and local artifacts; model weights and dataset images are excluded from Git |
| `datasets/` | Dataset provenance and rights notes |
| `evaluation/` | Local-only M9 result tables and M10 browser evidence; excluded from this public commit except the safe demo checklist |

Production hosts the static frontend on Vercel, the API on Render Free and PostgreSQL on Neon. The trained ONNX file is downloaded at Render build time from a private Hugging Face repository. The browser never connects to PostgreSQL or Hugging Face directly.

## Local prerequisites and setup

Use Python 3.13, Node.js compatible with the Vite version in `frontend/package.json`, npm and a backend virtual environment. Copy `backend/.env.example` to the ignored `backend/.env` and `frontend/.env.example` to the ignored `frontend/.env.local`; replace placeholders privately. Do not commit environment files or enter credentials in frontend `VITE_` variables.

Backend configuration names:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | SQLAlchemy SQLite URL for local work or Neon PostgreSQL URL with TLS in production |
| `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | JWT signing and lifetime; use a strong private production secret |
| `CORS_ORIGINS` | Allowed frontend origins |
| `ENVIRONMENT`, `DEMO_SEED` | Runtime validation and idempotent demo initialization |
| `MODEL_MODE`, `MODEL_DOWNLOAD_URL`, `MODEL_SHA256`, `HF_TOKEN` | ONNX mode, approved HTTPS artifact, hash and private read-only Hugging Face access |
| `ALLOW_EPHEMERAL_SQLITE` | Explicit opt-in for disposable SQLite in production only |
| `EVALUATOR_EMAIL`, `EVALUATOR_PASSWORD` | Optional first-time evaluator provisioning; do not reset an existing account |

Frontend configuration names: `VITE_API_BASE_URL` points to the backend `/api/v1`; `VITE_CARTO_BASEMAP_KEY` is the approved CARTO map key; `VITE_PREDICTION_MOCK` is for local UI fixtures only and must remain false in production. Never put database credentials or `HF_TOKEN` in `VITE_` variables.

From two PowerShell terminals:

```powershell
cd D:\Ocean_os\backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

```powershell
cd D:\Ocean_os\frontend
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173/` and check `http://127.0.0.1:8000/health`. Local SQLite is supported. To use the real ONNX model locally, obtain the authorized private artifact through the documented downloader, set `MODEL_MODE=onnx` and the verified hash, and keep the model outside Git.

## Tests

```powershell
cd D:\Ocean_os\backend
.\.venv\Scripts\python.exe -m pytest -q
cd D:\Ocean_os\frontend
node --test src/utils/*.test.js
npm.cmd run build
npm.cmd run lint
```

The M9 production integration results used synthetic images and sequential requests: 30/30 warm and 50/50 reliability predictions succeeded, with median backend latency of 3,218 ms. The raw result tables remain local under `evaluation/` and are excluded from this public commit. These results measure API reliability and latency, **not** classification accuracy. Usability results require real participants.

## Deployment and limits

See [DEPLOY.md](DEPLOY.md) for the Render build and start commands, required production variables and rollback procedure. The deployed commit verified before M10 was `7e009ce`. M10 changes on the feature branch are not yet merged or deployed. Render Free can sleep after inactivity; the observed M9 first-login duration after 16 idle minutes was 49.97 seconds. Exact Render RAM use was not measured.

The dataset is a strong match to [Healthy and Bleached Corals Image Classification](https://www.kaggle.com/datasets/vencerlanz09/healthy-and-bleached-corals-image-classification), but the original archive was not available for hash comparison. Individual Flickr photograph licenses and permission to host the trained model remain unverified. Keep the model repository private. Local dataset notes and the model card retain measured training metrics and further limitations; those files are excluded from this public commit.
