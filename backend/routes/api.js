import express from "express";
import { rateLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

/**
 * Test endpoint for rate limiting demonstration.
 * This route is protected by the rate limiter middleware and 
 * returns a simple success message when accessed.
 * Used for testing rate limiting functionality and load testing.
 * 
 * @route GET /api/data
 * @middleware rateLimiter - Enforces rate limits based on API key
 * @returns {Object} Success message if request is allowed
 */
router.get("/data", rateLimiter, (req, res) => {
  res.json({ message: "You accessed protected data ✅" });
});

export default router;
