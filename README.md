# VaaniSetu — Speak Your Need. Skip the Form.

Voice-first access to 44+ verified Indian government & civic welfare schemes — in Tamil, Tanglish, Hindi, Hinglish, and English.

Built for the **Wispr × Scaler Hackathon (Round 2 — Civic Services Track)**.

- **Live Deployed App:** https://vaanisetu-five.vercel.app/
- **Walkthrough Video (YouTube):** [Insert Public YouTube URL]
- **Idea Deck:** `vaanisetu_submission_doc.pdf`

---

## Why VaaniSetu?

Over 800M+ Indians navigate welfare portals designed for English keyboards and dense bureaucratic forms. Citizens lose benefits due to form literacy barriers, repeated e-Sevai / CSC counter rejections over missing documents, and middlemen charging illegal fees for free ₹0 schemes.

VaaniSetu solves this with:

- **Hold-to-Speak Regional Voice Intake:** Auto-detects Indian languages and code-mixed speech (Tanglish, Hinglish, Tamil, Hindi, English) via Sarvam AI (`saaras:v4` in `codemix` mode) with automatic multi-tier fallback.
- **Zero-Hallucination Deterministic Rule Engine:** Evaluates 44 verified pan-India central and state schemes locally using strict 3-state logic (`PASS | FAIL | UNKNOWN`). Unverified mandatory conditions (such as disability percentage, orphan/martyr status, or landholding) are never falsely marked Eligible.
- **Confidence-Gated Clarifications:** Low-confidence location/slot parses lock the audit and Civic Pass behind an **Awaiting Confirmation** state until confirmed.
- **Anti-Scam & Last-Mile Handoff:** Displays official ₹0 portal fees, verified toll-free helplines, spoken 3-step apply guides, voice document readiness checks, nearest CSC / e-Sevai locator, 1-tap WhatsApp & CSC operator copy, and a bilingual printable e-Sevai Readiness Slip.

---

## Quick Start (Docker Compose — Zero API Keys Required)

VaaniSetu boots locally out of the box with no `.env` file or API keys required (the deterministic rule engine runs 100% locally, and browser Web Speech API handles voice fallback automatically).

```bash
git clone https://github.com/rangapprasathsri-web/vaanisetu.git
cd vaanisetu
docker compose up --build
```

Once running, open **http://localhost:3000** in your browser (subsequent starts can use `docker compose up`).

---

## Environment Variables & API Keys

All cloud API keys are optional. Configure them in a `.env` file (or in Vercel Project Settings for production) to enable cloud Indian-language ASR and TTS:

| Variable | Required? | Purpose | Automatic Fallback if Unset |
|---|---|---|---|
| `SARVAM_API_KEY` | Optional (Recommended) | Primary Indian multilingual & code-mixed ASR via Sarvam AI (`saaras:v4`, `codemix` mode). | Falls back to `GROQ_API_KEY`, then Browser Web Speech API. |
| `GROQ_API_KEY` | Optional | Secondary cloud speech transcription fallback via Groq Whisper. | Falls back to Browser Web Speech API & text input. |
| `LOCAL_ASR_URL` | Optional | Optional self-hosted local ASR endpoint for air-gapped / rural CSC deployments. | Uses cloud ASR or Browser Web Speech API. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` | Optional | Server-side SMS OTP verification for sign-up. | Uses Local Demo OTP (`123456`). |
| `VITE_FIREBASE_*` | Optional | Client-side Firebase Auth & Firestore hybrid sync. | Uses local Web Crypto storage & Guest mode. |

Example `.env`:

```env
SARVAM_API_KEY=your_sarvam_api_key_here
GROQ_API_KEY=your_groq_api_key_here
# LOCAL_ASR_URL=http://localhost:8000/transcribe
```

---

## Local Development & Automated Tests

```bash
# Install dependencies
npm install

# Run local development server
npm run dev

# Run TypeScript strict typecheck
npx tsc --noEmit

# Run deterministic eligibility & regression test suite
npx vitest run

# Build production bundle
npm run build
```

---

## Architecture Overview

- **Voice Layer:** Pointer-captured Hold-to-Speak UI (`touch-action: none`) → `/api/transcribe` (Sarvam `saaras:v4` `codemix` → Groq Whisper → Browser Web Speech API) + `/api/tts` (`audio/mpeg` → `window.speechSynthesis`).
- **Slot Extraction & Language Lock:** Cross-turn `languageRef` lock keeps follow-up prompts in the citizen's detected language; word-to-number normalizer parses spoken numerals across English, Hindi, and Tamil.
- **Deterministic Audit Engine:** Client-side TypeScript rule engine over `src/data/schemes.json` (44 verified central & state schemes) enforcing strict 3-state evaluation with zero LLM hallucination.
- **Offline-First & Portable:** IndexedDB session persistence, service worker support, and a production Nginx + Docker Compose setup.
