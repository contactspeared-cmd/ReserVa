import 'dotenv/config';
import http from 'http';
import app from './app.js';
import prisma from './prisma.js';
import { initSocket, closeSocket } from './services/socketService.js';
import { startAutoExpiryCron } from './services/cronService.js';
import { bootstrapAdmin } from './services/bootstrapAdmin.js';
import { loadSettings } from './services/settingsService.js';
import { syncBayPositions } from './services/bayLayoutService.js';

const PORT = process.env.PORT || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  console.error('[FATAL] JWT_SECRET must be set to a strong value (32+ chars) in production.');
  process.exit(1);
}

async function bootstrap() {
  try {
    await prisma.$connect();
    console.log('[DB] Connected successfully to PostgreSQL database.');

    await loadSettings();

    const positionedBays = await syncBayPositions().catch((err) => {
      console.error('[Bays] Failed to sync bay positions:', err.message);
      return 0;
    });
    if (positionedBays > 0) {
      console.log(`[Bays] Positioned ${positionedBays} parking bay(s) on the map.`);
    }

    const adminBootstrap = await bootstrapAdmin();
    if (adminBootstrap.created) {
      console.log(`[Bootstrap] Admin ready (${adminBootstrap.email}).`);
    } else if (adminBootstrap.reason === 'missing_env' && isProduction) {
      console.warn('[Bootstrap] No admin bootstrap env set. Register users normally; promote an admin via DB if needed.');
    }

    const server = http.createServer(app);
    initSocket(server, CLIENT_ORIGIN);
    console.log('[Socket.IO] Real-time engine initialized.');

    const cronTask = startAutoExpiryCron();

    server.listen(PORT, '0.0.0.0', () => {
      console.log(`[HTTP] WMSU ReserVa API running on port ${PORT}`);
    });

    let isShuttingDown = false;
    const shutdown = async (signal) => {
      if (isShuttingDown) return;
      isShuttingDown = true;
      console.log(`\n[SERVER] Received ${signal}. Gracefully shutting down...`);

      const forceExitTimer = setTimeout(() => {
        console.error('[SERVER] Graceful shutdown timed out. Forcing exit.');
        process.exit(1);
      }, 10_000);
      forceExitTimer.unref();

      try {
        cronTask.stop();
        await closeSocket();
        await new Promise((resolve, reject) => {
          server.close((err) => (err ? reject(err) : resolve()));
        });
        await prisma.$disconnect();
        console.log('[DB] Database disconnected.');
        process.exit(0);
      } catch (err) {
        console.error('[SERVER] Error during shutdown:', err);
        process.exit(1);
      }
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[FATAL] Failed to start server:', err);
    process.exit(1);
  }
}

bootstrap();
