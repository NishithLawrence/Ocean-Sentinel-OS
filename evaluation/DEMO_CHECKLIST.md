# Ocean Sentinel OS demo checklist

Use the [production website](https://ocean-sentinel-os.vercel.app) and [API health endpoint](https://ocean-sentinel-api.onrender.com/health). This checklist is preparation, not evidence that either demo run has happened.

1. Approximately two minutes before presenting, open `/health` and allow Render Free to wake.
2. Confirm HTTP 200 and `model_loaded: true`, `mode: onnx`, `model_version: resnet50-v1`.
3. Open a fresh browser session.
4. Sign in with the existing evaluator account using credentials from the approved private channel; never display them on screen.
5. Explain the dashboard and identify simulated or stored demonstration data.
6. Show the reef map and site details.
7. Open Coral Scan.
8. Upload an appropriate coral image with permission to display it, then select a reef site.
9. Explain the predicted class, confidence and the low-confidence warning if present. State that the model is not scientifically validated for operational decisions.
10. Explain the risk assessment and whether its telemetry source is **simulated** or unavailable (image-only).
11. Download and open the authenticated PDF report.
12. Find the prediction in Scan History and show filtering or pagination.
13. Sign out.

## Two-run acceptance

| Run | Date and time | Login through logout completed? | Errors or delays | Reviewer |
| --- | --- | --- | --- | --- |
| 1 | | | | |
| 2 | | | | |

## Backup screen recording checklist

- [ ] Record one complete demo flow only after checking that it contains no passwords, tokens, private environment files, browser developer tools with secrets, or administrative dashboards.
- [ ] Use a permitted image and avoid identifiable participants or private reef coordinates.
- [ ] Show the deployed URL and the model-ready health response without exposing credentials.
- [ ] Check that the recording opens, has usable audio, and is stored in an approved private location.
- [ ] Keep a copy available offline for presentation fallback.

No backup recording is claimed to exist. Real participant usability testing remains pending.
