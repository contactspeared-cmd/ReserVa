import { Server as SocketIOServer } from 'socket.io';
import { createCorsOriginValidator } from '../config/cors.js';
import { verifyToken } from '../middleware/authGuard.js';
import prisma from '../prisma.js';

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

  io.on('connection', async (socket) => {
    const user = socket.data.user;
    if (user?.id) {
      socket.join(`user:${user.id}`);
    }
    if (user?.role) {
      socket.join(`role:${user.role}`);
    }

    // Admins browsing the staff portal for a specific zone can follow that zone.
    socket.on('zone:watch', (zoneId) => {
      if (user?.role !== 'admin') return;
      const id = Number(zoneId);
      if (!Number.isSafeInteger(id) || id <= 0) return;
      for (const room of socket.rooms) {
        if (room.startsWith('zone:')) socket.leave(room);
      }
      socket.join(`zone:${id}`);
    });

    socket.on('disconnect', () => {});

    // Staff receive reservation events for their assigned zone.
    if (user?.id && user.role === 'staff') {
      try {
        const dbUser = await prisma.user.findUnique({
          where: { id: user.id },
          select: { assignedZoneId: true },
        });
        if (dbUser?.assignedZoneId) socket.join(`zone:${dbUser.assignedZoneId}`);
      } catch {
        // Room membership is best-effort.
      }
    }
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

/** Slot status is public (anyone can browse availability), so it is broadcast. */
export function emitSlotUpdate(slotId, status, zoneId) {
  if (io) {
    io.emit('slot:updated', { slotId, status, zoneId, timestamp: new Date().toISOString() });
  }
}

/**
 * Notifies interested parties that a reservation changed. Only a minimal,
 * non-personal payload is sent, and only to the owner, admins, and the zone's staff.
 *
 * @param {string} action
 * @param {{ id: number, status?: string, userId?: number, slotId?: number, zoneId?: number, reason?: string }} info
 */
export function emitReservationChange(action, info = {}) {
  if (!io) return;
  const payload = {
    action,
    reservation: {
      id: info.id,
      status: info.status ?? action,
      slotId: info.slotId ?? null,
      zoneId: info.zoneId ?? null,
      ...(info.reason ? { reason: info.reason } : {}),
    },
    timestamp: new Date().toISOString(),
  };
  let target = io.to('role:admin');
  if (info.userId) target = target.to(`user:${info.userId}`);
  if (info.zoneId) target = target.to(`zone:${info.zoneId}`);
  target.emit('reservation:changed', payload);
}

export function emitNotification(userId, notification) {
  if (io && userId) {
    io.to(`user:${userId}`).emit('notification:new', notification);
  }
}

/** Broadcast to every connected admin (e.g. new vehicle awaiting verification). */
export function emitToAdmins(event, payload) {
  if (io) io.to('role:admin').emit(event, payload);
}
