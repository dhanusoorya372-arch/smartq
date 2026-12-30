let ioInstance = null;

function initSocket(server, allowedOrigin) {
  const { Server } = require('socket.io');

  ioInstance = new Server(server, {
    cors: {
      origin: allowedOrigin === '*' ? true : allowedOrigin,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      credentials: true,
    },
  });

  ioInstance.on('connection', (socket) => {
    socket.on('join:doctorQueue', ({ doctorId, date }) => {
      if (doctorId && date) {
        socket.join(`doctor:${doctorId}:${date}`);
      }
    });

    socket.on('leave:doctorQueue', ({ doctorId, date }) => {
      if (doctorId && date) {
        socket.leave(`doctor:${doctorId}:${date}`);
      }
    });

    socket.on('join:appointment', ({ appointmentId }) => {
      if (appointmentId) {
        socket.join(`appointment:${appointmentId}`);
      }
    });

    socket.on('join:user', ({ userId }) => {
      if (userId) {
        socket.join(`user:${userId}`);
      }
    });

    socket.on('join:adminQueues', () => {
      socket.join('admin:queues');
    });
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

function emitQueueUpdate({ doctorId, date, payload }) {
  if (!ioInstance) return;
  ioInstance.to(`doctor:${doctorId}:${date}`).emit('queue:updated', payload);
  ioInstance.to('admin:queues').emit('queue:updated', payload);
}

function emitAppointmentUpdate(appointmentId, payload) {
  if (!ioInstance) return;
  ioInstance.to(`appointment:${appointmentId}`).emit('appointment:updated', payload);
}

function emitUserNotification(userId, notification) {
  if (!ioInstance) return;
  ioInstance.to(`user:${userId}`).emit('notification:new', notification);
}

function emitTokenAlert({ appointmentId, userId, payload }) {
  if (!ioInstance) return;
  if (appointmentId) {
    ioInstance.to(`appointment:${appointmentId}`).emit('token:alert', payload);
  }
  if (userId) {
    ioInstance.to(`user:${userId}`).emit('token:alert', payload);
  }
}

module.exports = {
  initSocket,
  getIO,
  emitQueueUpdate,
  emitAppointmentUpdate,
  emitUserNotification,
  emitTokenAlert,
};
