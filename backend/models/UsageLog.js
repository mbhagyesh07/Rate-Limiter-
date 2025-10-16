import mongoose from "mongoose";

/**
 * Usage Log Schema
 * Defines the structure for request log entries in MongoDB.
 * Each log entry captures:
 * - API key used for the request
 * - Timestamp of the request
 * - Requested route/endpoint
 * - Request status (allowed/blocked)
 * - Response time in milliseconds
 * - HTTP method used
 * - Client IP address
 * - User agent string
 * 
 * Used for analytics, monitoring, and debugging rate limiting behavior.
 * Automatically sets timestamp on creation of new log entries.
 */
const usageLogSchema = new mongoose.Schema({
  apiKey: String,
  timestamp: { type: Date, default: Date.now },
  route: String,
  status: { type: String, enum: ["allowed", "blocked"], default: "allowed" },
  responseTime: { type: Number, default: 0 },
  method: { type: String, default: 'GET' },
  ip: String,
  userAgent: String,
});

export default mongoose.model("UsageLog", usageLogSchema);
