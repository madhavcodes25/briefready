const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

/**
 * Performs a JSON fetch against the BriefReady backend API.
 * Throws an Error with a clean user-facing message on HTTP or network failure.
 */
async function requestJson(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs ?? 20000);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : null;

    if (!response.ok) {
      const message =
        data?.error || data?.message || `Request failed with status ${response.status}`;
      const error = new Error(message);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("Request timed out. Please check if the server is running.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Checks backend liveness and optional MongoDB connectivity.
 * @returns {Promise<{ status: string, dbConnected: boolean }>}
 */
export function checkHealth() {
  return requestJson("/api/health", { method: "GET", timeoutMs: 5000 });
}

/**
 * Submits raw client text to `/api/analyze` for structured scope auditing.
 * @param {string} rawText
 * @returns {Promise<{ rawText: string, analysis: object, generatedAt: string }>}
 */
export function analyzeRequest(rawText) {
  return requestJson("/api/analyze", {
    method: "POST",
    body: JSON.stringify({ rawText }),
    // Slightly above server's 45s GEMINI_TIMEOUT_MS so clean 504 errors propagate.
    timeoutMs: 50000,
  });
}

/**
 * Merges a follow-up client reply into the current analysis via `/api/merge-reply`.
 * @param {{ originalRawText: string, currentAnalysis: object, clientReplyText: string, replyNumber: number }} payload
 * @returns {Promise<{ analysis: object, replyNumber: number, sourceLabel: string, clientReplyText: string, mergedAt: string }>}
 */
export function mergeReply(payload) {
  return requestJson("/api/merge-reply", {
    method: "POST",
    body: JSON.stringify(payload),
    timeoutMs: 50000,
  });
}

/**
 * Saves a brief draft to MongoDB via `/api/drafts`.
 * @param {{ rawText: string, analysis: object, updatedBrief?: object | null }} payload
 * @returns {Promise<{ _id: string, projectTitle: string, createdAt: string }>}
 */
export function saveDraft(payload) {
  return requestJson("/api/drafts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Lists recent saved drafts from `/api/drafts`.
 * @returns {Promise<{ drafts: Array<{ _id: string, projectTitle: string, createdAt: string }> }>}
 */
export function listDrafts() {
  return requestJson("/api/drafts", { method: "GET" });
}

/**
 * Fetches a single saved draft by ID.
 * @param {string} id
 * @returns {Promise<object>}
 */
export function getDraft(id) {
  return requestJson(`/api/drafts/${encodeURIComponent(id)}`, { method: "GET" });
}

/**
 * Deletes a single saved draft by ID.
 * @param {string} id
 * @returns {Promise<{ message: string, _id: string }>}
 */
export function deleteDraft(id) {
  return requestJson(`/api/drafts/${encodeURIComponent(id)}`, { method: "DELETE" });
}
