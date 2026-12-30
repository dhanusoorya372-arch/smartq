const User = require('../models/User');
const Department = require('../models/Department');
const Doctor = require('../models/Doctor');

function makeDoctorAvatar(initials, bg1, bg2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="240" height="240" rx="28" fill="url(#g)"/>
    <circle cx="120" cy="88" r="38" fill="#ffffff" fill-opacity="0.92"/>
    <path d="M54 204c0-36 30-58 66-58s66 22 66 58v36H54v-36z" fill="#ffffff" fill-opacity="0.92"/>
    <path d="M108 148h24l-12 28z" fill="${bg1}" fill-opacity="0.28"/>
    <text x="120" y="98" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="700" fill="${bg1}">${initials}</text>
    <circle cx="188" cy="188" r="22" fill="#16A34A"/>
    <rect x="184" y="177" width="8" height="22" rx="2" fill="#fff"/>
    <rect x="177" y="184" width="22" height="8" rx="2" fill="#fff"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const DEPARTMENTS_SEED = [
  {
    departmentName: 'Cardiology',
    description: 'Comprehensive heart and vascular care including ECG, echocardiography, and preventive cardiology.',
    icon: 'HeartPulse',
    floor: '2nd Floor, Wing A',
  },
  {
    departmentName: 'Neurology',
    description: 'Diagnosis and management of brain, spine, nerve disorders, migraines, and stroke recovery.',
    icon: 'Brain',
    floor: '3rd Floor, Wing B',
  },
  {
    departmentName: 'Pediatrics',
    description: 'Dedicated healthcare for infants, children, and adolescents including vaccinations and growth checks.',
    icon: 'Baby',
    floor: '1st Floor, Wing A',
  },
  {
    departmentName: 'Orthopedics',
    description: 'Bone, joint, sports injury, fracture care, and spine rehabilitation specialists.',
    icon: 'Bone',
    floor: '2nd Floor, Wing B',
  },
  {
    departmentName: 'Dermatology',
    description: 'Expert skin, hair, and nail consultations with clinical and allergy care treatments.',
    icon: 'Sparkles',
    floor: '1st Floor, Wing C',
  },
  {
    departmentName: 'General Medicine',
    description: 'Primary care, fever & infection management, diabetes, hypertension, and routine health checkups.',
    icon: 'Stethoscope',
    floor: 'Ground Floor, Wing A',
  },
];

const DOCTORS_SEED = [
  {
    name: 'Dr. Arjun Mehta',
    email: 'arjun.mehta@smartq.hospital',
    phone: '9876543201',
    specialization: 'Interventional Cardiologist',
    qualification: 'MBBS, MD, DM (Cardiology)',
    experienceYears: 14,
    departmentName: 'Cardiology',
    consultationDuration: 15,
    consultationFee: 800,
    roomNumber: 'Room 201',
    avatar: makeDoctorAvatar('AM', '#0B63CE', '#1D4ED8'),
    bio: 'Senior cardiologist specializing in preventive heart care, arrhythmias, and hypertension management.',
    availability: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      startTime: '09:00',
      endTime: '22:00',
      breakStart: '13:00',
      breakEnd: '14:00',
      maxPatientsPerDay: 40,
      isAvailableToday: true,
    },
  },
  {
    name: 'Dr. Priya Nair',
    email: 'priya.nair@smartq.hospital',
    phone: '9876543202',
    specialization: 'Neurologist',
    qualification: 'MBBS, MD, DM (Neurology)',
    experienceYears: 11,
    departmentName: 'Neurology',
    consultationDuration: 15,
    consultationFee: 900,
    roomNumber: 'Room 304',
    avatar: makeDoctorAvatar('PN', '#0284C7', '#0369A1'),
    bio: 'Focused on headache disorders, epilepsy care, neuropathy, and compassionate patient follow-ups.',
    availability: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      startTime: '09:00',
      endTime: '22:00',
      breakStart: '13:00',
      breakEnd: '14:00',
      maxPatientsPerDay: 35,
      isAvailableToday: true,
    },
  },
  {
    name: 'Dr. Kavya Sharma',
    email: 'kavya.sharma@smartq.hospital',
    phone: '9876543203',
    specialization: 'Pediatrician',
    qualification: 'MBBS, MD (Pediatrics)',
    experienceYears: 9,
    departmentName: 'Pediatrics',
    consultationDuration: 10,
    consultationFee: 600,
    roomNumber: 'Room 108',
    avatar: makeDoctorAvatar('KS', '#0D9488', '#0F766E'),
    bio: 'Friendly child specialist providing immunization guidance, nutrition counseling, and newborn care.',
    availability: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      startTime: '09:00',
      endTime: '22:00',
      breakStart: '13:00',
      breakEnd: '14:00',
      maxPatientsPerDay: 50,
      isAvailableToday: true,
    },
  },
  {
    name: 'Dr. Rohan Kulkarni',
    email: 'rohan.kulkarni@smartq.hospital',
    phone: '9876543204',
    specialization: 'Orthopedic Surgeon',
    qualification: 'MBBS, MS (Orthopedics)',
    experienceYears: 12,
    departmentName: 'Orthopedics',
    consultationDuration: 15,
    consultationFee: 750,
    roomNumber: 'Room 212',
    avatar: makeDoctorAvatar('RK', '#1E40AF', '#1E3A8A'),
    bio: 'Specialist in sports injuries, joint pain management, and minimally invasive orthopedic care.',
    availability: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      startTime: '09:00',
      endTime: '22:00',
      breakStart: '13:00',
      breakEnd: '14:00',
      maxPatientsPerDay: 35,
      isAvailableToday: true,
    },
  },
  {
    name: 'Dr. Sneha Iyer',
    email: 'sneha.iyer@smartq.hospital',
    phone: '9876543205',
    specialization: 'Clinical Dermatologist',
    qualification: 'MBBS, MD (Dermatology)',
    experienceYears: 8,
    departmentName: 'Dermatology',
    consultationDuration: 10,
    consultationFee: 650,
    roomNumber: 'Room 116',
    avatar: makeDoctorAvatar('SI', '#2563EB', '#0284C7'),
    bio: 'Evidence-based care for eczema, acne, skin allergies, and preventive dermatological screenings.',
    availability: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      startTime: '09:00',
      endTime: '22:00',
      breakStart: '13:00',
      breakEnd: '14:00',
      maxPatientsPerDay: 45,
      isAvailableToday: true,
    },
  },
  {
    name: 'Dr. Vikram Rao',
    email: 'vikram.rao@smartq.hospital',
    phone: '9876543206',
    specialization: 'General Physician',
    qualification: 'MBBS, MD (Internal Medicine)',
    experienceYears: 16,
    departmentName: 'General Medicine',
    consultationDuration: 10,
    consultationFee: 500,
    roomNumber: 'Room 102',
    avatar: makeDoctorAvatar('VR', '#0B63CE', '#0D9488'),
    bio: 'Experienced internal medicine physician focused on holistic family care, diabetes, and preventive health.',
    availability: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      startTime: '09:00',
      endTime: '22:00',
      breakStart: '13:00',
      breakEnd: '14:00',
      maxPatientsPerDay: 60,
      isAvailableToday: true,
    },
  },
];

async function seedDatabase() {
  // 1. Admin account
  const adminEmail = 'admin@smartq.hospital';
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      fullName: 'SmartQ Administrator',
      email: adminEmail,
      phone: '9999990001',
      password: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',
      role: 'admin',
    });
    console.log('[Seed] Created admin account:', adminEmail);
  }

  // 2. Demo patient account (for easy testing)
  const patientEmail = 'patient@smartq.hospital';
  let demoPatient = await User.findOne({ email: patientEmail });
  if (!demoPatient) {
    demoPatient = await User.create({
      fullName: 'Aarav Patel',
      email: patientEmail,
      phone: '9876501234',
      password: process.env.SEED_PATIENT_PASSWORD || 'Patient@123',
      role: 'patient',
    });
    console.log('[Seed] Created demo patient account:', patientEmail);
  }

  // 3. Departments
  const deptMap = new Map();
  for (const deptData of DEPARTMENTS_SEED) {
    let dept = await Department.findOne({ departmentName: deptData.departmentName });
    if (!dept) {
      dept = await Department.create(deptData);
      console.log('[Seed] Created department:', dept.departmentName);
    }
    deptMap.set(dept.departmentName, dept);
  }

  // 4. Doctors (+ corresponding doctor login accounts)
  for (const docData of DOCTORS_SEED) {
    let user = await User.findOne({ email: docData.email });
    if (!user) {
      user = await User.create({
        fullName: docData.name,
        email: docData.email,
        phone: docData.phone,
        password: process.env.SEED_DOCTOR_PASSWORD || 'Doctor@123',
        role: 'doctor',
      });
    }

    const existingDoc = await Doctor.findOne({ email: docData.email });
    if (!existingDoc) {
      const dept = deptMap.get(docData.departmentName);
      await Doctor.create({
        userId: user._id,
        name: docData.name,
        email: docData.email,
        specialization: docData.specialization,
        qualification: docData.qualification,
        experienceYears: docData.experienceYears,
        departmentId: dept._id,
        consultationDuration: docData.consultationDuration,
        consultationFee: docData.consultationFee,
        roomNumber: docData.roomNumber,
        avatar: docData.avatar,
        bio: docData.bio,
        availability: docData.availability,
        status: 'active',
      });
      console.log('[Seed] Created doctor:', docData.name);
    }
  }
}

async function seedDatabaseIfEmpty() {
  const deptCount = await Department.countDocuments();
  const docCount = await Doctor.countDocuments();
  const adminCount = await User.countDocuments({ role: 'admin' });
  if (deptCount === 0 || docCount === 0 || adminCount === 0) {
    await seedDatabase();
  }
}

module.exports = { seedDatabase, seedDatabaseIfEmpty };
