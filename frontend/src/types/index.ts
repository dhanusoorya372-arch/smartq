export type UserRole = 'patient' | 'doctor' | 'admin';

export type QueueStatus =
  | 'Waiting'
  | 'Your Turn'
  | 'In Consultation'
  | 'Completed'
  | 'Skipped'
  | 'Cancelled';

export interface User {
  _id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  appointmentCount?: number;
  completedVisits?: number;
}

export interface Department {
  _id: string;
  departmentId: string;
  departmentName: string;
  description: string;
  icon: string;
  floor: string;
  isActive: boolean;
  doctorCount?: number;
}

export interface DoctorAvailability {
  days: string[];
  startTime: string;
  endTime: string;
  breakStart: string;
  breakEnd: string;
  maxPatientsPerDay: number;
  isAvailableToday: boolean;
}

export interface Doctor {
  _id: string;
  doctorId: string;
  userId?: string;
  name: string;
  email?: string;
  specialization: string;
  qualification: string;
  experienceYears: number;
  departmentId: Department | string;
  consultationDuration: number;
  availability: DoctorAvailability;
  consultationFee: number;
  roomNumber: string;
  avatar: string;
  bio: string;
  status: 'active' | 'inactive' | 'on-leave';
  todayActiveCount?: number;
}

export interface TimeSlotItem {
  time: string;
  available: boolean;
  status: 'available' | 'booked' | 'past';
}

export interface Appointment {
  _id: string;
  appointmentId: string;
  patientId?: User | string;
  doctorId: Doctor | string;
  departmentId: Department | string;
  appointmentDate: string;
  timeSlot: string;
  tokenNumber: number;
  tokenLabel: string;
  queueStatus: QueueStatus;
  consultationFee: number;
  reason?: string;
  skipReason?: string;
  cancellationReason?: string;
  qrCodeDataUrl?: string;
  calledAt?: string;
  consultationStartedAt?: string;
  consultationCompletedAt?: string;
  skippedAt?: string;
  cancelledAt?: string;
  createdAt: string;
  patientsAhead?: number;
  estimatedWaitMinutes?: number;
  currentToken?: number;
  currentTokenLabel?: string;
}

export interface QueueAppointmentItem {
  _id: string;
  appointmentId: string;
  tokenNumber: number;
  tokenLabel: string;
  timeSlot: string;
  queueStatus: QueueStatus;
  reason?: string;
  skipReason?: string;
  cancellationReason?: string;
  consultationFee: number;
  calledAt?: string;
  consultationStartedAt?: string;
  consultationCompletedAt?: string;
  patientsAhead: number;
  estimatedWaitMinutes: number;
  patient: {
    _id: string;
    userId: string;
    fullName: string;
    email: string;
    phone: string;
  } | null;
}

export interface QueueSnapshot {
  queueId: string;
  doctor: {
    _id: string;
    doctorId: string;
    name: string;
    specialization: string;
    departmentName: string;
    floor: string;
    roomNumber: string;
    consultationDuration: number;
    isAvailableToday: boolean;
    status: string;
    avatar: string;
  };
  queueDate: string;
  currentToken: number;
  currentTokenLabel: string;
  nextToken: number;
  nextTokenLabel: string;
  activeStatus: string;
  waitingPatients: number;
  completedPatients: number;
  skippedPatients: number;
  cancelledPatients: number;
  totalAppointments: number;
  queueStatus: 'Idle' | 'Active' | 'Paused' | 'In Consultation' | 'Completed';
  estimatedWaitForNewPatient: number;
  lastUpdatedAt: string;
  waitingTokens: Array<{
    tokenNumber: number;
    tokenLabel: string;
    timeSlot: string;
    queueStatus: QueueStatus;
    estimatedWaitMinutes: number;
  }>;
  appointments?: QueueAppointmentItem[];
}

export interface TrackedTokenData {
  appointmentId: string;
  tokenNumber: number;
  tokenLabel: string;
  appointmentDate: string;
  timeSlot: string;
  queueStatus: QueueStatus;
  skipReason?: string;
  cancellationReason?: string;
  patientsAhead: number;
  estimatedWaitMinutes: number;
  currentToken: number;
  currentTokenLabel: string;
  nextToken: number;
  nextTokenLabel: string;
  waitingPatients: number;
  completedPatients: number;
  activeStatus: string;
  queueStatusSummary: string;
  doctor: QueueSnapshot['doctor'];
  waitingTokens: QueueSnapshot['waitingTokens'];
  lastUpdatedAt: string;
}

export interface AppNotification {
  _id: string;
  notificationId: string;
  title: string;
  message: string;
  type: string;
  appointmentId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdminOverview {
  totalPatients: number;
  totalDoctors: number;
  activeDoctors: number;
  totalAppointments: number;
  todayAppointments: number;
  currentlyWaiting: number;
  completedConsultations: number;
  todayCompleted: number;
  cancelledAppointments: number;
  date: string;
}

export interface AdminReport {
  period: 'daily' | 'weekly' | 'monthly';
  range: { start: string; end: string };
  summary: {
    total: number;
    completed: number;
    waiting: number;
    skipped: number;
    cancelled: number;
    revenue: number;
    projectedRevenue: number;
  };
  byDate: Array<{ date: string; total: number; completed: number; cancelled: number; revenue: number }>;
  byDepartment: Array<{ department: string; total: number; completed: number; cancelled: number; revenue: number }>;
  byDoctor: Array<{ doctor: string; specialization: string; total: number; completed: number; skipped: number; cancelled: number }>;
}
