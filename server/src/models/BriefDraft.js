import mongoose from "mongoose";

/**
 * Mongoose schema for persisted BriefReady scope audits.
 * Stores the original client message, the AI-generated analysis payload,
 * and any client/builder edits in `updatedBrief`.
 */
const briefDraftSchema = new mongoose.Schema(
  {
    projectTitle: {
      type: String,
      required: true,
      trim: true,
      default: "Untitled Brief",
    },
    rawText: {
      type: String,
      required: [true, "rawText is required"],
    },
    replies: {
      type: [
        {
          replyNumber: { type: Number, required: true },
          label: { type: String, required: true },
          text: { type: String, required: true },
        },
      ],
      default: [],
    },
    analysis: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, "analysis is required"],
    },
    updatedBrief: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    // Automatically manages `createdAt` and `updatedAt` timestamps.
    timestamps: true,
  }
);

// Derive `projectTitle` from `updatedBrief` or `analysis` when not explicitly provided.
briefDraftSchema.pre("validate", function deriveProjectTitle(next) {
  if (!this.projectTitle || this.projectTitle === "Untitled Brief") {
    const derivedTitle =
      this.updatedBrief?.projectTitle || this.analysis?.projectTitle;
    if (typeof derivedTitle === "string" && derivedTitle.trim().length > 0) {
      this.projectTitle = derivedTitle.trim();
    }
  }
  next();
});

const BriefDraft = mongoose.model("BriefDraft", briefDraftSchema);

export default BriefDraft;
