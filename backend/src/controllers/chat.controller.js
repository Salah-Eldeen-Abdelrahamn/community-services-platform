const { Op } = require('sequelize');
const { HelpRequest, Message, Report } = require('../models');
const ai = require('../services/ai.service');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const { requireFields, parseId } = require('../utils/validate');

/** Chat is only for the two sides of an ACCEPTED request (admin can read for moderation). */
async function loadChatRequest(req, { write }) {
  const id = parseId(req.params.request_id, 'request_id');
  const r = await HelpRequest.findByPk(id);
  if (!r) throw new AppError('الطلب غير موجود', 404);

  const isParticipant = r.needy_id === req.user.user_id || r.volunteer_id === req.user.user_id;
  const adminRead = req.user.role === 'admin' && !write;
  if (!isParticipant && !adminRead) throw new AppError('مش مسموحلك تدخل الشات ده', 403);

  if (!['accepted', 'completed'].includes(r.status)) {
    throw new AppError('الشات بيتفتح بعد قبول الطلب بس', 403);
  }
  if (write && r.status !== 'accepted') throw new AppError('الطلب اكتمل، الشات اتقفل', 403);
  return r;
}

// POST /requests/:request_id/messages
exports.send = catchAsync(async (req, res) => {
  const request = await loadChatRequest(req, { write: true });
  requireFields(req.body, ['content']);
  const content = String(req.body.content).trim();
  if (content.length > 1000) throw new AppError('الرسالة طويلة جداً (الحد 1000 حرف)', 400);

  const safe = ai.checkText(content).is_safe;
  const msg = await Message.create({
    request_id: request.request_id,
    sender_id: req.user.user_id,
    content,
    is_flagged: !safe,
  });

  if (!safe) {
    await Report.create({
      request_id: request.request_id,
      reported_user_id: req.user.user_id,
      reason: `رسالة مشبوهة تم تعليمها تلقائياً (message_id=${msg.message_id})`,
      is_auto: true,
    });
  }

  res.status(201).json({
    status: 'success',
    data: {
      message_id: msg.message_id,
      sender_id: msg.sender_id,
      content: msg.content,
      sent_at: msg.createdAt,
    },
  });
});

// GET /requests/:request_id/messages?after_id=   (front-end polls this every few seconds)
exports.list = catchAsync(async (req, res) => {
  const request = await loadChatRequest(req, { write: false });
  const where = { request_id: request.request_id };
  if (req.query.after_id !== undefined) where.message_id = { [Op.gt]: parseId(req.query.after_id, 'after_id') };

  const rows = await Message.findAll({ where, order: [['message_id', 'ASC']], limit: 500 });
  res.json({
    status: 'success',
    count: rows.length,
    data: rows.map((m) => ({
      message_id: m.message_id,
      sender_id: m.sender_id,
      content: m.content,
      sent_at: m.createdAt,
    })),
  });
});
