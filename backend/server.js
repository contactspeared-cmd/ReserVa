import 'dotenv/config';
import app from './src/app.js';
import { testDbConnection, initDb } from './src/config/db.js';
import { autoExpireOldReservations } from './src/controllers/reservationController.js';

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await testDbConnection();

    await initDb();

    // Initial check and periodic cleanup of expired reservations (leeway window elapsed)
    await autoExpireOldReservations();
    const expireInterval = setInterval(autoExpireOldReservations, 30000);

    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

    const shutdown = async () => {
      console.log('\nShutting down server...');
      clearInterval(expireInterval);
      server.close(() => {
        console.log('HTTP server closed');
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('Failed to start server:', err.message);
    if (err.code === 'ECONNREFUSED') {
      console.error('\n--> Hint: Could not connect to PostgreSQL on port 5432. Make sure your PostgreSQL server or container is running.\n');
    }
    process.exit(1);
  }
}

startServer();
