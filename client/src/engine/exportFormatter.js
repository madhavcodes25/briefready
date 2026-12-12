/**
 * @fileoverview Formatters for exporting client-ready clarifying questions
 * and structured scope briefs from a BriefReady analysis object.
 */

const PRIORITY_ORDER = {
  High: 0,
  Medium: 1,
  Low: 2,
};

/**
 * Formats an array of option strings using `(A)`, `(B)`, `(C)` labels.
 *
 * @param {string[]} options
 * @returns {string}
 */
function formatOptions(options) {
  if (!Array.isArray(options) || options.length === 0) return "";
  return options
    .map((opt, idx) => `   (${String.fromCharCode(65 + idx)}) ${opt}`)
    .join("\n");
}

/**
 * Formats `analysis.clientQuestions` sorted High -> Medium -> Low for a target channel.
 *
 * @param {object} analysis - BriefReady analysis object.
 * @param {"whatsapp" | "email" | "plain"} [channel="whatsapp"] - Target communication channel.
 * @returns {string} Formatted message ready to copy and send to the client.
 */
export function formatClientQuestions(analysis, channel = "whatsapp") {
  const projectTitle = analysis?.projectTitle || "your project";
  const questions = Array.isArray(analysis?.clientQuestions)
    ? analysis.clientQuestions
        .filter((q) => q && typeof q === "object" && q.answered !== true)
        .sort(
          (a, b) =>
            (PRIORITY_ORDER[a?.priority] ?? 99) - (PRIORITY_ORDER[b?.priority] ?? 99)
        )
    : [];

  if (questions.length === 0) {
    return channel === "email"
      ? `Subject: ${projectTitle} — Scope Confirmed\n\nHi,\n\nEverything in your brief is clear and ready to go.\n\nBest regards`
      : "No open questions — all scope items are confirmed.";
  }

  const formattedList = questions
    .map((q, idx) => {
      const header = `${idx + 1}. [${q?.priority || "Medium"}] ${q?.question || "Clarification needed"}`;
      const opts = formatOptions(q?.options);
      return opts ? `${header}\n${opts}` : header;
    })
    .join("\n\n");

  if (channel === "email") {
    return [
      `Subject: Quick clarifications needed for ${projectTitle}`,
      "",
      "Hi,",
      "",
      `Thanks for sharing the details for ${projectTitle}. Before we lock in the scope and timeline, could you please confirm the following:`,
      "",
      formattedList,
      "",
      "Once you reply with your choices (e.g., 1A, 2B), we can finalize the brief and get started.",
      "",
      "Best regards,",
    ].join("\n");
  }

  if (channel === "plain") {
    return formattedList;
  }

  // Default: "whatsapp"
  return [
    `Hi! Quick questions to finalize *${projectTitle}* before we start:`,
    "",
    formattedList,
    "",
    "Just reply with the letters (e.g. 1A, 2B)!",
  ].join("\n");
}

/**
 * Formats a complete, sign-off-ready project brief in Markdown or plain text.
 *
 * @param {object} analysis - BriefReady analysis object.
 * @param {object} [options]
 * @param {boolean} [options.includeScopeBoundary=true] - Whether to append the Scope Boundary footer.
 * @param {"markdown" | "plain"} [options.format="markdown"] - Output format.
 * @returns {string}
 */
export function formatProjectBrief(
  analysis,
  { includeScopeBoundary = true, format = "markdown" } = {}
) {
  const isMd = format !== "plain";
  const projectTitle = analysis?.projectTitle || "Untitled Project";
  const briefFields = Array.isArray(analysis?.briefFields)
    ? analysis.briefFields.filter((f) => f && typeof f === "object")
    : [];
  const deliverables = Array.isArray(analysis?.deliverables)
    ? analysis.deliverables.filter((d) => d && typeof d === "object")
    : [];
  const responsibilities = Array.isArray(analysis?.responsibilities)
    ? analysis.responsibilities.filter((r) => r && typeof r === "object")
    : [];

  const lines = [];

  // Title
  lines.push(isMd ? `# ${projectTitle}` : projectTitle.toUpperCase());
  lines.push("");

  // Core Brief Fields
  lines.push(isMd ? "## Core Brief Fields" : "CORE BRIEF FIELDS");
  for (const field of briefFields) {
    const provenance = field?.provenance || "TBC";
    let displayValue = field?.value || "To be confirmed";

    if (provenance === "TBC") {
      displayValue = "To be confirmed";
    } else if (provenance === "Builder Proposed") {
      displayValue = isMd
        ? `${displayValue} *(Pending client confirmation)*`
        : `${displayValue} (Pending client confirmation)`;
    }

    const label = field?.label || "Field";
    lines.push(
      isMd
        ? `- **${label}:** ${displayValue} \`[${provenance}]\``
        : `- ${label}: ${displayValue} [${provenance}]`
    );
  }
  lines.push("");

  // Deliverables Checklist
  lines.push(isMd ? "## Deliverables Checklist" : "DELIVERABLES CHECKLIST");
  for (const deliv of deliverables) {
    const check = deliv?.completed ? "[x]" : "[ ]";
    const title = deliv?.title || "Untitled Deliverable";
    const quotePart = deliv?.quote ? `Quote: "${deliv.quote}"` : "Quote: None";
    const dodPart = deliv?.definitionOfDone
      ? `Definition of Done: ${deliv.definitionOfDone}`
      : "";
    lines.push(`- ${check} ${isMd ? `**${title}**` : title}`);
    lines.push(`  - ${quotePart}`);
    if (dodPart) {
      lines.push(`  - ${dodPart}`);
    }
  }
  lines.push("");

  // Responsibility Ownership Table
  lines.push(isMd ? "## Responsibility Ownership" : "RESPONSIBILITY OWNERSHIP");
  if (isMd) {
    lines.push("| Asset / Task | Owner | Source |");
    lines.push("| --- | --- | --- |");
    for (const resp of responsibilities) {
      const source = resp?.quote ? `"${resp.quote}"` : "To be confirmed";
      lines.push(`| ${resp?.item || "Item"} | ${resp?.owner || "TBC"} | ${source} |`);
    }
  } else {
    lines.push("Asset/Task | Owner | Source");
    for (const resp of responsibilities) {
      const source = resp?.quote ? `"${resp.quote}"` : "To be confirmed";
      lines.push(`${resp?.item || "Item"} | ${resp?.owner || "TBC"} | ${source}`);
    }
  }

  // Optional Scope Boundary Footer
  if (includeScopeBoundary) {
    lines.push("");
    lines.push(isMd ? "---" : "----------------------------------------");
    lines.push(isMd ? "## Scope Boundary" : "SCOPE BOUNDARY");
    lines.push(
      "Only Confirmed items listed above are included in the current scope. Any items marked To be confirmed must be finalized before development starts, and any post-sign-off additions or changes require a separate estimate."
    );
  }

  return lines.join("\n");
}
