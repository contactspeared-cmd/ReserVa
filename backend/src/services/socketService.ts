import { Server as SocketIOServer } from 'socket.io';
import type { Server as HTTPServer } from 'http';
import { createCorsOriginValidator } from '../config/cors.js';
import { verifyToken } from '../middleware/authGuard.js';

let io: SocketIOServer | null = null;

export function initSocket(server: HTTPServer, allowedOrigin: string) {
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

export function getIO(): SocketIOServer | null {
  return io;
}

export function closeSocket(): Promise<void> {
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

export function emitSlotUpdate(slotId: number, status: string, zoneId?: number) {
  if (io) {
    io.emit('slot:updated', { slotId, status, zoneId, timestamp: new Date().toISOString() });
  }
}

export function emitReservationChange(
  action: 'created' | 'cancelled' | 'expired' | 'occupied' | 'extended',
  reservation: any
) {
  if (io) {
    io.emit('reservation:changed', { action, reservation, timestamp: new Date().toISOString() });
  }
}
