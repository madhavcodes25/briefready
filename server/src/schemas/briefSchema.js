import { Type } from "@google/genai";

/**
 * Strict Gemini OpenAPI-subset responseSchema matching docs/CONTRACT.md.
 * Enforces every top-level key, item shape, enum value, and nullable quote field
 * when used with `responseMimeType: "application/json"`.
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
      items: {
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
            description: "Exact verbatim substring copied from rawText.",
          },
        },
      },
    },
    unclear: {
      type: Type.ARRAY,
      description:
        "Subjective, vague, or unmeasurable terms found in rawText (e.g., 'modern', 'ASAP').",
      items: {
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
            description: "Exact verbatim substring from rawText.",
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
        },
      },
    },
    missing: {
      type: Type.ARRAY,
      description:
        "Critical project pillars omitted or unquantified in rawText.",
      items: {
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
      },
    },
    briefFields: {
      type: Type.ARRAY,
      description:
        "Core brief summary fields. Unresolved fields MUST have value 'To be confirmed', provenance 'TBC', and quote null.",
      items: {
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
            description:
              "Confirmed detail OR the exact string 'To be confirmed'.",
          },
          quote: {
            type: Type.STRING,
            nullable: true,
            description:
              "Exact verbatim substring if confirmed, else null.",
          },
          provenance: {
            type: Type.STRING,
            format: "enum",
            enum: ["Client Quoted", "TBC"],
          },
        },
      },
    },
    deliverables: {
      type: Type.ARRAY,
      description:
        "Explicitly confirmed deliverables with Definition of Done notes.",
      items: {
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
            description: "Exact verbatim substring from rawText.",
          },
          definitionOfDone: {
            type: Type.STRING,
            description:
              "Concrete acceptance check plus any completion criteria that remain 'To be confirmed'.",
          },
          completed: {
            type: Type.BOOLEAN,
            description: "Must always be false.",
          },
        },
      },
    },
    responsibilities: {
      type: Type.ARRAY,
      description:
        "Ownership matrix for project responsibilities (Client, Builder, or TBC).",
      items: {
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
        },
      },
    },
    clientQuestions: {
      type: Type.ARRAY,
      minItems: "3",
      maxItems: "6",
      description:
        "3 to 6 prioritized multiple-choice questions for the client.",
      items: {
        type: Type.OBJECT,
        required: ["id", "priority", "question", "options", "resolvesField"],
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
        },
      },
    },
  },
};
