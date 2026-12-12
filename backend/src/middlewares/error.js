const config = require('../config/env');

exports.notFound = (req, res) =>
  res.status(404).json({ status: 'error', message: `المسار غير موجود: ${req.method} ${req.originalUrl}` });

// eslint-disable-next-line no-unused-vars
exports.errorHandler = (err, req, res, next) => {
  let status = err.statusCode || 500;
  let message = err.message;

  if (err.name === 'SequelizeUniqueConstraintError') {
    status = 409;
    message = 'القيمة دي موجودة بالفعل';
  } else if (err.name === 'SequelizeValidationError') {
    status = 400;
    message = err.errors.map((e) => e.message).join(', ');
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Token غير صالح أو منتهي، سجّل دخول من جديد';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'صيغة JSON غير صالحة';
  }

  if (status >= 500) {
    console.error(err);
    if (config.env === 'production') message = 'حصل خطأ في السيرفر';
  }

  res.status(status).json({ status: 'error', message });
};
