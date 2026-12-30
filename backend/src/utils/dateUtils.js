const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function getTodayDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isValidDateString(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function getDayNameFromDateString(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return DAY_NAMES[new Date(y, m - 1, d).getDay()];
}

function isPastDate(dateStr) {
  return dateStr < getTodayDateString();
}

function parseTimeToMinutes(timeStr) {
  const [hh, mm] = String(timeStr).split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
  return hh * 60 + mm;
}

function formatMinutesToTime(totalMinutes) {
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function generateTimeSlots({ startTime = '09:00', endTime = '17:00', breakStart = '13:00', breakEnd = '14:00', duration = 15 }) {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  const bStart = breakStart ? parseTimeToMinutes(breakStart) : null;
  const bEnd = breakEnd ? parseTimeToMinutes(breakEnd) : null;
  const step = Math.max(5, Math.min(120, Number(duration) || 15));

  if (start === null || end === null || start >= end) return [];

  const slots = [];
  for (let t = start; t + step <= end; t += step) {
    const slotEnd = t + step;
    if (bStart !== null && bEnd !== null && t < bEnd && slotEnd > bStart) {
      continue;
    }
    slots.push(formatMinutesToTime(t));
  }
  return slots;
}

function getSlotDateTime(dateStr, timeStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

function getDateRangeFromPeriod(period = 'daily') {
  const now = new Date();
  const end = getTodayDateString(now);
  const startDate = new Date(now);
  if (period === 'weekly') {
    startDate.setDate(startDate.getDate() - 6);
  } else if (period === 'monthly') {
    startDate.setDate(startDate.getDate() - 29);
  }
  const start = getTodayDateString(startDate);
  return { start, end };
}

module.exports = {
  DAY_NAMES,
  getTodayDateString,
  isValidDateString,
  getDayNameFromDateString,
  isPastDate,
  parseTimeToMinutes,
  formatMinutesToTime,
  generateTimeSlots,
  getSlotDateTime,
  getDateRangeFromPeriod,
};
