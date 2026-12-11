{
  "projectTitle": "BriefReady",
  "confirmed": [
    {
      "id": "c1",
      "category": "Deliverable | Feature | Constraint | Timeline | Responsibility",
      "statement": "Explicit fact stated by client",
      "quote": "Exact verbatim substring from rawText"
    }
  ],
  "unclear": [
    {
      "id": "u1",
      "term": "Vague word or phrase (e.g., 'modern', 'ASAP')",
      "quote": "Exact verbatim substring from rawText",
      "whyUnclear": "Why this creates scope ambiguity",
      "assumptionTrap": "What goes wrong if the builder guesses"
    }
  ],
  "missing": [
    {
      "id": "m1",
      "field": "Budget | Deadline | Content Ownership | Hosting | Definition of Done | Page Count",
      "importance": "High | Medium",
      "reason": "Why this decision blocks kickoff"
    }
  ],
  "briefFields": [
    {
      "id": "bf1",
      "label": "Project Scope | Target Audience | Design Style | Deadline | Budget | Hosting & Domain",
      "value": "Confirmed detail OR exact string 'To be confirmed'",
      "quote": "Exact verbatim substring if confirmed, else null",
      "provenance": "Client Quoted | TBC"
    }
  ],
  "deliverables": [
    {
      "id": "d1",
      "title": "Confirmed deliverable name",
      "quote": "Exact verbatim substring from rawText",
      "definitionOfDone": "Concrete acceptance check + any TBC completion criteria",
      "completed": false
    }
  ],
  "responsibilities": [
    {
      "id": "r1",
      "item": "Code & Layout | Copy & Photos | Domain & Hosting | Final Sign-off",
      "owner": "Client | Builder | TBC",
      "quote": "Exact verbatim substring if stated, else null"
    }
  ],
  "clientQuestions": [
    {
      "id": "q1",
      "priority": "High | Medium | Low",
      "question": "Short direct clarifying question",
      "options": ["Option A", "Option B", "Option C"],
      "resolvesField": "e.g., Deadline or Contact Method"
    }
  ]
}