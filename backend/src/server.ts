import 'dotenv/config';
import http from 'http';
import app from './app.js';
import prisma from './prisma.js';
import { initSocket, closeSocket } from './services/socketService.js';
import { startAutoExpiryCron } from './services/cronService.js';

const PORT = process.env.PORT || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

async function bootstrap() {
  try {
    await prisma.$connect();
    console.log('[DB] Connected successfully to PostgreSQL database.');

    const server = http.createServer(app);
    initSocket(server, CLIENT_ORIGIN);
    console.log('[Socket.IO] Real-time engine initialized.');

    const cronTask = startAutoExpiryCron();

    server.listen(PORT, () => {
      console.log(`[HTTP] WMSU ReserVa API running on http://localhost:${PORT}`);
    });

    let isShuttingDown = false;
    const shutdown = async (signal: string) => {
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
        await new Promise<void>((resolve, reject) => {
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
  } catch (err: any) {
    console.error('[FATAL] Failed to start server:', err);
    process.exit(1);
  }
}

bootstrap();
