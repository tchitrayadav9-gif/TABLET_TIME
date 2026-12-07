import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import patientRoutes from './routes/patientRoutes.js';
import caregiverRoutes from './routes/caregiverRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { getPlatformSettings } from './models/PlatformSettings.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(helmet());

  const allowedOrigins = [env.patientClientUrl, env.caregiverAdminClientUrl].filter(Boolean);
  app.use(
    cors({
      origin(origin, callback) {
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

  app.get('/api/health', async (_req, res) => {
    let maintenanceMode = false;
    try {
      const settings = await getPlatformSettings();
      maintenanceMode = settings.maintenanceMode;
    } catch {
      // ignore if DB not yet connected
    }

    res.json({
      success: true,
      service: 'TABLET TIME API',
      environment: env.nodeEnv,
      devOtpEnabled: env.enableDevOtp,
      maintenanceMode,
      timestamp: new Date().toISOString(),
    });
  });

  // Maintenance guard for patient/caregiver routes while allowing auth & admin access
  app.use(async (req, res, next) => {
    if (
      req.path.startsWith('/api/auth') ||
      req.path.startsWith('/api/admin') ||
      req.path === '/api/health'
    ) {
      return next();
    }

    try {
      const settings = await getPlatformSettings();
      if (settings.maintenanceMode) {
        return res.status(503).json({
          success: false,
          code: 'MAINTENANCE_MODE',
          message: settings.maintenanceMessage || 'Service temporarily under maintenance.',
        });
      }
    } catch {
      // ignore
    }
    return next();
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/patient', patientRoutes);
  app.use('/api/caregiver', caregiverRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
