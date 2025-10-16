import mongoose from "mongoose";

/**
 * API Key Schema
 * Defines the structure for API key records in MongoDB.
 * Each API key has:
 * - A unique key identifier
 * - An optional owner name
 * - Per-minute rate limit (defaults to 100)
 * - Per-day rate limit (defaults to 1000)
 * 
 * The schema ensures uniqueness of API keys and
 * provides default rate limits for new keys.
 */
const apiKeySchema = new mongoose.Schema({
  key: { type: String, unique: true, required: true },
  owner: String,
  perMinute: { type: Number, default: 100 },
  perDay: { type: Number, default: 1000 },
});

export default mongoose.model("ApiKey", apiKeySchema);
