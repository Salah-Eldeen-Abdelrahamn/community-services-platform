const AppError = require('./AppError');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requireFields(body, fields) {
  const missing = fields.filter(
    (f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === ''
  );
  if (missing.length) throw new AppError(`بيانات ناقصة: ${missing.join(', ')}`, 400);
}

function parseId(value, name = 'id') {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new AppError(`${name} غير صالح`, 400);
  return n;
}

function validateCoords(lat, lng) {
  const la = Number(lat);
  const lo = Number(lng);
  if (Number.isNaN(la) || Number.isNaN(lo) || la < -90 || la > 90 || lo < -180 || lo > 180) {
    throw new AppError('إحداثيات الموقع غير صالحة', 400);
  }
}

function validateEmail(email) {
  if (!EMAIL_RE.test(String(email))) throw new AppError('البريد الإلكتروني غير صالح', 400);
}

function validatePassword(password) {
  if (String(password).length < 8) throw new AppError('كلمة المرور لازم تكون 8 حروف على الأقل', 400);
}

module.exports = { requireFields, parseId, validateCoords, validateEmail, validatePassword };
