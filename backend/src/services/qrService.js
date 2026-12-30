const QRCode = require('qrcode');

async function generateTokenQR({ appointmentId, tokenNumber, doctorName, appointmentDate, timeSlot }) {
  const payload = JSON.stringify({
    app: 'SmartQ',
    appointmentId,
    tokenNumber,
    doctorName,
    appointmentDate,
    timeSlot,
  });

  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 240,
    color: {
      dark: '#0B4F8A',
      light: '#FFFFFF',
    },
  });
}

module.exports = { generateTokenQR };
