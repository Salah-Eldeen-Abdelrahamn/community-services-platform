const { HelpRequest, User, Report } = require('../models');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const { requireFields, parseId } = require('../utils/validate');

// POST /reports   { request_id?, reported_user_id?, reason }
exports.create = catchAsync(async (req, res) => {
  requireFields(req.body, ['reason']);
  const { request_id, reported_user_id } = req.body;
  if (!request_id && !reported_user_id) throw new AppError('لازم تحدد request_id أو reported_user_id', 400);

  let reportedId = reported_user_id ? parseId(reported_user_id, 'reported_user_id') : null;
  let requestId = null;

  if (request_id) {
    requestId = parseId(request_id, 'request_id');
    const r = await HelpRequest.findByPk(requestId);
    if (!r) throw new AppError('الطلب غير موجود', 404);
    const me = req.user.user_id;
    if (r.needy_id !== me && r.volunteer_id !== me) throw new AppError('مش مسموحلك تبلّغ عن الطلب ده', 403);
    // if not specified, report the other side of the request
    if (!reportedId) reportedId = r.needy_id === me ? r.volunteer_id : r.needy_id;
  }

  if (reportedId) {
    if (reportedId === req.user.user_id) throw new AppError('مينفعش تبلّغ عن نفسك', 400);
    if (!(await User.findByPk(reportedId))) throw new AppError('المستخدم المبلّغ عنه غير موجود', 404);
  }

  const report = await Report.create({
    reporter_id: req.user.user_id,
    reported_user_id: reportedId,
    request_id: requestId,
    reason: String(req.body.reason).trim(),
  });

  res.status(201).json({
    status: 'success',
    message: 'تم إرسال البلاغ للأدمن',
    data: { report_id: report.report_id, status: report.status, created_at: report.createdAt },
  });
});
