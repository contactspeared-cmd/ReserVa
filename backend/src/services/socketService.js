import { Server as SocketIOServer } from 'socket.io';
import { createCorsOriginValidator } from '../config/cors.js';
import { verifyToken } from '../middleware/authGuard.js';

let io = null;

export function initSocket(server, allowedOrigin) {
  io = new SocketIOServer(server, {
    cors: {
      origin: createCorsOriginValidator(allowedOrigin),
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const authToken = socket.handshake.auth?.token;
    const headerAuth = socket.handshake.headers?.authorization;
    const token =
      typeof authToken === 'string' && authToken.trim()
        ? authToken.trim()
        : typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')
          ? headerAuth.slice(7).trim()
          : null;

    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const user = verifyToken(token);
      socket.data.user = user;
      return next();
    } catch {
      return next(new Error('Invalid or expired session token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    if (user?.id) {
      socket.join(`user:${user.id}`);
    }
    if (user?.role) {
      socket.join(`role:${user.role}`);
    }

    socket.on('disconnect', () => {});
  });

  return io;
}

export function getIO() {
  return io;
}

export function closeSocket() {
  return new Promise((resolve) => {
    if (!io) {
      resolve();
      return;
    }
    const currentIo = io;
    io = null;
    currentIo.close(() => {
      resolve();
    });
  });
}

export function emitSlotUpdate(slotId, status, zoneId) {
  if (io) {
    io.emit('slot:updated', { slotId, status, zoneId, timestamp: new Date().toISOString() });
  }
}

export function emitReservationChange(action, reservation) {
  if (io) {
    io.emit('reservation:changed', { action, reservation, timestamp: new Date().toISOString() });
  }
}

export function emitNotification(userId, notification) {
  if (io && userId) {
    io.to(`user:${userId}`).emit('notification:new', notification);
  }
}
