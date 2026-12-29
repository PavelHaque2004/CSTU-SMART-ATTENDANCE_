
import mongoose from "mongoose";

// ========================================
// MONGODB CONNECTION EVENTS
// ========================================

let connectionListenersRegistered = false;

const registerConnectionEvents = () => {

  // Prevent duplicate event listeners
  if (connectionListenersRegistered) {
    return;
  }

  connectionListenersRegistered = true;

  mongoose.connection.on("connected", () => {
    console.log("MongoDB connection established.");
  });

  mongoose.connection.on("disconnected", () => {
    console.warn(
      "MongoDB disconnected. Mongoose will attempt to reconnect."
    );
  });

  mongoose.connection.on("reconnected", () => {
    console.log("MongoDB reconnected successfully.");
  });

  mongoose.connection.on("error", (error) => {
    console.error(
      "MongoDB Runtime Error:",
      error.message
    );
  });
};

// ========================================
// MONGODB CONNECTION CONFIGURATION
// ========================================

const connectDB = async () => {

  try {

    // =====================================
    // 1. CHECK MONGODB URI
    // =====================================

    const mongoURI = process.env.MONGODB_URI;

    if (!mongoURI || !mongoURI.trim()) {

      throw new Error(
        "MONGODB_URI is missing from environment variables."
      );
    }

    // Register connection events only once
    registerConnectionEvents();

    // =====================================
    // 2. CHECK EXISTING CONNECTION
    // =====================================

    // Already connected
    if (mongoose.connection.readyState === 1) {

      console.log(
        "MongoDB is already connected."
      );

      return mongoose.connection;
    }

    // Connection is already in progress
    if (mongoose.connection.readyState === 2) {

      console.log(
        "MongoDB connection is already in progress."
      );

      await mongoose.connection.asPromise();

      return mongoose.connection;
    }

    // Avoid connecting while disconnecting
    if (mongoose.connection.readyState === 3) {

      throw new Error(
        "MongoDB is currently disconnecting. Try connecting again after disconnection completes."
      );
    }

    // =====================================
    // 3. CONNECT TO MONGODB
    // =====================================

    await mongoose.connect(mongoURI, {

      // Server selection timeout
      serverSelectionTimeoutMS: 10000,

      // Socket timeout
      socketTimeoutMS: 45000,

      // Initial connection timeout
      connectTimeoutMS: 10000,

      // Connection pool
      maxPoolSize: 20,

      minPoolSize: 2,

      // Automatic index creation
      autoIndex:
        process.env.NODE_ENV !== "production"
    });

    // =====================================
    // 4. CONNECTION SUCCESS
    // =====================================

    console.log("");
    console.log("==================================");
    console.log(" MONGODB DATABASE CONNECTED");
    console.log("==================================");

    console.log(
      `MongoDB Host: ${mongoose.connection.host}`
    );

    console.log(
      `Database Name: ${mongoose.connection.name}`
    );

    console.log(
      `Connection Pool: 20 Maximum`
    );

    console.log("==================================");
    console.log("");

    return mongoose.connection;

  } catch (error) {

    console.error("");
    console.error("==================================");
    console.error(" MONGODB CONNECTION FAILED");
    console.error("==================================");

    console.error(
      "Error:",
      error.message
    );

    console.error("==================================");
    console.error("");

    // Let server.js handle startup failure
    throw error;
  }
};

// ========================================
// EXPORT
// ========================================

export default connectDB;
