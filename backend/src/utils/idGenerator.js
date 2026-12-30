const crypto = require('crypto');

function makeId(prefix) {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  const ts = Date.now().toString(36).toUpperCase().slice(-4);
  return `${prefix}-${ts}${rand}`;
}

function formatToken(num) {
  return `#${String(num).padStart(3, '0')}`;
}

module.exports = { makeId, formatToken };
