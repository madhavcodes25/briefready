import "dotenv/config";
import cors from "cors";
import express from "express";
import { connectDB } from "./config/db.js";
import briefRoutes from "./routes/briefRoutes.js";

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Allow configured frontend origin(s) via CLIENT_URL or CLIENT_ORIGIN (comma-separated),
// stripping trailing slashes so Vercel/Render URLs match browser Origin headers cleanly.
const rawCorsOrigin =
  process.env.CLIENT_URL?.trim() || process.env.CLIENT_ORIGIN?.trim();
const corsOrigin = !rawCorsOrigin
  ? "*"
  : rawCorsOrigin
      .split(",")
      .map((o) => o.trim().replace(/\/+$/, ""))
      .filter(Boolean);
app.use(
  cors({
    origin: corsOrigin.length === 1 ? corsOrigin[0] : corsOrigin,
  })
);

// Parse JSON payloads with an explicit body size limit above the 6,000-char text cap
// to accommodate saved draft payloads cleanly.
app.use(express.json({ limit: "1mb" }));

// Mount all BriefReady API routes under /api.
app.use("/api", briefRoutes);

// 404 fallback for unknown routes.
app.use((req, res) => {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global error-handling middleware (handles malformed JSON bodies, ServiceErrors, and unexpected faults).
app.use((err, req, res, _next) => {
  // Handle invalid JSON syntax from express.json() cleanly.
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      error: "Invalid JSON payload in request body.",
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const message =
    statusCode >= 500 && !err.statusCode
      ? "Internal server error."
      : err.message || "Unexpected error.";

  if (statusCode >= 500) {
    console.error("[Server Error]", err);
  }

  return res.status(statusCode).json({ error: message });
});

/**
 * Boots the Express server after attempting optional MongoDB connection.
 * Missing or unreachable MongoDB never prevents the server from listening.
 */
async function startServer() {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`[Server] BriefReady API listening on http://localhost:${PORT}`);
  });
}

// Only bind the HTTP port when executed directly (allows importing `app` in tests).
const isDirectExecution =
  process.argv[1] && import.meta.url === `file://${process.argv[1]}`;

if (isDirectExecution) {
  startServer();
}

export { app, startServer };
