import 'dotenv/config';
import http from 'http';
import app from './app.js';
import prisma from './prisma.js';
import { initSocket } from './services/socketService.js';
import { startAutoExpiryCron } from './services/cronService.js';

const PORT = process.env.PORT || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

async function bootstrap() {
  try {
    // 1. Verify Database connection
    await prisma.$connect();
    console.log('[DB] Connected successfully to PostgreSQL database.');

    // 2. Create HTTP server & Socket.IO
    const server = http.createServer(app);
    initSocket(server, CLIENT_ORIGIN);
    console.log('[Socket.IO] Real-time engine initialized.');

    // 3. Start background cron jobs
    startAutoExpiryCron();

    // 4. Start listening
    server.listen(PORT, () => {
      console.log(`[HTTP] WMSU ReserVa API running on http://localhost:${PORT}`);
    });

    // Graceful shutdown
    const shutdown = async () => {
      console.log('\n[SERVER] Gracefully shutting down...');
      server.close(async () => {
        await prisma.$disconnect();
        console.log('[DB] Database disconnected.');
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err: any) {
    console.error('[FATAL] Failed to start server:', err);
    process.exit(1);
  }
}

bootstrap();
