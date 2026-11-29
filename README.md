# VaaniSetu — Voice-First Multilingual Civic & Welfare Eligibility Bridge

- **Live Demo URL:** [https://vaanisetu-five.vercel.app/](https://vaanisetu-five.vercel.app/)
- **YouTube Walkthrough:** `[Add YouTube Walkthrough Link Here]`

---

## Quick Start (Zero API Keys Required)

Run VaaniSetu locally in two commands with **no `.env` file** and **no API keys**:

```bash
git clone https://github.com/rangapprasathsri-web/vaanisetu.git && cd vaanisetu
docker compose up --build
```

Open **`http://localhost:3000`** in your browser.

---

## Environment Variables & API Keys

**All keys are optional.** When unset, `docker compose up` automatically falls back to the browser Web Speech API (`SpeechRecognition`), `window.speechSynthesis`, and local Demo OTP (`123456`) so judges can test immediately with zero setup.

| Variable | Scope | Required | Purpose |
| --- | --- | --- | --- |
| `SARVAM_API_KEY` | Server (`api/transcribe.ts`) | Optional | Primary 24/7 Indian ASR via Sarvam AI `saaras:v4` (auto-detects 22 Indian languages + English). |
| `LOCAL_ASR_URL` | Server (`api/transcribe.ts`) | Optional | Self-hosted Indic ASR endpoint (e.g., Google Colab `ai4bharat/indic-conformer-600m-multilingual`). |
| `GROQ_API_KEY` | Server (`api/transcribe.ts`) | Optional | Cloud fallback ASR via Groq `whisper-large-v3-turbo`. |
| `TWILIO_ACCOUNT_SID` | Server (`api/otp-*.ts`) | Optional | Twilio Verify account SID for SMS OTP during account creation (falls back to `123456`). |
| `TWILIO_AUTH_TOKEN` | Server (`api/otp-*.ts`) | Optional | Twilio Verify auth token paired with `TWILIO_ACCOUNT_SID`. |
| `TWILIO_VERIFY_SERVICE_SID` | Server (`api/otp-*.ts`) | Optional | Twilio Verify Service SID for `+91` SMS verification. |
| `VITE_FIREBASE_API_KEY` | Client (`src/services/firebase.ts`) | Optional | Firebase Web API key for Google Sign-In & Firestore sync (falls back to local storage). |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client (`src/services/firebase.ts`) | Optional | Firebase Auth domain. |
| `VITE_FIREBASE_PROJECT_ID` | Client (`src/services/firebase.ts`) | Optional | Firebase project ID. |
| `VITE_FIREBASE_STORAGE_BUCKET` | Client (`src/services/firebase.ts`) | Optional | Firebase storage bucket. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client (`src/services/firebase.ts`) | Optional | Firebase messaging sender ID. |
| `VITE_FIREBASE_APP_ID` | Client (`src/services/firebase.ts`) | Optional | Firebase app ID. |

---

## Features & Architecture

- **Hands-Free Voice Flow:** Web Audio `AnalyserNode` silence detection (1.6s post-speech auto-stop, 6s no-speech timeout, 15s max cap), automatic mic re-opening 250ms after spoken follow-up questions finish, subtle Web Audio earcon chimes (`src/utils/earcons.ts`), and a live volume-reactive mic ring (`src/components/LiquidVoiceOrb.tsx`).
- **Zero-UI Automatic Language Detection & Switching (11+ Indian Languages):** Defaults cleanly to English on load (`en`) and silently switches active UI copy, spoken follow-up questions, and TTS audio (`en`, `hi`, `ta`, `te`, `ml`, `kn`, `mr`, `bn`, `gu`, `pa`, `ur`) to whichever language the citizen speaks—with zero manual language toggles.
- **Priority ASR & Online-First TTS Pipeline:**
  - **ASR (`api/transcribe.ts`):** `Sarvam AI (saaras:v4)` → `LOCAL_ASR_URL` → `Groq Whisper (whisper-large-v3-turbo)` → silent client fallback to browser `SpeechRecognition` (with Android duplicate-buffer protection).
  - **TTS (`api/tts.ts` + `src/utils/speakText.ts`):** Online-first `audio/mpeg` playback for reliable voice output across Brave, Chrome, and mobile, with automatic `window.speechSynthesis` fallback offline.
- **Deterministic Zero-Hallucination Eligibility Engine (`src/engine/`):**
  - Pure TypeScript slot extractor and rule evaluator across **Farmer**, **Student**, **Artisan**, **Startup**, and **General** civic schemes (`src/data/schemes.json`).
  - Hard-disqualifier filtering (`course`, `gender`, `state`, `category`) prevents mismatched schemes from appearing as "Almost Eligible", ranking results strictly as `Eligible` → `Partially Eligible` → `Almost Eligible`.
- **Voice-First Document Readiness Check & Scheme Read-Aloud:**
  - Deduplicates required documents across the top 3 matched schemes (`src/utils/documentChecklist.ts`), asks one Yes/No question at a time in the citizen's language (supporting both voice and large **Yes / No** tap buttons), summarizes **Ready to Apply** vs **Need to Arrange** (with CSC / e-Sevai / MeeSeva / Tehsil guidance), and adds a speaker button (`🔊`) on every scheme card.
- **Offline Persistence, Auth & Civic Pass PDF:**
  - IndexedDB session persistence (`src/services/db.ts`), local Web Crypto SHA-256 + optional Twilio OTP / Firebase Auth (`src/utils/authStore.ts`, `src/components/LoginPage.tsx`), and downloadable **Verified Citizen Civic Pass PDF** (`src/services/pdfGenerator.ts`).

---

## Optional: 22-Language Indian ASR via Google Colab (IndicConformer)

1. Open [`colab/indic_asr_server.ipynb`](colab/indic_asr_server.ipynb) in Google Colab and switch runtime to **T4 GPU**.
2. Accept the Hugging Face license for `ai4bharat/indic-conformer-600m-multilingual` and add your **`HF_TOKEN`** in Colab Secrets.
3. Run all 4 cells — Cell 4 prints a public `https://....trycloudflare.com` HTTPS URL.
4. Set `LOCAL_ASR_URL` in your Vercel project environment variables to that URL (`api/transcribe.ts` forwards audio to `${LOCAL_ASR_URL}/transcribe` with a 15s timeout and falls back to Groq Whisper or browser Web Speech API if unreachable).

---

## Roadmap

- **Aadhaar e-KYC Integration:** Optional consent-based demographic pre-fill via UIDAI e-KYC.
- **DigiLocker Document Verification:** Automatic verification of Income, Caste/Community, and Marksheet certificates from DigiLocker.
- **Direct Portal Submission:** One-tap assisted submission to National Scholarship Portal (NSP), PM-KISAN, and state e-Sevai APIs.
