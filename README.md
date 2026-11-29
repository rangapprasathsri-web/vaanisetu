# VaaniSetu — Universal Multi-Citizen Voice & Offline Civic Bridge

## Quick Start (One-Command Docker)

Run the hardened production container with **zero API keys** and **zero `.env` configuration**:

```bash
docker compose up --build
```

Then open **http://localhost:3000** in your browser.

For local development and test execution:

```bash
npm install
npx tsc --noEmit
npx vitest run
npm run build
```

---

## Architecture Overview

VaaniSetu unifies 4 citizen workflows in a single schema-driven (`src/schemas/personas.ts`), deterministic, offline-first web application:

1. **Farmer**: Landholding (acres/hectares), Crop Type, State, Annual Income → **PM-KISAN**, **PM Fasal Bima Yojana (PMFBY)**, **Kisan Credit Card (KCC)**, **Soil Health Card**.
2. **Student**: NSP 2026–27 & State scholarships (**PM YASASVI**, **PM-USP CSSS**, **AICTE Pragati**, **Post-Matric SC/ST/OBC**, **Tamil Nadu Pudhumai Penn**, **Tamil Pudhalvan**, **TN First Graduate**, **NMMS**, **Top Class SC**, **Minority Post-Matric**, **DST INSPIRE SHE**, **AICTE Swanath**).
3. **Small Business / Artisan**: Trade/Business Type, Age, State, Family Member in Govt Service → **PM Vishwakarma** (18 notified traditional trades, age >= 18, no govt employee in family), **PM SVANidhi**, **PM MUDRA Yojana**.
4. **Teacher / CSC Volunteer**: Rapid-fire cross-category screening queue across Farmers, Students, and Artisans exporting a **Verified Citizen Screening Summary PDF**.

### Key Innovations

- **Live Zero-Hallucination Eligibility Audit Trail (`src/engine/eligibilityEngine.ts`)**: Pure deterministic rules engine displaying green/red rule-check verification pills (`✓` / `✗`) on every scheme card, plus an amber **Almost Eligible — Missing 1 Criterion** explanation spoken aloud.
- **Dual-Mode Acoustic & Offline Resilience HUD**:
  - **Confidence-Gated Clarification**: Tracks ASR confidence per field (`>=80%` emerald vs `<80%` amber `Needs Confirmation`) with a one-click **Simulate Noisy Input** demo button.
  - **Interactive Offline Edge Mode**: IndexedDB persistence (`src/services/db.ts`) with quota-safe error handling plus a one-click **Test Offline Mode** header toggle.
- **Swappable Voice Provider (`src/services/voiceProvider.ts`)**: Isolates Web Speech API (`SpeechRecognition` / `speechSynthesis`) behind a clean `VoiceProvider` interface with adapter hooks for server-proxied Sarvam AI (Saaras/Bulbul) or local ONNX speech models, exposing **zero `VITE_*` secret keys**.
- **Production Nginx & Docker Hardening**: Multi-stage `node:22-alpine` → `nginx:alpine` with `HEALTHCHECK`, SPA fallback, gzip compression, `no-cache` on `index.html`, 1-year immutable `/assets/*` caching, and `X-Frame-Options`, `X-Content-Type-Options`, and `Referrer-Policy` headers.

## Optional: 22-Language Indian ASR via Google Colab (IndicConformer)

1. Open [`colab/indic_asr_server.ipynb`](colab/indic_asr_server.ipynb) in Google Colab and switch runtime to **T4 GPU**.
2. Accept the Hugging Face license for `ai4bharat/indic-conformer-600m-multilingual` and add your **`HF_TOKEN`** in Colab Secrets.
3. Run all 4 cells — Cell 4 prints a public `https://....trycloudflare.com` HTTPS URL.
4. Set `LOCAL_ASR_URL` in your Vercel project environment variables to that URL (`api/transcribe.ts` automatically forwards audio to `${LOCAL_ASR_URL}/transcribe` with a 15s timeout and falls back to Groq Whisper or browser Web Speech API if unreachable).
