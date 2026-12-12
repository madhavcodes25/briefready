import { Type } from "@google/genai";

/**
 * Shared sub-schemas for BriefReady structured outputs.
 * Kept modular so both initial analysis and iterative reply-merge schemas
 * remain 100% aligned with docs/CONTRACT.md and the frontend verification engine.
 */
const confirmedItemSchema = {
  type: Type.OBJECT,
  required: ["id", "category", "statement", "quote"],
  properties: {
    id: { type: Type.STRING, description: "Sequential ID like c1, c2." },
    category: {
      type: Type.STRING,
      format: "enum",
      enum: [
        "Deliverable",
        "Feature",
        "Constraint",
        "Timeline",
        "Responsibility",
      ],
    },
    statement: {
      type: Type.STRING,
      description: "Explicit fact stated by client.",
    },
    quote: {
      type: Type.STRING,
      description:
        "Exact verbatim substring copied from the client text where this was stated.",
    },
    sourceLabel: {
      type: Type.STRING,
      nullable: true,
      description:
        "Optional provenance turn label such as 'Original Request' or 'Reply #1'.",
    },
  },
};

const unclearItemSchema = {
  type: Type.OBJECT,
  required: ["id", "term", "quote", "whyUnclear", "assumptionTrap"],
  properties: {
    id: { type: Type.STRING, description: "Sequential ID like u1, u2." },
    term: {
      type: Type.STRING,
      description: "The vague word or short phrase.",
    },
    quote: {
      type: Type.STRING,
      description: "Exact verbatim substring from client text.",
    },
    whyUnclear: {
      type: Type.STRING,
      description: "Why this term creates scope ambiguity.",
    },
    assumptionTrap: {
      type: Type.STRING,
      description:
        "Exactly 1 sentence explaining what goes wrong if the builder guesses.",
    },
    sourceLabel: {
      type: Type.STRING,
      nullable: true,
      description: "Optional turn label such as 'Original Request' or 'Reply #1'.",
    },
  },
};

const missingItemSchema = {
  type: Type.OBJECT,
  required: ["id", "field", "importance", "reason"],
  properties: {
    id: { type: Type.STRING, description: "Sequential ID like m1, m2." },
    field: {
      type: Type.STRING,
      description:
        "Omitted pillar (e.g., Budget, Deadline, Content Ownership, Hosting & Domain, Page/Feature Scope, Definition of Done).",
    },
    importance: {
      type: Type.STRING,
      format: "enum",
      enum: ["High", "Medium"],
    },
    reason: {
      type: Type.STRING,
      description: "Why this missing decision blocks kickoff.",
    },
  },
};

const briefFieldItemSchema = {
  type: Type.OBJECT,
  required: ["id", "label", "value", "quote", "provenance"],
  properties: {
    id: { type: Type.STRING, description: "Sequential ID like bf1, bf2." },
    label: {
      type: Type.STRING,
      description:
        "Field label such as Project Scope, Target Audience, Design Style, Deadline, Budget, Hosting & Domain.",
    },
    value: {
      type: Type.STRING,
      description: "Confirmed detail OR the exact string 'To be confirmed'.",
    },
    quote: {
      type: Type.STRING,
      nullable: true,
      description: "Exact verbatim substring if confirmed, else null.",
    },
    provenance: {
      type: Type.STRING,
      format: "enum",
      enum: ["Client Quoted", "TBC"],
    },
    sourceLabel: {
      type: Type.STRING,
      nullable: true,
      description:
        "Turn label where the confirmed quote originated (e.g., 'Original Request' or 'Reply #1'), or null if TBC.",
    },
  },
};

const deliverableItemSchema = {
  type: Type.OBJECT,
  required: ["id", "title", "quote", "definitionOfDone", "completed"],
  properties: {
    id: { type: Type.STRING, description: "Sequential ID like d1, d2." },
    title: {
      type: Type.STRING,
      description: "Confirmed deliverable name.",
    },
    quote: {
      type: Type.STRING,
      description: "Exact verbatim substring from client text.",
    },
    definitionOfDone: {
      type: Type.STRING,
      description:
        "Concrete acceptance check plus any completion criteria that remain 'To be confirmed'.",
    },
    completed: {
      type: Type.BOOLEAN,
      description: "Must always be false unless previously checked.",
    },
    sourceLabel: {
      type: Type.STRING,
      nullable: true,
      description: "Optional turn label such as 'Original Request' or 'Reply #1'.",
    },
  },
};

const responsibilityItemSchema = {
  type: Type.OBJECT,
  required: ["id", "item", "owner", "quote"],
  properties: {
    id: { type: Type.STRING, description: "Sequential ID like r1, r2." },
    item: {
      type: Type.STRING,
      description:
        "Responsibility area (e.g., Code & Layout, Copy & Photos, Domain & Hosting, Final Sign-off).",
    },
    owner: {
      type: Type.STRING,
      format: "enum",
      enum: ["Client", "Builder", "TBC"],
    },
    quote: {
      type: Type.STRING,
      nullable: true,
      description: "Exact verbatim substring if stated, else null.",
    },
    sourceLabel: {
      type: Type.STRING,
      nullable: true,
      description: "Optional turn label such as 'Original Request' or 'Reply #1'.",
    },
  },
};

const contradictionItemSchema = {
  type: Type.OBJECT,
  required: ["id", "title", "quoteA", "quoteB", "explanation"],
  properties: {
    id: { type: Type.STRING, description: "Sequential ID like x1, x2." },
    title: {
      type: Type.STRING,
      description: "Short name of the scope, timeline, or budget clash.",
    },
    quoteA: {
      type: Type.STRING,
      description: "First conflicting verbatim substring from client text.",
    },
    quoteB: {
      type: Type.STRING,
      description: "Second conflicting verbatim substring from client text.",
    },
    explanation: {
      type: Type.STRING,
      description:
        "Concise explanation of why quoteA and quoteB conflict in scope, cost, or timeline.",
    },
    sourceLabel: {
      type: Type.STRING,
      nullable: true,
      description: "Optional turn label where the conflict appeared.",
    },
  },
};

const hiddenDependencyItemSchema = {
  type: Type.OBJECT,
  required: ["id", "triggerFeature", "quote", "unsettledDecisions"],
  properties: {
    id: { type: Type.STRING, description: "Sequential ID like hd1, hd2." },
    triggerFeature: {
      type: Type.STRING,
      description: "Feature stated by client that implies hidden technical decisions.",
    },
    quote: {
      type: Type.STRING,
      description: "Exact verbatim substring triggering this iceberg dependency.",
    },
    unsettledDecisions: {
      type: Type.ARRAY,
      minItems: "1",
      maxItems: "5",
      description:
        "Implied decisions NOT yet committed to scope (e.g., 'Email/password vs. Google OAuth', 'Password reset flow').",
      items: { type: Type.STRING },
    },
    sourceLabel: {
      type: Type.STRING,
      nullable: true,
      description: "Optional turn label where triggerFeature was mentioned.",
    },
  },
};

function buildClientQuestionSchema(requireAnswerFields = false) {
  return {
    type: Type.OBJECT,
    required: requireAnswerFields
      ? ["id", "priority", "question", "options", "resolvesField", "answered", "answerQuote"]
      : ["id", "priority", "question", "options", "resolvesField"],
    properties: {
      id: { type: Type.STRING, description: "Sequential ID like q1, q2." },
      priority: {
        type: Type.STRING,
        format: "enum",
        enum: ["High", "Medium", "Low"],
      },
      question: {
        type: Type.STRING,
        description: "Short direct clarifying question.",
      },
      options: {
        type: Type.ARRAY,
        minItems: "2",
        maxItems: "4",
        description: "2 to 4 concise multiple-choice answers.",
        items: { type: Type.STRING },
      },
      resolvesField: {
        type: Type.STRING,
        description: "The missing pillar or unclear term this resolves.",
      },
      answered: {
        type: Type.BOOLEAN,
        description: "True if answered by a client reply, else false.",
      },
      answerQuote: {
        type: Type.STRING,
        nullable: true,
        description:
          "Exact verbatim substring from the client reply answering this question, or null.",
      },
      sourceLabel: {
        type: Type.STRING,
        nullable: true,
        description:
          "Turn label where the answer originated (e.g., 'Reply #1'), or null.",
      },
    },
  };
}

/**
 * Strict Gemini OpenAPI-subset responseSchema matching docs/CONTRACT.md
 * plus Phase 2 optional contradictions and hiddenDependencies arrays.
 */
export const briefResponseSchema = {
  type: Type.OBJECT,
  description:
    "Zero-hallucination BriefReady scope audit and structured project brief.",
  required: [
    "projectTitle",
    "confirmed",
    "unclear",
    "missing",
    "briefFields",
    "deliverables",
    "responsibilities",
    "clientQuestions",
  ],
  propertyOrdering: [
    "projectTitle",
    "confirmed",
    "unclear",
    "missing",
    "briefFields",
    "deliverables",
    "responsibilities",
    "clientQuestions",
    "contradictions",
    "hiddenDependencies",
  ],
  properties: {
    projectTitle: {
      type: Type.STRING,
      description:
        "Concise factual project title derived strictly from rawText without inventing brand names.",
    },
    confirmed: {
      type: Type.ARRAY,
      description: "Explicit facts directly stated by the client in rawText.",
      items: confirmedItemSchema,
    },
    unclear: {
      type: Type.ARRAY,
      description:
        "Subjective, vague, or unmeasurable terms found in rawText (e.g., 'modern', 'ASAP').",
      items: unclearItemSchema,
    },
    missing: {
      type: Type.ARRAY,
      description: "Critical project pillars omitted or unquantified in rawText.",
      items: missingItemSchema,
    },
    briefFields: {
      type: Type.ARRAY,
      description:
        "Core brief summary fields. Unresolved fields MUST have value 'To be confirmed', provenance 'TBC', and quote null.",
      items: briefFieldItemSchema,
    },
    deliverables: {
      type: Type.ARRAY,
      description:
        "Explicitly confirmed deliverables with Definition of Done notes.",
      items: deliverableItemSchema,
    },
    responsibilities: {
      type: Type.ARRAY,
      description:
        "Ownership matrix for project responsibilities (Client, Builder, or TBC).",
      items: responsibilityItemSchema,
    },
    clientQuestions: {
      type: Type.ARRAY,
      minItems: "3",
      maxItems: "6",
      description: "3 to 6 prioritized multiple-choice questions for the client.",
      items: buildClientQuestionSchema(false),
    },
    contradictions: {
      type: Type.ARRAY,
      description:
        "Direct contradictions or clashing expectations in rawText (empty array if none).",
      items: contradictionItemSchema,
    },
    hiddenDependencies: {
      type: Type.ARRAY,
      description:
        "Features mentioned by client that carry unsettled iceberg sub-decisions (empty array if none).",
      items: hiddenDependencyItemSchema,
    },
  },
};

/**
 * Strict Gemini responseSchema for POST /api/merge-reply.
 * Allows any remaining number of open/answered questions (0..8) and enforces
 * `answered` / `answerQuote` tracking on every question.
 */
export const mergeReplyResponseSchema = {
  ...briefResponseSchema,
  description:
    "Updated BriefReady scope audit after merging a follow-up client reply.",
  properties: {
    ...briefResponseSchema.properties,
    clientQuestions: {
      type: Type.ARRAY,
      minItems: "0",
      maxItems: "8",
      description:
        "Existing and updated questions with answered=true and answerQuote populated for resolved items.",
      items: buildClientQuestionSchema(true),
    },
  },
};
