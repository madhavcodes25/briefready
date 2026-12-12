# BriefReady Backend API (`server/`)

Express.js (ES Modules) backend for **BriefReady**, converting raw client messages into zero-hallucination structured project briefs via Google Gemini (`gemini-3.5-flash-lite`) with strict JSON schema enforcement and optional MongoDB draft persistence.

---

## Folder Structure

```text
server/
├── src/
│   ├── config/
│   │   └── db.js               # Optional MongoDB connection & readiness check
│   ├── models/
│   │   └── BriefDraft.js       # Mongoose model for saved scope audits
│   ├── prompts/
│   │   └── briefPrompt.js      # Zero-hallucination system instruction & user prompt
│   ├── schemas/
│   │   └── briefSchema.js      # Strict @google/genai responseSchema
│   ├── services/
│   │   └── geminiService.js    # Gemini 2.5 Flash integration & contract guards
│   ├── routes/
│   │   └── briefRoutes.js      # /api/health, /api/analyze, /api/drafts routes
│   └── index.js                # Express app, CORS, error middleware, server boot
├── .env.example
├── README_BACKEND.md
└── package.json
```

---

## Setup & Running Locally

```bash
cd server
npm install
cp .env.example .env
# Edit .env and set GEMINI_API_KEY (MONGODB_URI is optional)
npm run dev
```

Or for production:

```bash
npm start
```

> **Stateless Mode:** If `MONGODB_URI` is omitted or unreachable, the server still boots cleanly, `GET /api/health` returns `{"status":"ok","dbConnected":false}`, `POST /api/analyze` works normally, and `/api/drafts` endpoints return HTTP `503`.

---

## `curl` Test Commands

### 1. Health Check (`GET /api/health`)

```bash
curl -i http://localhost:5000/api/health
```

### 2. Analyze Client Request (`POST /api/analyze`)

Valid request:

```bash
curl -s -X POST http://localhost:5000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "rawText": "Hey, need a modern clean website for my bakery ASAP. Just 4 pages with a contact form and Instagram link. Let me know cost."
  }' | jq .
```

Validation check (too short -> `400`):

```bash
curl -i -X POST http://localhost:5000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"rawText": "too short"}'
```

### 3. Save a Draft (`POST /api/drafts`)

```bash
curl -i -X POST http://localhost:5000/api/drafts \
  -H "Content-Type: application/json" \
  -d '{
    "rawText": "Hey, need a modern clean website for my bakery ASAP.",
    "analysis": {
      "projectTitle": "Bakery Website",
      "confirmed": [],
      "unclear": [],
      "missing": [],
      "briefFields": [],
      "deliverables": [],
      "responsibilities": [],
      "clientQuestions": []
    },
    "updatedBrief": null
  }'
```

### 4. List Last 15 Drafts (`GET /api/drafts`)

```bash
curl -s http://localhost:5000/api/drafts | jq .
```

### 5. Fetch One Draft (`GET /api/drafts/:id`)

```bash
curl -s http://localhost:5000/api/drafts/<DRAFT_ID> | jq .
```

### 6. Delete One Draft (`DELETE /api/drafts/:id`)

```bash
curl -i -X DELETE http://localhost:5000/api/drafts/<DRAFT_ID>
```
