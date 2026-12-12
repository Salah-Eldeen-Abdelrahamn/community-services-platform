const router = require('express').Router();
const { protect, restrictTo } = require('../middlewares/auth');
const admin = require('../controllers/admin.controller');

router.use(protect, restrictTo('admin'));

router.get('/stats', admin.stats);
router.get('/weekly-report', admin.weeklyReport);

router.get('/users', admin.listUsers);
router.put('/users/:user_id/ban', admin.banUser);
router.put('/users/:user_id/unban', admin.unbanUser);

router.get('/reports', admin.listReports);
router.put('/reports/:report_id', admin.updateReport);

router.get('/requests', admin.listRequests);
router.put('/requests/:request_id/moderate', admin.moderateRequest);

module.exports = router;
