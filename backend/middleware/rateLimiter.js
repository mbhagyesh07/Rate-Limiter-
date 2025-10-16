import { redis } from "../config/redis.js";
import ApiKey from "../models/ApiKey.js";
import UsageLog from "../models/UsageLog.js";
import { checkRateLimit } from "../utils/rateLimitHelper.js";

/**
 * Rate limiting middleware that enforces request limits based on API keys.
 * This middleware performs several important functions:
 * 1. Validates the API key from request headers
 * 2. Checks per-minute and per-day rate limits using Redis
 * 3. Handles daily window transitions automatically
 * 4. Logs request details to MongoDB for analytics
 * 5. Returns appropriate rate limit responses
 * 
 * @param {Object} req - Express request object containing x-api-key header
 * @param {Object} res - Express response object for sending rate limit status
 * @param {Function} next - Express next middleware function
 * @returns {Promise<void>} Calls next() if allowed, returns error response if limited
 */
export const rateLimiter = async (req, res, next) => {
  try {
    const apiKeyHeader = req.headers["x-api-key"];
    if (!apiKeyHeader) {
      return res.status(401).json({ error: "Missing API key" });
    }

    const keyDoc = await ApiKey.findOne({ key: apiKeyHeader });
    if (!keyDoc) {
      return res.status(403).json({ error: "Invalid API key" });
    }

    console.log('Rate Limit Config:', {
      key: apiKeyHeader,
      perMinute: keyDoc.perMinute,
      perDay: keyDoc.perDay
    });

    const minuteKey = `ratelimit:${apiKeyHeader}:minute`; 
    const dailyKey = `ratelimit:${apiKeyHeader}:daily`;
    const now = Date.now();
    const minuteWindow = 60_000; // 1 minute in ms
    const dayWindow = 86_400_000; // 24 hours in ms
    const minuteTTL = 120; // 2 minutes
    const dailyTTL = 86_400; // 24 hours

    // Get the current day's start timestamp
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    // Only clear daily data if it's from a previous day
    const dailyKeyExists = await redis.exists(dailyKey);
    if (dailyKeyExists) {
      const oldestRequest = await redis.zrange(dailyKey, 0, 0, 'WITHSCORES');
      if (oldestRequest && oldestRequest[1] < startOfDay.getTime()) {
        // Clear both daily and minute counters on day change
        await redis.del(dailyKey);
        await redis.del(minuteKey);
      }
    }

   
    const rateLimitResult = await checkRateLimit(
      redis,
      minuteKey,
      dailyKey,
      now,
      minuteWindow,
      dayWindow,
      keyDoc.perMinute,
      keyDoc.perDay,
      minuteTTL,
      dailyTTL
    );

    const { allowed, minuteCount, dailyCount, limitType, minuteLimit, dailyLimit } = rateLimitResult;

    console.log('Rate Limit Check:', {
      apiKey: apiKeyHeader,
      allowed,
      limitType: limitType || 'none',
      dailyCount,
      dailyLimit,
      minuteCount,
      minuteLimit,
      timestamp: new Date().toISOString()
    });

    const startTime = process.hrtime();
    
    if (!allowed) {
      // Log to Mongo
      await UsageLog.create({
        apiKey: apiKeyHeader,
        route: req.path,
        status: "blocked",
        method: req.method,
        ip: req.ip,
        userAgent: req.get('user-agent'),
        responseTime: process.hrtime(startTime)[1] / 1000000 // Convert to milliseconds
      });

      const errorMessage = limitType === 'daily' 
        ? "Daily rate limit exceeded. Please try again tomorrow." 
        : "Rate limit exceeded for current minute. Please try again soon.";

      return res.status(429).json({
        error: errorMessage,
        limitType,
        currentCounts: {
          minute: minuteCount,
          daily: dailyCount
        },
        limits: {
          minute: minuteLimit,
          daily: dailyLimit
        },
        remainingRequests: {
          minute: Math.max(0, minuteLimit - minuteCount),
          daily: Math.max(0, dailyLimit - dailyCount)
        }
      });
    }

    // Log allowed request
    await UsageLog.create({
      apiKey: apiKeyHeader,
      route: req.path,
      status: "allowed",
      method: req.method,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      responseTime: process.hrtime(startTime)[1] / 1000000 // Convert to milliseconds
    });

    next();
  } catch (err) {
    console.error("RateLimiter error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};