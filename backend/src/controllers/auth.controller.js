const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { User } = require('../models');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const { requireFields, validateEmail, validatePassword, validateCoords } = require('../utils/validate');

const signToken = (user) =>
  jwt.sign({ user_id: user.user_id, role: user.role }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });

// POST /auth/register
exports.register = catchAsync(async (req, res) => {
  const { full_name, email, password, phone, role, city, latitude, longitude, skills } = req.body;
  requireFields(req.body, ['full_name', 'email', 'password', 'role']);
  validateEmail(email);
  validatePassword(password);

  if (!['needy', 'volunteer'].includes(role)) {
    throw new AppError('role لازم يكون needy (ذو احتياج) أو volunteer (متطوع)', 400);
  }
  if (role === 'volunteer' && skills !== undefined && !Array.isArray(skills)) {
    throw new AppError('skills لازم تكون Array', 400);
  }
  if (latitude !== undefined && longitude !== undefined) validateCoords(latitude, longitude);

  const normalizedEmail = String(email).trim().toLowerCase();
  const exists = await User.findOne({ where: { email: normalizedEmail } });
  if (exists) throw new AppError('البريد الإلكتروني مسجل بالفعل', 409);

  const user = await User.create({
    full_name: String(full_name).trim(),
    email: normalizedEmail,
    password_hash: await bcrypt.hash(String(password), config.bcryptRounds),
    phone,
    role,
    city,
    latitude: latitude ?? null,
    longitude: longitude ?? null,
    skills: role === 'volunteer' ? skills || [] : [],
  });

  res.status(201).json({
    status: 'success',
    message: 'تم إنشاء الحساب بنجاح',
    data: {
      user_id: user.user_id,
      full_name: user.full_name,
      role: user.role,
      token: signToken(user),
    },
  });
});

// POST /auth/login
exports.login = catchAsync(async (req, res) => {
  requireFields(req.body, ['email', 'password']);
  const user = await User.findOne({ where: { email: String(req.body.email).trim().toLowerCase() } });
  const ok = user && (await bcrypt.compare(String(req.body.password), user.password_hash));
  if (!ok) throw new AppError('البريد الإلكتروني أو كلمة المرور غير صحيحة', 401);
  if (user.is_banned) throw new AppError('تم حظر هذا الحساب', 403);

  res.status(200).json({
    status: 'success',
    data: {
      user_id: user.user_id,
      full_name: user.full_name,
      role: user.role,
      token: signToken(user),
    },
  });
});

// GET /users/me
exports.getMe = catchAsync(async (req, res) => {
  res.json({ status: 'success', data: req.user.toSafeJSON() });
});

// PUT /users/me
exports.updateMe = catchAsync(async (req, res) => {
  const { full_name, phone, city, latitude, longitude, skills } = req.body;
  if (latitude !== undefined || longitude !== undefined) validateCoords(latitude, longitude);
  if (skills !== undefined && !Array.isArray(skills)) throw new AppError('skills لازم تكون Array', 400);

  const updates = {};
  if (full_name !== undefined) updates.full_name = String(full_name).trim();
  if (phone !== undefined) updates.phone = phone;
  if (city !== undefined) updates.city = city;
  if (latitude !== undefined) updates.latitude = latitude;
  if (longitude !== undefined) updates.longitude = longitude;
  if (skills !== undefined && req.user.role === 'volunteer') updates.skills = skills;

  await req.user.update(updates);
  res.json({ status: 'success', message: 'تم تحديث البيانات', data: req.user.toSafeJSON() });
});
