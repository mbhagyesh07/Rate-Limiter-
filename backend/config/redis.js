import Redis from "ioredis";

/**
 * Redis client instance for rate limiting operations.
 * Uses ioredis library for better performance and feature set.
 * Connects to Redis server specified in environment variables,
 * falling back to localhost if not specified.
 * 
 * Event listeners are attached to monitor connection status
 * and log any errors for debugging.
 */
export const redis = new Redis(process.env.REDIS_URL || "redis://127.0.0.1:6379");

redis.on("connect", () => console.log("✅ Redis connected"));
redis.on("error", (err) => console.error("❌ Redis error:", err));
