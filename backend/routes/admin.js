import express from "express";
import UsageLog from "../models/UsageLog.js";
import ApiKey from "../models/ApiKey.js";
import { redis } from "../config/redis.js";

const router = express.Router();

/**
 * Get aggregated usage statistics for all API keys.
 * Performs MongoDB aggregation to calculate total, allowed, and blocked
 * request counts for each API key. Used by the dashboard for analytics.
 * 
 * @route GET /admin/usage
 * @returns {Array<Object>} Array of API key usage statistics
 */
router.get("/usage", async (req, res) => {
  const stats = await UsageLog.aggregate([
    {
      $group: {
        _id: "$apiKey",
        totalRequests: { $sum: 1 },
        allowed: { $sum: { $cond: [{ $eq: ["$status", "allowed"] }, 1, 0] } },
        blocked: { $sum: { $cond: [{ $eq: ["$status", "blocked"] }, 1, 0] } },
      },
    },
  ]);

  res.json(stats);
});

/**
 * Get recent request logs for a specific API key.
 * Returns the 100 most recent request logs sorted by timestamp,
 * including request details and rate limit decisions.
 * 
 * @route GET /admin/logs/:apiKey
 * @param {string} apiKey - The API key to fetch logs for
 * @returns {Array<Object>} Array of request log entries
 */
router.get("/logs/:apiKey", async (req, res) => {
  const { apiKey } = req.params;
  const logs = await UsageLog.find({ apiKey })
    .sort({ timestamp: -1 })
    .limit(100); // Get last 100 logs
  res.json(logs);
});

/**
 * Get all registered API keys and their configurations.
 * Returns basic information about each API key including
 * rate limits and owner details. Used for admin dashboard.
 * 
 * @route GET /admin/keys
 * @returns {Array<Object>} Array of API key configurations
 */
router.get("/keys", async (req, res) => {
  try {
    const keys = await ApiKey.find({}, { key: 1, owner: 1, perMinute: 1, perDay: 1 });
    res.json(keys);
  } catch (error) {
    console.error('Error fetching API keys:', error);
    res.status(500).json({ error: "Failed to fetch API keys" });
  }
});

/**
 * Reset rate limits and logs for a specific API key.
 * This endpoint:
 * 1. Clears Redis rate limit data
 * 2. Removes all usage logs for the API key
 * Used for troubleshooting and manual intervention.
 * 
 * @route POST /admin/reset/:apiKey
 * @param {string} apiKey - The API key to reset limits for
 * @returns {Object} Success or failure message
 */
router.post("/reset/:apiKey", async (req, res) => {
  const { apiKey } = req.params;
  
  try {
    // Clear Redis rate limit data
    const minuteKey = `ratelimit:${apiKey}:minute`;
    const dailyKey = `ratelimit:${apiKey}:daily`;
    await redis.del(minuteKey);
    await redis.del(dailyKey);

    // Clear usage logs for this key
    await UsageLog.deleteMany({ apiKey });

    res.json({ success: true, message: `Rate limits reset for ${apiKey}` });
  } catch (error) {
    console.error('Reset error:', error);
    res.status(500).json({ success: false, error: "Failed to reset limits" });
  }
});

export default router;