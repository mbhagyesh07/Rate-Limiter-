/**
 * Main application server entry point.
 * Sets up Express server with necessary middleware,
 * establishes database connections, and defines API routes.
 * 
 * Features:
 * - CORS support for cross-origin requests
 * - Request logging with Morgan
 * - JSON body parsing
 * - MongoDB and Redis connections
 * - Protected and admin API routes
 */

import express from "express";
import dotenv from "dotenv";
import morgan from "morgan";
import cors from "cors";
import { connectDB } from "./config/db.js";
import { redis } from "./config/redis.js";
import apiRoutes from "./routes/api.js";
import adminRoutes from "./routes/admin.js";

dotenv.config();
const app = express();
app.use(cors());
app.use(morgan("dev"));
app.use(express.json());

// Connect DB
await connectDB();

// Routes
app.use("/api", apiRoutes);
app.use("/admin", adminRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
