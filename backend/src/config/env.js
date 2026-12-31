const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isDev: (process.env.NODE_ENV || 'development') !== 'production',
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/smartq',
  allowInMemoryFallback: String(process.env.ALLOW_IN_MEMORY_FALLBACK || 'false').toLowerCase() === 'true',
  useInMemoryDb: String(process.env.USE_IN_MEMORY_DB || 'false').toLowerCase() === 'true',
  jwtSecret: process.env.JWT_SECRET || 'smartq-fallback-dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cancellationMinMinutesBefore: parseInt(process.env.CANCELLATION_MIN_MINUTES_BEFORE || '60', 10),
  defaultConsultationDuration: parseInt(process.env.DEFAULT_CONSULTATION_DURATION || '10', 10),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'SmartQ Hospital <smartqmanag@gmail.com>',
  },
  brevo: {
    apiKey: process.env.BREVO_API_KEY || '',
    senderEmail: process.env.BREVO_SENDER_EMAIL || 'smartqmanag@gmail.com',
    senderName: process.env.BREVO_SENDER_NAME || 'SmartQ Hospital',
  },
  vapid: {
    publicKey: process.env.VAPID_PUBLIC_KEY || '',
    privateKey: process.env.VAPID_PRIVATE_KEY || '',
    subject: process.env.VAPID_SUBJECT || 'mailto:smartqmanag@gmail.com',
  },
};

module.exports = env;
