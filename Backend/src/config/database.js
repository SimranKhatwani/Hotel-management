import mongoose from 'mongoose';
import { env } from './env.js';

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    console.log('[DB] MongoDB connection established.');
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] MongoDB disconnected.');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('[DB] MongoDB reconnected.');
  });

  mongoose.connection.on('error', (err) => {
    // Log error message only; never log connection URI or credentials.
    console.error(`[DB ERROR] MongoDB connection error: ${err.message}`);
  });
}

/**
 * Establishes a Mongoose connection using the validated MONGODB_URI.
 */
export async function connectDatabase() {
  registerConnectionListeners();

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    return mongoose.connection;
  } catch (err) {
    console.error(`[DB ERROR] Failed to connect to MongoDB: ${err.message}`);
    throw err;
  }
}

/**
 * Gracefully closes the Mongoose connection.
 */
export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}
