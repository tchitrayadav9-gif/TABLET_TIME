import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { verifyAccessToken } from './tokenService.js';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { CaregiverLink } from '../models/CaregiverLink.js';

let io = null;

export function initSocketServer(httpServer) {
  const allowedOrigins = [env.patientClientUrl, env.caregiverAdminClientUrl].filter(Boolean);

  io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = verifyAccessToken(token);
      const session = await Session.findById(decoded.sid);
      if (!session || session.isRevoked || session.expiresAt <= new Date()) {
        return next(new Error('Session invalid'));
      }

      const user = await User.findById(decoded.sub);
      if (!user || !user.isActive) {
        return next(new Error('Account unavailable'));
      }

      socket.user = user;
      return next();
    } catch {
      return next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const userRoom = `user:${socket.user._id}`;
    socket.join(userRoom);

    socket.on('ping:health', () => {
      socket.emit('pong:health', { time: new Date().toISOString() });
    });
  });

  return io;
}

export function getSocketServer() {
  return io;
}

export function emitToUser(userId, event, payload) {
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit(event, payload);
}

export async function emitDoseUpdateToLinkedCaregivers(patientId, payload) {
  if (!io) return;
  emitToUser(patientId, 'dose:updated', payload);

  const links = await CaregiverLink.find({
    patientId,
    status: 'active',
  }).select('caregiverId');

  for (const link of links) {
    emitToUser(link.caregiverId, 'dose:updated', payload);
  }
}
