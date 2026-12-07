import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

export async function connectDatabase(uri = env.mongodbUri) {
  const isPlaceholder = !uri || uri.includes('<username>') || uri.includes('<password>');

  let targetUri = uri;
  if (isPlaceholder) {
    if (env.nodeEnv === 'development') {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      targetUri = memoryServer.getUri();
      console.warn(
        'MONGODB_URI is not set to an Atlas cluster yet — running with temporary in-memory MongoDB for local development.'
      );
    } else {
      throw new Error(
        'MONGODB_URI is not configured. Please set a valid MongoDB Atlas connection string in backend/.env'
      );
    }
  }

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(targetUri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 10000,
  });

  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
}
