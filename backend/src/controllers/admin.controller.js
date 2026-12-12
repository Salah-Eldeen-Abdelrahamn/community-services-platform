const { Op, fn, col, QueryTypes } = require('sequelize');
const { sequelize, User, HelpRequest, Report } = require('../models');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const { parseId } = require('../utils/validate');

const toMap = (rows, key) => rows.reduce((acc, r) => ({ ...acc, [r[key]]: Number(r.count) }), {});

// GET /admin/stats
exports.stats = catchAsync(async (req, res) => {
  const count = (model, key) =>
    model.findAll({ attributes: [key, [fn('COUNT', col('*')), 'count']], group: [key], raw: true });

  const [usersByRole, requestsByStatus, requestsByCategory, openReports, bannedUsers] = await Promise.all([
    count(User, 'role'),
    count(HelpRequest, 'status'),
    count(HelpRequest, 'category'),
    Report.count({ where: { status: 'open' } }),
    User.count({ where: { is_banned: true } }),
  ]);

  res.json({
    status: 'success',
    data: {
      users_by_role: toMap(usersByRole, 'role'),
      requests_by_status: toMap(requestsByStatus, 'status'),
      requests_by_category: toMap(requestsByCategory, 'category'),
      open_reports: openReports,
      banned_users: bannedUsers,
    },
  });
});

// GET /admin/users?role=&banned=&q=
exports.listUsers = catchAsync(async (req, res) => {
  const where = {};
  if (req.query.role) where.role = req.query.role;
  if (req.query.banned !== undefined) where.is_banned = req.query.banned === 'true';
  if (req.query.q) {
    where[Op.or] = [
      { full_name: { [Op.like]: `%${req.query.q}%` } },
      { email: { [Op.like]: `%${req.query.q}%` } },
    ];
  }
  const users = await User.findAll({ where, order: [['createdAt', 'DESC']], limit: 200 });
  res.json({ status: 'success', count: users.length, data: users.map((u) => u.toSafeJSON()) });
});

async function setBan(req, res, banned) {
  const id = parseId(req.params.user_id, 'user_id');
  const user = await User.findByPk(id);
  if (!user) throw new AppError('المستخدم غير موجود', 404);
  if (user.role === 'admin') throw new AppError('مينفعش تحظر أدمن', 400);
  await user.update({ is_banned: banned });
  res.json({
    status: 'success',
    message: banned ? 'تم حظر الحساب' : 'تم فك الحظر',
    data: { user_id: user.user_id, is_banned: user.is_banned },
  });
}
exports.banUser = catchAsync((req, res) => setBan(req, res, true));
exports.unbanUser = catchAsync((req, res) => setBan(req, res, false));

// GET /admin/reports?status=open
exports.listReports = catchAsync(async (req, res) => {
  const where = {};
  if (req.query.status) where.status = req.query.status;
  const rows = await Report.findAll({
    where,
    include: [
      { model: User, as: 'reporter', attributes: ['user_id', 'full_name'] },
      { model: User, as: 'reportedUser', attributes: ['user_id', 'full_name', 'is_banned'] },
    ],
    order: [['createdAt', 'DESC']],
    limit: 200,
  });
  res.json({
    status: 'success',
    count: rows.length,
    data: rows.map((r) => ({
      report_id: r.report_id,
      request_id: r.request_id,
      reason: r.reason,
      status: r.status,
      is_auto: r.is_auto,
      admin_note: r.admin_note,
      reporter: r.reporter,
      reported_user: r.reportedUser,
      created_at: r.createdAt,
    })),
  });
});

// PUT /admin/reports/:report_id   { status: resolved|dismissed, admin_note?, ban_reported_user? }
exports.updateReport = catchAsync(async (req, res) => {
  const id = parseId(req.params.report_id, 'report_id');
  const { status, admin_note, ban_reported_user } = req.body;
  if (!['resolved', 'dismissed'].includes(status)) throw new AppError('status لازم يكون resolved أو dismissed', 400);

  const report = await Report.findByPk(id);
  if (!report) throw new AppError('البلاغ غير موجود', 404);

  await sequelize.transaction(async (t) => {
    await report.update({ status, admin_note: admin_note || null }, { transaction: t });
    if (ban_reported_user === true && report.reported_user_id) {
      await User.update(
        { is_banned: true },
        { where: { user_id: report.reported_user_id, role: { [Op.ne]: 'admin' } }, transaction: t }
      );
    }
  });

  res.json({ status: 'success', message: 'تم تحديث البلاغ', data: { report_id: report.report_id, status: report.status } });
});

// GET /admin/requests?status=flagged
exports.listRequests = catchAsync(async (req, res) => {
  const where = {};
  if (req.query.status) where.status = req.query.status;
  const rows = await HelpRequest.findAll({
    where,
    include: [{ model: User, as: 'needy', attributes: ['user_id', 'full_name'] }],
    order: [['createdAt', 'DESC']],
    limit: 200,
  });
  res.json({
    status: 'success',
    count: rows.length,
    data: rows.map((r) => ({
      request_id: r.request_id,
      title: r.title,
      description: r.description,
      category: r.category,
      urgency_level: r.urgency_level,
      status: r.status,
      needy: r.needy,
      created_at: r.createdAt,
    })),
  });
});

// PUT /admin/requests/:request_id/moderate   { action: approve|reject }  (for flagged requests)
exports.moderateRequest = catchAsync(async (req, res) => {
  const id = parseId(req.params.request_id, 'request_id');
  const { action } = req.body;
  if (!['approve', 'reject'].includes(action)) throw new AppError('action لازم يكون approve أو reject', 400);

  const r = await HelpRequest.findByPk(id);
  if (!r) throw new AppError('الطلب غير موجود', 404);
  if (r.status !== 'flagged') throw new AppError('الطلب مش في حالة flagged', 409);

  r.status = action === 'approve' ? 'pending' : 'rejected';
  await r.save();
  res.json({ status: 'success', message: action === 'approve' ? 'تم قبول الطلب وظهوره للمتطوعين' : 'تم رفض الطلب', data: { request_id: r.request_id, status: r.status } });
});

// GET /admin/weekly-report   (last 7 days text report)
exports.weeklyReport = catchAsync(async (req, res) => {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [newRequests, completed, topCities, topVolunteers, categories] = await Promise.all([
    HelpRequest.count({ where: { createdAt: { [Op.gte]: since } } }),
    HelpRequest.count({ where: { status: 'completed', completed_at: { [Op.gte]: since } } }),
    sequelize.query(
      `SELECT TOP 3 u.city AS city, COUNT(*) AS total
         FROM help_requests r JOIN users u ON u.user_id = r.needy_id
        WHERE r.created_at >= :since AND u.city IS NOT NULL AND u.city <> ''
        GROUP BY u.city ORDER BY total DESC`,
      { replacements: { since }, type: QueryTypes.SELECT }
    ),
    sequelize.query(
      `SELECT TOP 5 u.user_id AS user_id, u.full_name AS full_name, COUNT(*) AS completed
         FROM help_requests r JOIN users u ON u.user_id = r.volunteer_id
        WHERE r.status = 'completed' AND r.completed_at >= :since
        GROUP BY u.user_id, u.full_name ORDER BY completed DESC`,
      { replacements: { since }, type: QueryTypes.SELECT }
    ),
    HelpRequest.findAll({
      attributes: ['category', [fn('COUNT', col('*')), 'count']],
      where: { createdAt: { [Op.gte]: since } },
      group: ['category'],
      order: [[fn('COUNT', col('*')), 'DESC']],
      limit: 3,
      raw: true,
    }),
  ]);

  const lines = [
    `تقرير الأسبوع (من ${since.toISOString().slice(0, 10)} إلى ${new Date().toISOString().slice(0, 10)})`,
    `- طلبات جديدة: ${newRequests} | طلبات مكتملة: ${completed}`,
    `- أكثر المناطق احتياجاً: ${topCities.length ? topCities.map((c) => `${c.city} (${c.total})`).join('، ') : 'لا يوجد'}`,
    `- أكثر التصنيفات طلباً: ${categories.length ? categories.map((c) => `${c.category} (${c.count})`).join('، ') : 'لا يوجد'}`,
    `- أنشط المتطوعين: ${topVolunteers.length ? topVolunteers.map((v) => `${v.full_name} (${v.completed})`).join('، ') : 'لا يوجد'}`,
  ];

  res.json({
    status: 'success',
    data: {
      new_requests: newRequests,
      completed_requests: completed,
      top_cities: topCities.map((c) => ({ city: c.city, total: Number(c.total) })),
      top_categories: categories.map((c) => ({ category: c.category, total: Number(c.count) })),
      top_volunteers: topVolunteers.map((v) => ({ user_id: v.user_id, full_name: v.full_name, completed: Number(v.completed) })),
      summary_text: lines.join('\n'),
    },
  });
});
