import { Server as SocketIOServer } from 'socket.io';
import type { Server as HTTPServer } from 'http';

let io: SocketIOServer | null = null;

export function initSocket(server: HTTPServer, allowedOrigin: string) {
  io = new SocketIOServer(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const isLocalhost = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
        if (origin === allowedOrigin || isLocalhost) {
          return callback(null, true);
        }
        return callback(null, true); // Permissive in local development
      },
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    // Client connected
    socket.on('disconnect', () => {
      // Client disconnected
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitSlotUpdate(slotId: number, status: string, zoneId?: number) {
  if (io) {
    io.emit('slot:updated', { slotId, status, zoneId, timestamp: new Date().toISOString() });
  }
}

export function emitReservationChange(action: 'created' | 'cancelled' | 'expired' | 'occupied', reservation: any) {
  if (io) {
    io.emit('reservation:changed', { action, reservation, timestamp: new Date().toISOString() });
  }
}
