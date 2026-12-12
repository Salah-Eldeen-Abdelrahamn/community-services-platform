const router = require('express').Router();

router.get('/health', (req, res) => res.json({ status: 'success', message: 'API is running' }));

router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));
router.use('/requests', require('./request.routes'));
router.use('/reports', require('./report.routes'));
router.use('/admin', require('./admin.routes'));

module.exports = router;
