const { Op } = require('sequelize');
const config = require('../config/env');
const { sequelize, User, HelpRequest, Report } = require('../models');
const ai = require('../services/ai.service');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const { toNum, distanceKm } = require('../utils/geo');
const { requireFields, parseId, validateCoords } = require('../utils/validate');

const URGENCY_RANK = { عاجل: 0, متوسط: 1, عادي: 2 };

const summary = (r) => ({
  request_id: r.request_id,
  title: r.title,
  category: r.category,
  urgency_level: r.urgency_level,
  status: r.status,
  created_at: r.createdAt,
});

const shorten = (text, n = 100) => (text.length > n ? `${text.slice(0, n)}...` : text);

// POST /requests  (needy)
exports.create = catchAsync(async (req, res) => {
  requireFields(req.body, ['title', 'description']);
  const title = String(req.body.title).trim();
  const description = String(req.body.description).trim();
  if (title.length < 3 || title.length > 200) throw new AppError('العنوان من 3 إلى 200 حرف', 400);
  if (description.length < 5) throw new AppError('الوصف قصير جداً', 400);

  const latitude = req.body.latitude ?? req.user.latitude;
  const longitude = req.body.longitude ?? req.user.longitude;
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) {
    throw new AppError('لازم تبعت latitude و longitude أو تحدد موقعك في الحساب', 400);
  }
  validateCoords(latitude, longitude);

  // AI: category + urgency + safety (falls back locally if AI is down)
  const analysis = await ai.analyzeRequest({ title, description });
  const flagged = !analysis.is_safe;

  const request = await HelpRequest.create({
    needy_id: req.user.user_id,
    title,
    description,
    latitude,
    longitude,
    category: analysis.category,
    urgency_level: analysis.urgency_level,
    ai_confidence: analysis.confidence_score,
    status: flagged ? 'flagged' : 'pending',
  });

  if (flagged) {
    await Report.create({
      request_id: request.request_id,
      reported_user_id: req.user.user_id,
      reason: 'تم تعليم الطلب تلقائياً بواسطة فحص الأمان (محتوى مشبوه)',
      is_auto: true,
    });
  }

  res.status(201).json({
    status: 'success',
    ...(flagged && { message: 'تم استلام الطلب وهو تحت مراجعة الأدمن قبل ظهوره للمتطوعين' }),
    data: summary(request),
  });
});

// GET /requests?category=&urgency=&max_distance=&lat=&lng=  (volunteer)
exports.listAvailable = catchAsync(async (req, res) => {
  const { category, urgency, max_distance } = req.query;
  const where = { status: 'pending' };
  if (category) where.category = { [Op.like]: `%${category}%` };
  if (urgency) where.urgency_level = urgency;

  const originLat = req.query.lat !== undefined ? toNum(req.query.lat) : toNum(req.user.latitude);
  const originLng = req.query.lng !== undefined ? toNum(req.query.lng) : toNum(req.user.longitude);
  const maxDistance = max_distance !== undefined ? toNum(max_distance) : null;
  if (max_distance !== undefined && maxDistance === null) throw new AppError('max_distance لازم يكون رقم', 400);
  if (maxDistance !== null && (originLat === null || originLng === null)) {
    throw new AppError('حدد موقعك (في الحساب أو lat/lng) عشان فلتر المسافة يشتغل', 400);
  }

  const rows = await HelpRequest.findAll({
    where,
    include: [{ model: User, as: 'needy', attributes: ['user_id', 'full_name'] }],
    order: [['createdAt', 'DESC']],
    limit: 200,
  });

  let items = rows.map((r) => ({
    request_id: r.request_id,
    title: r.title,
    description: shorten(r.description),
    category: r.category,
    urgency_level: r.urgency_level,
    distance_km: distanceKm(originLat, originLng, r.latitude, r.longitude),
    needy_name: r.needy ? r.needy.full_name : null,
    created_at: r.createdAt,
  }));

  if (maxDistance !== null) items = items.filter((i) => i.distance_km !== null && i.distance_km <= maxDistance);

  // most urgent first, then nearest
  items.sort((a, b) => {
    const u = URGENCY_RANK[a.urgency_level] - URGENCY_RANK[b.urgency_level];
    if (u !== 0) return u;
    return (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity);
  });

  res.json({ status: 'success', count: items.length, data: items });
});

// GET /requests/my  (needy: my requests | volunteer: requests I accepted)
exports.myRequests = catchAsync(async (req, res) => {
  const isNeedy = req.user.role === 'needy';
  const where = isNeedy ? { needy_id: req.user.user_id } : { volunteer_id: req.user.user_id };
  if (req.query.status) where.status = req.query.status;

  const rows = await HelpRequest.findAll({
    where,
    include: [
      { model: User, as: 'needy', attributes: ['user_id', 'full_name'] },
      { model: User, as: 'volunteer', attributes: ['user_id', 'full_name', 'rating_avg'] },
    ],
    order: [['createdAt', 'DESC']],
  });

  res.json({
    status: 'success',
    count: rows.length,
    data: rows.map((r) => ({
      ...summary(r),
      description: r.description,
      needy_name: r.needy ? r.needy.full_name : null,
      volunteer: r.volunteer
        ? { user_id: r.volunteer.user_id, full_name: r.volunteer.full_name, rating_avg: Number(r.volunteer.rating_avg) }
        : null,
    })),
  });
});

// GET /requests/:request_id
exports.getOne = catchAsync(async (req, res) => {
  const id = parseId(req.params.request_id, 'request_id');
  const r = await HelpRequest.findByPk(id, {
    include: [
      { model: User, as: 'needy', attributes: ['user_id', 'full_name', 'phone', 'city'] },
      { model: User, as: 'volunteer', attributes: ['user_id', 'full_name', 'phone', 'rating_avg', 'rating_count'] },
    ],
  });
  if (!r) throw new AppError('الطلب غير موجود', 404);

  const me = req.user;
  const isParticipant = r.needy_id === me.user_id || r.volunteer_id === me.user_id;

  // Full view: owner, accepted volunteer, admin
  if (isParticipant || me.role === 'admin') {
    return res.json({
      status: 'success',
      data: {
        ...summary(r),
        description: r.description,
        exact_latitude: Number(r.latitude),
        exact_longitude: Number(r.longitude),
        needy: r.needy && { user_id: r.needy.user_id, full_name: r.needy.full_name, phone: r.needy.phone },
        volunteer: r.volunteer && {
          user_id: r.volunteer.user_id,
          full_name: r.volunteer.full_name,
          phone: r.volunteer.phone,
          rating_avg: Number(r.volunteer.rating_avg),
        },
        accepted_at: r.accepted_at,
        completed_at: r.completed_at,
      },
    });
  }

  // Public view: any volunteer looking at a pending request (NO exact location, NO phone)
  if (me.role === 'volunteer' && r.status === 'pending') {
    return res.json({
      status: 'success',
      data: {
        ...summary(r),
        description: r.description,
        distance_km: distanceKm(me.latitude, me.longitude, r.latitude, r.longitude),
        needy_name: r.needy ? r.needy.full_name : null,
      },
    });
  }

  throw new AppError('مش مسموحلك تشوف الطلب ده', 403);
});

// PUT /requests/:request_id/accept  (volunteer)
exports.accept = catchAsync(async (req, res) => {
  const id = parseId(req.params.request_id, 'request_id');

  // Atomic conditional UPDATE: only ONE volunteer can flip pending -> accepted.
  await HelpRequest.update(
    { volunteer_id: req.user.user_id, status: 'accepted', accepted_at: new Date() },
    { where: { request_id: id, status: 'pending' } }
  );

  // Re-read to know who actually won the race (don't rely on affected-rows count)
  const request = await HelpRequest.findByPk(id);
  if (!request) throw new AppError('الطلب غير موجود', 404);
  if (request.status !== 'accepted' || request.volunteer_id !== req.user.user_id) {
    throw new AppError('الطلب ده لم يعد متاحاً', 409);
  }

  const needy = await User.findByPk(request.needy_id, { attributes: ['phone'] });

  res.json({
    status: 'success',
    message: 'تم قبول الطلب بنجاح، تم تفعيل الشات وإظهار الموقع الدقيق',
    data: {
      request_id: request.request_id,
      status: request.status,
      exact_latitude: Number(request.latitude),
      exact_longitude: Number(request.longitude),
      needy_phone: needy ? needy.phone : null,
    },
  });
});

// PUT /requests/:request_id/complete  (needy owner)
exports.complete = catchAsync(async (req, res) => {
  const id = parseId(req.params.request_id, 'request_id');
  const r = await HelpRequest.findByPk(id);
  if (!r) throw new AppError('الطلب غير موجود', 404);
  if (r.needy_id !== req.user.user_id) throw new AppError('مش مسموحلك', 403);
  if (r.status !== 'accepted') throw new AppError('الطلب لازم يكون مقبول عشان يتم إكماله', 409);

  await sequelize.transaction(async (t) => {
    r.status = 'completed';
    r.completed_at = new Date();
    await r.save({ transaction: t });
    await User.increment('completed_count', { by: 1, where: { user_id: r.volunteer_id }, transaction: t });
  });

  res.json({ status: 'success', message: 'تم إكمال الطلب، تقدر تقيّم المتطوع', data: summary(r) });
});

// PUT /requests/:request_id/cancel  (needy owner)
exports.cancel = catchAsync(async (req, res) => {
  const id = parseId(req.params.request_id, 'request_id');
  const r = await HelpRequest.findByPk(id);
  if (!r) throw new AppError('الطلب غير موجود', 404);
  if (r.needy_id !== req.user.user_id) throw new AppError('مش مسموحلك', 403);
  if (!['pending', 'flagged'].includes(r.status)) throw new AppError('مينفعش تلغي الطلب في حالته دي', 409);

  r.status = 'cancelled';
  await r.save();
  res.json({ status: 'success', message: 'تم إلغاء الطلب', data: summary(r) });
});

// GET /requests/:request_id/matches  (needy owner / admin) -> smart matching
exports.matches = catchAsync(async (req, res) => {
  const id = parseId(req.params.request_id, 'request_id');
  const r = await HelpRequest.findByPk(id);
  if (!r) throw new AppError('الطلب غير موجود', 404);
  if (req.user.role !== 'admin' && r.needy_id !== req.user.user_id) throw new AppError('مش مسموحلك', 403);

  const volunteers = await User.findAll({ where: { role: 'volunteer', is_banned: false } });
  const payload = {
    request_category: r.category,
    request_lat: Number(r.latitude),
    request_lng: Number(r.longitude),
    volunteers: volunteers.map((v) => ({
      user_id: v.user_id,
      skills: v.skills,
      lat: toNum(v.latitude),
      lng: toNum(v.longitude),
      rating: Number(v.rating_avg) || 0,
    })),
  };

  const ids = (await ai.matchVolunteers(payload)).slice(0, config.matchTopN);
  const byId = new Map(volunteers.map((v) => [v.user_id, v]));
  const list = ids
    .filter((vid) => byId.has(vid))
    .map((vid) => {
      const v = byId.get(vid);
      return {
        user_id: v.user_id,
        full_name: v.full_name,
        skills: v.skills,
        rating_avg: Number(v.rating_avg),
        distance_km: distanceKm(r.latitude, r.longitude, v.latitude, v.longitude),
      };
    });

  res.json({ status: 'success', recommended_volunteer_ids: list.map((v) => v.user_id), data: list });
});
