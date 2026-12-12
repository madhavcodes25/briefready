/**
 * @fileoverview Pure immutable state helpers for managing field provenance,
 * responsibility ownership, and deliverable completion in BriefReady.
 */

const VALID_OWNERS = ["TBC", "Client", "Builder"];

/**
 * Immutably updates a brief field's value while enforcing BriefReady provenance rules:
 * - Empty/whitespace or "to be confirmed" (case-insensitive) -> TBC
 * - Restoring the original client-quoted value -> Client Quoted
 * - Any other custom edit -> Builder Proposed (pendingConfirmation: true)
 *
 * @param {object} analysis - Current analysis object.
 * @param {string} fieldId - ID of the `briefFields` entry to update.
 * @param {string|null|undefined} newValue - New value entered by the user.
 * @returns {object} New analysis object with updated `briefFields`.
 */
export function updateBriefField(analysis, fieldId, newValue) {
  if (!analysis || !Array.isArray(analysis.briefFields)) {
    return analysis;
  }

  const trimmed = typeof newValue === "string" ? newValue.trim() : "";
  const isTbc = trimmed === "" || trimmed.toLowerCase() === "to be confirmed";

  return {
    ...analysis,
    briefFields: analysis.briefFields.map((field) => {
      if (!field || field.id !== fieldId) return field;

      const originalValue =
        field.originalValue !== undefined ? field.originalValue : field.value;
      const originalProvenance =
        field.originalProvenance !== undefined
          ? field.originalProvenance
          : field.provenance;

      if (isTbc) {
        return {
          ...field,
          originalValue,
          originalProvenance,
          value: "To be confirmed",
          provenance: "TBC",
          pendingConfirmation: false,
        };
      }

      if (originalProvenance === "Client Quoted" && trimmed === originalValue) {
        return {
          ...field,
          originalValue,
          originalProvenance,
          value: originalValue,
          provenance: "Client Quoted",
          pendingConfirmation: false,
        };
      }

      return {
        ...field,
        originalValue,
        originalProvenance,
        value: trimmed,
        provenance: "Builder Proposed",
        pendingConfirmation: true,
      };
    }),
  };
}

/**
 * Immutably updates or cycles a responsibility item's owner.
 * When `nextOwner` is omitted, cycles `TBC -> Client -> Builder -> TBC`.
 *
 * @param {object} analysis - Current analysis object.
 * @param {string} respId - ID of the `responsibilities` entry to update.
 * @param {"Client" | "Builder" | "TBC"} [nextOwner] - Optional explicit owner.
 * @returns {object} New analysis object with updated `responsibilities`.
 */
export function cycleResponsibilityOwner(analysis, respId, nextOwner) {
  if (!analysis || !Array.isArray(analysis.responsibilities)) {
    return analysis;
  }

  return {
    ...analysis,
    responsibilities: analysis.responsibilities.map((resp) => {
      if (!resp || resp.id !== respId) return resp;

      let resolvedOwner;
      if (nextOwner !== undefined && VALID_OWNERS.includes(nextOwner)) {
        resolvedOwner = nextOwner;
      } else {
        const currentIndex = VALID_OWNERS.indexOf(resp.owner);
        const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % VALID_OWNERS.length;
        resolvedOwner = VALID_OWNERS[nextIndex];
      }

      return {
        ...resp,
        owner: resolvedOwner,
      };
    }),
  };
}

/**
 * Immutably toggles the `completed` flag on a deliverable item.
 *
 * @param {object} analysis - Current analysis object.
 * @param {string} deliverableId - ID of the `deliverables` entry to toggle.
 * @returns {object} New analysis object with updated `deliverables`.
 */
export function toggleDeliverable(analysis, deliverableId) {
  if (!analysis || !Array.isArray(analysis.deliverables)) {
    return analysis;
  }

  return {
    ...analysis,
    deliverables: analysis.deliverables.map((deliverable) =>
      deliverable && deliverable.id === deliverableId
        ? { ...deliverable, completed: !deliverable.completed }
        : deliverable
    ),
  };
}
