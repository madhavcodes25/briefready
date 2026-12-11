import mongoose from "mongoose";

// Disable command buffering so DB queries fail immediately when disconnected
// instead of hanging until Mongoose's buffer timeout expires.
mongoose.set("bufferCommands", false);

/**
 * Checks whether Mongoose currently has an active, ready MongoDB connection.
 * readyState === 1 corresponds to "connected".
 *
 * @returns {boolean}
 */
export function isDBConnected() {
  return mongoose.connection.readyState === 1;
}

/**
 * Attempts to connect to MongoDB if MONGODB_URI is configured.
 * Persistence is strictly optional: missing URIs or unreachable databases
 * log a warning and allow the server to boot and serve /api/analyze normally.
 *
 * @returns {Promise<boolean>} True if connected, false otherwise.
 */
export async function connectDB() {
  const mongoUri = process.env.MONGODB_URI?.trim();

  if (!mongoUri) {
    console.warn(
      "[DB] MONGODB_URI is not set. Running in stateless mode (draft endpoints will return 503)."
    );
    return false;
  }

  try {
    await mongoose.connect(mongoUri, {
      // Fail fast on unreachable clusters so server startup is not delayed.
      serverSelectionTimeoutMS: 5000,
    });
    console.log("[DB] Connected to MongoDB.");
    return true;
  } catch (error) {
    console.warn(
      `[DB] Failed to connect to MongoDB (${error.message}). Running in stateless mode (draft endpoints will return 503).`
    );
    return false;
  }
}
