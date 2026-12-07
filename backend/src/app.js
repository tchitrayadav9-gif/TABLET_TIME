import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import patientRoutes from './routes/patientRoutes.js';
import caregiverRoutes from './routes/caregiverRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(helmet());

  const allowedOrigins = [env.patientClientUrl, env.caregiverAdminClientUrl].filter(Boolean);
  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser clients (curl, server tests) and configured frontend origins
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  if (env.nodeEnv === 'development') {
    app.use(morgan('dev'));
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'TABLET TIME API',
      environment: env.nodeEnv,
      devOtpEnabled: env.enableDevOtp,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/patient', patientRoutes);
  app.use('/api/caregiver', caregiverRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
