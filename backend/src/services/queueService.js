const Appointment = require('../models/Appointment');
const Queue = require('../models/Queue');
const Doctor = require('../models/Doctor');
const TokenCounter = require('../models/TokenCounter');
const Notification = require('../models/Notification');
const { formatToken } = require('../utils/idGenerator');
const {
  emitQueueUpdate,
  emitAppointmentUpdate,
  emitUserNotification,
  emitTokenAlert,
} = require('./socketService');
const { sendTurnAlertEmail, sendUpcomingTurnAlertEmail } = require('./emailService');
const { sendPushToTarget } = require('./pushService');
const { AppError } = require('../middleware/errorHandler');

async function generateNextToken(doctorObjectId, queueDate) {
  const counter = await TokenCounter.findOneAndUpdate(
    { doctorId: doctorObjectId, queueDate },
    { $inc: { seq: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  return counter.seq;
}

async function createAndEmitNotification({ userId, title, message, type, appointmentId }) {
  const notification = await Notification.create({
    userId,
    title,
    message,
    type,
    appointmentId: appointmentId || '',
  });
  emitUserNotification(userId.toString(), notification);
  return notification;
}

function computePatientMetrics(appointments, targetAppointment, consultationDuration) {
  if (!targetAppointment) return null;
  const status = targetAppointment.queueStatus;

  if (['Completed', 'Cancelled'].includes(status)) {
    return {
      patientsAhead: 0,
      estimatedWaitMinutes: 0,
    };
  }

  if (['In Consultation', 'Your Turn'].includes(status)) {
    return {
      patientsAhead: 0,
      estimatedWaitMinutes: 0,
    };
  }

  if (status === 'Skipped') {
    return {
      patientsAhead: 0,
      estimatedWaitMinutes: 0,
    };
  }

  // Waiting: count active patients ahead (In Consultation / Your Turn, or Waiting with smaller tokenNumber)
  const aheadCount = appointments.filter((apt) => {
    if (apt._id.toString() === targetAppointment._id.toString()) return false;
    if (apt.queueStatus === 'In Consultation' || apt.queueStatus === 'Your Turn') return true;
    if (apt.queueStatus === 'Waiting' && apt.tokenNumber < targetAppointment.tokenNumber) return true;
    return false;
  }).length;

  return {
    patientsAhead: aheadCount,
    estimatedWaitMinutes: aheadCount * consultationDuration,
  };
}

async function getQueueSnapshot(doctorObjectId, queueDate, { includePatients = false } = {}) {
  const doctor = await Doctor.findById(doctorObjectId).populate('departmentId', 'departmentName floor');
  if (!doctor) throw new AppError('Doctor not found', 404);

  const appointments = await Appointment.find({
    doctorId: doctor._id,
    appointmentDate: queueDate,
  })
    .populate('patientId', 'fullName email phone userId')
    .sort({ tokenNumber: 1 });

  const inConsultation = appointments.find((a) => a.queueStatus === 'In Consultation') || null;
  const yourTurn = appointments.find((a) => a.queueStatus === 'Your Turn') || null;
  const active = inConsultation || yourTurn || null;
  const waitingList = appointments.filter((a) => a.queueStatus === 'Waiting');
  const completedList = appointments.filter((a) => a.queueStatus === 'Completed');
  const skippedList = appointments.filter((a) => a.queueStatus === 'Skipped');
  const cancelledList = appointments.filter((a) => a.queueStatus === 'Cancelled');

  const nextWaiting = waitingList[0] || null;
  const currentToken = active ? active.tokenNumber : 0;
  const nextToken = inConsultation && yourTurn ? yourTurn.tokenNumber : nextWaiting ? nextWaiting.tokenNumber : 0;

  let queueStatus = 'Idle';
  if (inConsultation) {
    queueStatus = 'In Consultation';
  } else if (yourTurn || waitingList.length > 0) {
    queueStatus = 'Active';
  } else if (completedList.length > 0) {
    queueStatus = 'Completed';
  } else if (!doctor.availability?.isAvailableToday) {
    queueStatus = 'Paused';
  }

  const queueDoc = await Queue.findOneAndUpdate(
    { doctorId: doctor._id, queueDate },
    {
      $set: {
        currentToken,
        nextToken,
        waitingPatients: waitingList.length,
        completedPatients: completedList.length,
        skippedPatients: skippedList.length,
        cancelledPatients: cancelledList.length,
        queueStatus,
        lastUpdatedAt: new Date(),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const duration = doctor.consultationDuration || 10;

  const snapshot = {
    queueId: queueDoc.queueId,
    doctor: {
      _id: doctor._id,
      doctorId: doctor.doctorId,
      name: doctor.name,
      specialization: doctor.specialization,
      departmentName: doctor.departmentId?.departmentName || '',
      floor: doctor.departmentId?.floor || '',
      roomNumber: doctor.roomNumber,
      consultationDuration: duration,
      isAvailableToday: doctor.availability?.isAvailableToday !== false,
      status: doctor.status,
      avatar: doctor.avatar,
    },
    queueDate,
    currentToken,
    currentTokenLabel: currentToken ? formatToken(currentToken) : '—',
    nextToken,
    nextTokenLabel: nextToken ? formatToken(nextToken) : '—',
    activeStatus: inConsultation
      ? 'In Consultation'
      : yourTurn
        ? 'Your Turn'
        : doctor.availability?.isAvailableToday === false
          ? 'Doctor Unavailable'
          : waitingList.length > 0
            ? 'Ready for Next Patient'
            : completedList.length > 0
              ? 'All Consultations Completed'
              : 'No Patients Yet',
    waitingPatients: waitingList.length,
    completedPatients: completedList.length,
    skippedPatients: skippedList.length,
    cancelledPatients: cancelledList.length,
    totalAppointments: appointments.length,
    queueStatus,
    estimatedWaitForNewPatient: (waitingList.length + (active ? 1 : 0)) * duration,
    lastUpdatedAt: queueDoc.lastUpdatedAt,
    waitingTokens: waitingList.map((a) => ({
      tokenNumber: a.tokenNumber,
      tokenLabel: formatToken(a.tokenNumber),
      timeSlot: a.timeSlot,
      queueStatus: a.queueStatus,
      estimatedWaitMinutes: computePatientMetrics(appointments, a, duration).estimatedWaitMinutes,
    })),
  };

  if (includePatients) {
    snapshot.appointments = appointments.map((a) => {
      const metrics = computePatientMetrics(appointments, a, duration);
      return {
        _id: a._id,
        appointmentId: a.appointmentId,
        tokenNumber: a.tokenNumber,
        tokenLabel: formatToken(a.tokenNumber),
        timeSlot: a.timeSlot,
        queueStatus: a.queueStatus,
        reason: a.reason,
        skipReason: a.skipReason,
        cancellationReason: a.cancellationReason,
        consultationFee: a.consultationFee,
        calledAt: a.calledAt,
        consultationStartedAt: a.consultationStartedAt,
        consultationCompletedAt: a.consultationCompletedAt,
        patientsAhead: metrics.patientsAhead,
        estimatedWaitMinutes: metrics.estimatedWaitMinutes,
        patient: a.patientId
          ? {
              _id: a.patientId._id,
              userId: a.patientId.userId,
              fullName: a.patientId.fullName,
              email: a.patientId.email,
              phone: a.patientId.phone,
            }
          : null,
      };
    });
  }

  return { snapshot, appointments, doctor, duration };
}

async function broadcastQueueState(doctorObjectId, queueDate) {
  const { snapshot, appointments, doctor, duration } = await getQueueSnapshot(doctorObjectId, queueDate, {
    includePatients: false,
  });

  emitQueueUpdate({
    doctorId: doctor.doctorId,
    date: queueDate,
    payload: snapshot,
  });

  // Also emit per-appointment updates so live token trackers update immediately
  for (const apt of appointments) {
    const metrics = computePatientMetrics(appointments, apt, duration);
    emitAppointmentUpdate(apt.appointmentId, {
      appointmentId: apt.appointmentId,
      tokenNumber: apt.tokenNumber,
      tokenLabel: formatToken(apt.tokenNumber),
      queueStatus: apt.queueStatus,
      currentToken: snapshot.currentToken,
      currentTokenLabel: snapshot.currentTokenLabel,
      nextToken: snapshot.nextToken,
      nextTokenLabel: snapshot.nextTokenLabel,
      waitingPatients: snapshot.waitingPatients,
      activeStatus: snapshot.activeStatus,
      queueStatusSummary: snapshot.queueStatus,
      patientsAhead: metrics.patientsAhead,
      estimatedWaitMinutes: metrics.estimatedWaitMinutes,
      lastUpdatedAt: snapshot.lastUpdatedAt,
    });
  }

  // Send 1-token-away alert once when there is an active consultation/call ahead
  if (snapshot.currentToken > 0) {
    await checkAndSendUpcomingAlerts(appointments, doctor, duration, snapshot.currentTokenLabel);
  }

  return snapshot;
}

async function checkAndSendUpcomingAlerts(appointments, doctor, duration, currentTokenLabel) {
  for (const apt of appointments) {
    if (apt.queueStatus !== 'Waiting' || apt.nextTurnAlertSentAt) continue;

    const metrics = computePatientMetrics(appointments, apt, duration);
    if (metrics.patientsAhead !== 1) continue;

    // Atomic guard so duplicate "1 token away" alerts are never sent concurrently
    const updated = await Appointment.findOneAndUpdate(
      {
        _id: apt._id,
        queueStatus: 'Waiting',
        $or: [{ nextTurnAlertSentAt: null }, { nextTurnAlertSentAt: { $exists: false } }],
      },
      { $set: { nextTurnAlertSentAt: new Date() } },
      { new: true }
    );
    if (!updated) continue;

    const tokenLabel = formatToken(apt.tokenNumber);
    const title = `Almost Your Turn! 1 Token Away — ${tokenLabel}`;
    const message = `Currently serving ${currentTokenLabel}. Please be ready near ${doctor.roomNumber} for ${doctor.name} (est. ~${metrics.estimatedWaitMinutes} min).`;

    if (apt.patientId) {
      await createAndEmitNotification({
        userId: apt.patientId._id,
        title,
        message,
        type: 'upcoming',
        appointmentId: apt.appointmentId,
      });

      sendUpcomingTurnAlertEmail({
        patient: apt.patientId,
        doctor,
        appointment: apt,
        currentTokenLabel,
        estimatedWaitMinutes: metrics.estimatedWaitMinutes,
      }).catch(() => {});
    }

    emitTokenAlert({
      appointmentId: apt.appointmentId,
      userId: apt.patientId?._id?.toString(),
      payload: {
        appointmentId: apt.appointmentId,
        tokenNumber: apt.tokenNumber,
        tokenLabel,
        stage: 'one_away',
        title,
        message,
        doctorName: doctor.name,
        roomNumber: doctor.roomNumber,
        currentTokenLabel,
        patientsAhead: 1,
        estimatedWaitMinutes: metrics.estimatedWaitMinutes,
        createdAt: new Date().toISOString(),
      },
    });

    sendPushToTarget({
      userId: apt.patientId?._id,
      appointmentId: apt.appointmentId,
      payload: {
        title,
        body: message,
        tag: `smartq-one-away-${apt.appointmentId}`,
        url: `/live-queue?appointmentId=${apt.appointmentId}`,
        stage: 'one_away',
      },
    }).catch(() => {});
  }
}

async function promoteNextWaitingPatient(doctor, queueDate) {
  const next = await Appointment.findOne({
    doctorId: doctor._id,
    appointmentDate: queueDate,
    queueStatus: 'Waiting',
  })
    .populate('patientId', 'fullName email phone')
    .sort({ tokenNumber: 1 });

  if (!next) return null;

  next.queueStatus = 'Your Turn';
  next.calledAt = new Date();
  next.turnAlertSentAt = new Date();
  await next.save();

  const tokenLabel = formatToken(next.tokenNumber);
  const title = `It's Your Turn! Token ${tokenLabel}`;
  const message = `Please proceed to ${doctor.roomNumber} for your consultation with ${doctor.name}.`;

  if (next.patientId) {
    await createAndEmitNotification({
      userId: next.patientId._id,
      title,
      message,
      type: 'turn',
      appointmentId: next.appointmentId,
    });
    sendTurnAlertEmail({ patient: next.patientId, doctor, appointment: next }).catch(() => {});
  }

  emitTokenAlert({
    appointmentId: next.appointmentId,
    userId: next.patientId?._id?.toString(),
    payload: {
      appointmentId: next.appointmentId,
      tokenNumber: next.tokenNumber,
      tokenLabel,
      stage: 'your_turn',
      title,
      message,
      doctorName: doctor.name,
      roomNumber: doctor.roomNumber,
      patientsAhead: 0,
      estimatedWaitMinutes: 0,
      createdAt: new Date().toISOString(),
    },
  });

  sendPushToTarget({
    userId: next.patientId?._id,
    appointmentId: next.appointmentId,
    payload: {
      title,
      body: message,
      tag: `smartq-turn-${next.appointmentId}`,
      url: `/live-queue?appointmentId=${next.appointmentId}`,
      stage: 'your_turn',
    },
  }).catch(() => {});

  return next;
}

async function callNextPatient(doctorObjectId, queueDate) {
  const doctor = await Doctor.findById(doctorObjectId);
  if (!doctor) throw new AppError('Doctor not found', 404);

  const active = await Appointment.findOne({
    doctorId: doctor._id,
    appointmentDate: queueDate,
    queueStatus: { $in: ['In Consultation', 'Your Turn'] },
  });

  if (active) {
    throw new AppError(
      `Token ${formatToken(active.tokenNumber)} is currently "${active.queueStatus}". Complete or skip it before calling the next patient.`,
      409
    );
  }

  const called = await promoteNextWaitingPatient(doctor, queueDate);
  if (!called) {
    throw new AppError('No waiting patients left in the queue.', 404);
  }

  const snapshot = await broadcastQueueState(doctor._id, queueDate);
  return { called, snapshot };
}

async function startConsultation(doctorObjectId, queueDate, appointmentId = null) {
  const doctor = await Doctor.findById(doctorObjectId);
  if (!doctor) throw new AppError('Doctor not found', 404);

  const alreadyIn = await Appointment.findOne({
    doctorId: doctor._id,
    appointmentDate: queueDate,
    queueStatus: 'In Consultation',
  });
  if (alreadyIn) {
    throw new AppError(
      `Token ${formatToken(alreadyIn.tokenNumber)} is already in consultation.`,
      409
    );
  }

  let apt = null;
  if (appointmentId) {
    apt = await Appointment.findOne({
      appointmentId,
      doctorId: doctor._id,
      appointmentDate: queueDate,
      queueStatus: { $in: ['Your Turn', 'Waiting'] },
    }).populate('patientId', 'fullName email phone');
  } else {
    apt = await Appointment.findOne({
      doctorId: doctor._id,
      appointmentDate: queueDate,
      queueStatus: 'Your Turn',
    }).populate('patientId', 'fullName email phone');
  }

  if (!apt) {
    throw new AppError('No eligible patient found to start consultation. Call the next patient first.', 404);
  }

  apt.queueStatus = 'In Consultation';
  if (!apt.calledAt) apt.calledAt = new Date();
  apt.consultationStartedAt = new Date();
  await apt.save();

  if (apt.patientId) {
    await createAndEmitNotification({
      userId: apt.patientId._id,
      title: `Consultation Started — Token ${formatToken(apt.tokenNumber)}`,
      message: `Your consultation with ${doctor.name} is now in progress.`,
      type: 'queue',
      appointmentId: apt.appointmentId,
    });
  }

  const snapshot = await broadcastQueueState(doctor._id, queueDate);
  return { appointment: apt, snapshot };
}

async function completeConsultation(doctorObjectId, queueDate, appointmentId = null) {
  const doctor = await Doctor.findById(doctorObjectId);
  if (!doctor) throw new AppError('Doctor not found', 404);

  const query = {
    doctorId: doctor._id,
    appointmentDate: queueDate,
    queueStatus: { $in: ['In Consultation', 'Your Turn'] },
  };
  if (appointmentId) query.appointmentId = appointmentId;

  const apt = await Appointment.findOne(query).populate('patientId', 'fullName email phone');
  if (!apt) {
    throw new AppError('No active consultation found to complete.', 404);
  }

  apt.queueStatus = 'Completed';
  apt.consultationCompletedAt = new Date();
  await apt.save();

  if (apt.patientId) {
    await createAndEmitNotification({
      userId: apt.patientId._id,
      title: `Consultation Completed — Token ${formatToken(apt.tokenNumber)}`,
      message: `Thank you for visiting ${doctor.name}. We wish you good health!`,
      type: 'completed',
      appointmentId: apt.appointmentId,
    });
  }

  // Automatically advance queue to the next eligible waiting patient
  const nextCalled = await promoteNextWaitingPatient(doctor, queueDate);
  const snapshot = await broadcastQueueState(doctor._id, queueDate);

  return { completed: apt, nextCalled, snapshot };
}

async function skipPatient(doctorObjectId, queueDate, appointmentId, reason) {
  const doctor = await Doctor.findById(doctorObjectId);
  if (!doctor) throw new AppError('Doctor not found', 404);

  const apt = await Appointment.findOne({
    appointmentId,
    doctorId: doctor._id,
    appointmentDate: queueDate,
    queueStatus: { $in: ['Waiting', 'Your Turn', 'In Consultation'] },
  }).populate('patientId', 'fullName email phone');

  if (!apt) {
    throw new AppError('Eligible appointment not found to skip.', 404);
  }

  const wasActive = ['Your Turn', 'In Consultation'].includes(apt.queueStatus);

  apt.queueStatus = 'Skipped';
  apt.skipReason = reason || 'Patient not present when called';
  apt.skippedAt = new Date();
  await apt.save();

  if (apt.patientId) {
    await createAndEmitNotification({
      userId: apt.patientId._id,
      title: `Token ${formatToken(apt.tokenNumber)} Skipped`,
      message: `Your token was skipped by ${doctor.name}. Reason: ${apt.skipReason}. Please contact the reception desk.`,
      type: 'skipped',
      appointmentId: apt.appointmentId,
    });
  }

  let nextCalled = null;
  if (wasActive) {
    nextCalled = await promoteNextWaitingPatient(doctor, queueDate);
  }

  const snapshot = await broadcastQueueState(doctor._id, queueDate);
  return { skipped: apt, nextCalled, snapshot };
}

async function recallSkippedPatient(doctorObjectId, queueDate, appointmentId) {
  const doctor = await Doctor.findById(doctorObjectId);
  if (!doctor) throw new AppError('Doctor not found', 404);

  const apt = await Appointment.findOne({
    appointmentId,
    doctorId: doctor._id,
    appointmentDate: queueDate,
    queueStatus: 'Skipped',
  }).populate('patientId', 'fullName email phone');

  if (!apt) {
    throw new AppError('Skipped appointment not found.', 404);
  }

  apt.queueStatus = 'Waiting';
  apt.skipReason = '';
  apt.skippedAt = undefined;
  await apt.save();

  if (apt.patientId) {
    await createAndEmitNotification({
      userId: apt.patientId._id,
      title: `Token ${formatToken(apt.tokenNumber)} Re-added to Queue`,
      message: `${doctor.name} has placed your token back in the waiting queue.`,
      type: 'queue',
      appointmentId: apt.appointmentId,
    });
  }

  const snapshot = await broadcastQueueState(doctor._id, queueDate);
  return { recalled: apt, snapshot };
}

module.exports = {
  generateNextToken,
  createAndEmitNotification,
  computePatientMetrics,
  getQueueSnapshot,
  broadcastQueueState,
  callNextPatient,
  startConsultation,
  completeConsultation,
  skipPatient,
  recallSkippedPatient,
};
