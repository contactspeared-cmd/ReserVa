import { Server as SocketIOServer } from 'socket.io';
import { createCorsOriginValidator } from '../config/cors.js';
import { verifyToken } from '../middleware/authGuard.js';
import prisma from '../prisma.js';
import { zonesOf, zonesSelect } from '../utils/staffZones.js';

let io = null;

export function initSocket(server, allowedOrigin) {
  io = new SocketIOServer(server, {
    cors: {
      origin: createCorsOriginValidator(allowedOrigin),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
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
      const { id } = verifyToken(token);
      // The token remembers the role from sign-in; someone made staff since then
      // would otherwise get no live updates until they signed in again.
      const user = await prisma.user.findUnique({
        where: { id },
        select: { id: true, role: true, status: true, ...zonesSelect },
      });
      if (!user || user.status === 'suspended') return next(new Error('Account unavailable'));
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
      for (const z of zonesOf(user)) socket.join(`zone:${z.id}`);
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

/**
 * An account's role, zone or status changed: tell its open pages, then make them
 * reconnect so they join the right rooms.
 */
export function refreshUserSockets(userId) {
  if (!io) return;
  const room = io.in(`user:${userId}`);
  room.emit('account:updated');
  setTimeout(() => io?.in(`user:${userId}`).disconnectSockets(true), 250);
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
      ...(info.slotNumber ? { slotNumber: info.slotNumber } : {}),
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
