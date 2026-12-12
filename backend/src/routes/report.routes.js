const router = require('express').Router();
const { protect, restrictTo } = require('../middlewares/auth');
const report = require('../controllers/report.controller');

router.post('/', protect, restrictTo('needy', 'volunteer'), report.create);

module.exports = router;
