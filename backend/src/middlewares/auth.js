const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { User } = require('../models');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

/** Requires a valid JWT: Authorization: Bearer <token> */
exports.protect = catchAsync(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) throw new AppError('لازم تسجل دخول الأول (Token مفقود)', 401);

  const decoded = jwt.verify(token, config.jwt.secret);
  const user = await User.findByPk(decoded.user_id);
  if (!user) throw new AppError('المستخدم غير موجود', 401);
  if (user.is_banned) throw new AppError('تم حظر هذا الحساب', 403);

  req.user = user;
  next();
});

/** Role-based access: restrictTo('volunteer'), restrictTo('needy','admin') ... */
exports.restrictTo = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(new AppError('مش مسموحلك تنفذ العملية دي', 403));
  }
  next();
};
