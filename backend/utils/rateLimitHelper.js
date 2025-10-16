
/**
 * Checks if a request should be allowed based on configured rate limits.
 * This function implements the core rate limiting logic:
 * 1. Cleans up expired entries from Redis sorted sets
 * 2. Counts current requests within time windows
 * 3. Compares counts against configured limits
 * 4. Adds new request if allowed
 * 5. Sets appropriate TTL values
 * 
 * All Redis operations are performed sequentially to ensure consistency.
 * Instead of using Lua scripts, this JavaScript implementation provides
 * better maintainability and debugging capabilities.
 * 
 * @param {Object} redis - Redis client instance
 * @param {string} minuteKey - Redis key for minute-level tracking
 * @param {string} dailyKey - Redis key for daily-level tracking
 * @param {number} now - Current timestamp in milliseconds
 * @param {number} minuteWindow - Window size for minute tracking (ms)
 * @param {number} dayWindow - Window size for daily tracking (ms)
 * @param {number} minuteLimit - Maximum requests allowed per minute
 * @param {number} dailyLimit - Maximum requests allowed per day
 * @param {number} minuteTTL - TTL for minute tracking key (seconds)
 * @param {number} dailyTTL - TTL for daily tracking key (seconds)
 * @returns {Promise<Object>} Result object with allowance status and counts
 */
export const checkRateLimit = async (redis, minuteKey, dailyKey, now, minuteWindow, dayWindow, minuteLimit, dailyLimit, minuteTTL, dailyTTL) => {
  try {
    // Clean up old entries
    // ZREMRANGEBYSCORE deletes all members whose score is between a given min and max.
    await redis.zremrangebyscore(minuteKey, '-inf', now - minuteWindow);
    await redis.zremrangebyscore(dailyKey, '-inf', now - dayWindow);

    // Get current counts
    // ZCARD key returns the number of elements in the sorted set.
    const minuteCount = await redis.zcard(minuteKey);
    const dailyCount = await redis.zcard(dailyKey);

    // Check minute limit first
    if (minuteCount >= minuteLimit) {
      return {
        allowed: false,
        minuteCount,
        dailyCount,
        limitType: "minute",
        minuteLimit,
        dailyLimit
      };
    }

    // Then check daily limit
    if (dailyCount >= dailyLimit) {
      return {
        allowed: false,
        minuteCount,
        dailyCount,
        limitType: "daily",
        minuteLimit,
        dailyLimit
      };
    }

    // If we're under both limits, allow the request
    await redis.zadd(minuteKey, now, now.toString());
    await redis.zadd(dailyKey, now, now.toString());

    // Set TTL
    await redis.expire(minuteKey, minuteTTL);
    await redis.expire(dailyKey, dailyTTL);

    return {
      allowed: true,
      minuteCount: minuteCount + 1,
      dailyCount: dailyCount + 1,
      limitType: "allowed",
      minuteLimit,
      dailyLimit
    };
  } catch (error) {
    console.error("Rate limit check error:", error);
    throw error;
  }
};