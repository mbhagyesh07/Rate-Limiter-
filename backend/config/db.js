import mongoose from "mongoose";

/**
 * Establishes connection to MongoDB using Mongoose.
 * This function:
 * 1. Connects to MongoDB using the connection string from environment variables
 * 2. Configures connection options for better reliability
 * 3. Logs connection status
 * 4. Exits process on connection failure
 * 
 * @returns {Promise<void>} Resolves when connection is established
 * @throws {Error} If connection fails
 */
export const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("✅ MongoDB connected");
  } catch (err) {
    console.error("❌ MongoDB error:", err);
    process.exit(1);
  }
};
