const { fn, col } = require('sequelize');
const { sequelize, User, HelpRequest, Review } = require('../models');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const { requireFields, parseId } = require('../utils/validate');

// POST /requests/:request_id/review  (needy owner, after completion)
exports.create = catchAsync(async (req, res) => {
  const id = parseId(req.params.request_id, 'request_id');
  requireFields(req.body, ['rating']);
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new AppError('التقييم لازم يكون رقم من 1 إلى 5', 400);

  const r = await HelpRequest.findByPk(id);
  if (!r) throw new AppError('الطلب غير موجود', 404);
  if (r.needy_id !== req.user.user_id) throw new AppError('مش مسموحلك تقيّم الطلب ده', 403);
  if (r.status !== 'completed' || !r.volunteer_id) throw new AppError('التقييم بيتاح بعد اكتمال الطلب', 400);
  if (await Review.findOne({ where: { request_id: id } })) throw new AppError('انت قيّمت الطلب ده قبل كده', 409);

  const review = await sequelize.transaction(async (t) => {
    const created = await Review.create(
      {
        request_id: id,
        reviewer_id: req.user.user_id,
        volunteer_id: r.volunteer_id,
        rating,
        comment: req.body.comment ? String(req.body.comment).trim() : null,
      },
      { transaction: t }
    );
    // recompute the volunteer's average rating
    // findAll (not findOne): findOne adds ORDER BY primary key, which SQL Server rejects on aggregate queries
    const [agg] = await Review.findAll({
      where: { volunteer_id: r.volunteer_id },
      attributes: [
        [fn('AVG', col('rating')), 'avg'],
        [fn('COUNT', col('review_id')), 'cnt'],
      ],
      raw: true,
      transaction: t,
    });
    await User.update(
      { rating_avg: Number(agg.avg).toFixed(2), rating_count: Number(agg.cnt) },
      { where: { user_id: r.volunteer_id }, transaction: t }
    );
    return created;
  });

  res.status(201).json({
    status: 'success',
    message: 'شكراً على تقييمك',
    data: {
      review_id: review.review_id,
      request_id: review.request_id,
      volunteer_id: review.volunteer_id,
      rating: review.rating,
      comment: review.comment,
    },
  });
});

// GET /users/:user_id/reviews   (any logged-in user)
exports.listForVolunteer = catchAsync(async (req, res) => {
  const volunteerId = parseId(req.params.user_id, 'user_id');
  const volunteer = await User.findOne({ where: { user_id: volunteerId, role: 'volunteer' } });
  if (!volunteer) throw new AppError('المتطوع غير موجود', 404);

  const rows = await Review.findAll({
    where: { volunteer_id: volunteerId },
    include: [{ model: User, as: 'reviewer', attributes: ['full_name'] }],
    order: [['createdAt', 'DESC']],
    limit: 100,
  });

  res.json({
    status: 'success',
    rating_avg: Number(volunteer.rating_avg),
    count: rows.length,
    data: rows.map((x) => ({
      review_id: x.review_id,
      rating: x.rating,
      comment: x.comment,
      reviewer_name: x.reviewer ? x.reviewer.full_name : null,
      created_at: x.createdAt,
    })),
  });
});
