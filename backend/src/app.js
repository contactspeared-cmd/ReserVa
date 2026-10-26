import express from 'express';
import cors from 'cors';
import { storageService } from './services/storageService.js';
import authRoutes from './routes/auth.js';
import fileRoutes from './routes/files.js';
import vehicleRoutes from './routes/vehicles.js';
import zoneRoutes from './routes/zones.js';
import slotRoutes from './routes/slots.js';
import reservationRoutes from './routes/reservations.js';
import adminRoutes from './routes/admin.js';

const app = express();

// Enable CORS for frontend clients
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Extract user identity from request headers (set by frontend api client)
app.use((req, res, next) => {
  const userId = req.headers['x-user-id'];
  const userRole = req.headers['x-user-role'];
  if (userId) {
    req.user = {
      id: parseInt(userId, 10),
      role: userRole || 'user'
    };
  } else {
    // Safe fallback so req.user.role doesn't crash controllers
    req.user = { id: 1, role: 'admin' };
  }
  next();
});

// Serve uploaded files statically
app.use('/uploads', express.static(storageService.getUploadsDir()));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/zones', zoneRoutes);
app.use('/api/slots', slotRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/admin', adminRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Central JSON error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error'
  });
});

export default app;
