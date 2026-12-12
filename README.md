# BriefReady — Strict Scope Auditor

> **Zero-hallucination scope auditing that turns messy client messages into sign-off ready project briefs.**
> Built by **Team OptimaCore**.

---

## Team OptimaCore & Module Ownership

| Member | Role | Module Ownership |
| --- | --- | --- |
| **Madhav Daluka** | Backend, AI Schema & Integration Lead | `server/` (`Express` API, `gemini-3.5-flash-lite` strict JSON schema & prompts, `/api/merge-reply`, optional MongoDB persistence, Render/Vercel deployment) |
| **Mridul Gupta** | Verification Engine & Scoring Architect | `client/src/engine/` (`quoteVerifier.js`, `provenanceManager.js`, `readinessScorer.js`, `exportFormatter.js`, `Vitest` unit suite) |
| **Sankalp Singh Chauhan** | Frontend Workspace & UX Lead | `client/src/components/`, `client/src/App.jsx`, `client/src/services/api.js`, `client/src/data/samplePresets.js` (split-screen workspace, Click-to-Trace UI, inline editor, drafts drawer) |

---

## The Problem & Zero-Hallucination Approach

Freelancers and agencies routinely lose margin and trust when vague client messages (*"modern website ASAP, tight budget, add user login + Stripe"*) get turned into assumed requirements.

**BriefReady** refuses to guess:
1. **Strict Schema Enforcement:** `gemini-3.5-flash-lite` runs with `responseMimeType: "application/json"` and an OpenAPI `responseSchema` forcing unstated fields to `"To be confirmed"` (`provenance: "TBC"`, `quote: null`).
2. **Backend Verbatim Guard:** Every extracted quote is checked and recovered against the client's exact input before leaving the server.
3. **Client-Side Deterministic Verification:** Before the React UI renders any fact, `quoteVerifier.js` independently re-verifies every quote character-for-character—unmatched quotes are flagged `Unverified — Needs Review` and penalized in the Readiness Score.

---

## Architecture

```text
+-----------------------------------------------------------------------+
|                       React Workspace (client/)                       |
|  InputPanel  |  SourceViewer (Thread)  |  Audit / Brief / Questions   |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|             Pure JS Verification Engine (client/src/engine/)          |
|  quoteVerifier.js (3-Pass)  |  readinessScorer.js  |  provenanceMgr   |
|  exportFormatter.js (WhatsApp / Email / Markdown Scope Boundary)      |
+-----------------------------------+-----------------------------------+
                                    | HTTPS JSON (/api/analyze, /api/merge-reply, /api/drafts)
                                    v
+-----------------------------------------------------------------------+
|                 Express + Gemini API Server (server/)                 |
|  briefRoutes.js (rate-limited) -> geminiService.js + briefSchema.js   |
|  gemini-3.5-flash-lite (Strict JSON) + Verbatim Quote & Merge Guards |
+-----------------------------------+-----------------------------------+
                                    | Optional Persistence (503 if unset)
                                    v
+-----------------------------------------------------------------------+
|                  MongoDB / Mongoose (BriefDraft.js)                   |
+-----------------------------------------------------------------------+
```

---

## Key Differentiators

- **Click-to-Trace Highlighting:** Click any verified emerald/amber quote in the conversation thread (or any audit card) to cross-scroll and pulse-highlight the exact source phrase across multi-turn replies.
- **3-Pass Deterministic Quote Verifier:** `findQuoteSpan` runs exact `indexOf` → smart-quote/whitespace-normalized index mapping → safety fallback (`Unverified — Needs Review`), guaranteeing lossless highlight reconstruction.
- **Provenance Separation (`Client Quoted` vs. `Builder Proposed` vs. `TBC`):** Edits by the builder never masquerade as client requirements; restoring the original quote restores `Client Quoted`.
- **Live Scope Readiness Score (0–100%):** Transparent weighted score combining quoted fields, responsibility ownership, vague-term penalties, high-importance blockers, contradiction penalties, and unmatched-quote penalties.
- **Contradiction & Hidden Dependency ("Iceberg") Detector:** Surfaces clashing expectations (e.g., *"simple 1-page site"* vs. *"user login + weekly blog + Stripe"*) and unsettled sub-decisions without silently adding them to scope.
- **"Client Replied" Iterative Merge (`POST /api/merge-reply`):** Paste follow-up client replies (`Reply #1`, `Reply #2`) to flip answered TBC fields to `Client Quoted`, cross off answered questions, and raise the Readiness Score live.
- **A/B/C Clarifying Questions & Multi-Channel Export:** Generates 3–6 prioritized multiple-choice questions formatted for WhatsApp/Slack, Formal Email, or Markdown Brief with an optional Scope Freeze Boundary footer.

---

## Local Setup (3 Commands)

> **Prerequisites:** Node.js `>= 20`, a Google `GEMINI_API_KEY`, and optionally a `MONGODB_URI`.

```bash
# 1. Install dependencies for both server and client
npm run install:all

# 2. Configure environment files (if port 5000 is busy on macOS, use PORT=5001 and VITE_API_URL=http://localhost:5001)
cp server/.env.example server/.env && cp client/.env.example client/.env

# 3. Start both servers (in separate terminals)
npm run dev:server   # Express API on http://localhost:5000
npm run dev:client   # Vite React app on http://localhost:5173
```

### Run Unit Tests & Production Build

```bash
cd client && npm test
cd client && npm run build
```

> **Stateless & Offline Demo Support:** `MONGODB_URI` is strictly optional—without it, `/api/health` reports `dbConnected: false`, `/api/analyze` works normally, and `/api/drafts` returns `503`. You can also explore the full engine and multi-turn workflow directly in the browser via **Try Offline Demo**.

---

## Deployment

- **Backend (`server/`):** Configured via [`render.yaml`](render.yaml) (`rootDir: server`, `npm start`, health check `/api/health`, `PORT`, `GEMINI_API_KEY`, `CLIENT_URL`, optional `MONGODB_URI`).
- **Frontend (`client/`):** Configured via [`client/vercel.json`](client/vercel.json) with Vite build settings and SPA fallback rewrites (`/(.*) -> /index.html`).
