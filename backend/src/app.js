import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { Prisma } from '@prisma/client';
import prisma from './prisma.js';
import { createCorsOriginValidator } from './config/cors.js';
import authRoutes from './routes/auth.js';
import vehicleRoutes from './routes/vehicles.js';
import zoneRoutes from './routes/zones.js';
import slotRoutes from './routes/slots.js';
import reservationRoutes from './routes/reservations.js';
import preBookingRoutes from './routes/prebookings.js';
import notificationRoutes from './routes/notifications.js';
import staffRoutes from './routes/staff.js';
import adminRoutes from './routes/admin.js';
import { publicRules } from './services/settingsService.js';
import { HttpError } from './utils/httpError.js';

const app = express();

const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

app.use(
  cors({
    origin: createCorsOriginValidator(clientOrigin),
    credentials: true,
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/zones', zoneRoutes);
app.use('/api/slots', slotRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/prebookings', preBookingRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/admin', adminRoutes);

// Booking limits the driver app needs (public and read-only).
app.get('/api/rules', (_req, res) => {
  res.json({ success: true, rules: publicRules() });
});

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      database: 'connected',
      service: 'WMSU ReserVa REST API',
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
      service: 'WMSU ReserVa REST API',
      timestamp: new Date().toISOString(),
    });
  }
});

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'API route not found',
  });
});

app.use((err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ success: false, message: err.message, ...(err.code && { code: err.code }) });
    return;
  }

  if (err?.message === 'Not allowed by CORS') {
    res.status(403).json({
      success: false,
      message: 'Origin not allowed by CORS policy.',
    });
    return;
  }

  if (err instanceof multer.MulterError || err?.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the maximum allowed size.'
        : err.message || 'File upload error.';
    res.status(400).json({
      success: false,
      message,
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError || typeof err?.code === 'string') {
    if (err.code === 'P2002') {
      res.status(409).json({
        success: false,
        message: 'A record with this unique value already exists.',
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        success: false,
        message: 'Requested record was not found.',
      });
      return;
    }
    if (err.code === 'P2003') {
      res.status(400).json({
        success: false,
        message: 'Invalid reference: related record does not exist.',
      });
      return;
    }
  }

  console.error('Unhandled API Error:', err);

  const statusCode = err.status || err.statusCode || 500;
  const message = err.message || 'An unexpected server error occurred';

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

export default app;
