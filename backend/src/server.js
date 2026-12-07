import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env, validateRequiredEnv } from './config/env.js';

async function startServer() {
  try {
    validateRequiredEnv();
    await connectDatabase();

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`TABLET TIME backend listening on http://localhost:${env.port} (${env.nodeEnv})`);
      if (env.enableDevOtp) {
        console.log('Development Test OTP mode is ENABLED (automatically disabled in production).');
      }
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();
