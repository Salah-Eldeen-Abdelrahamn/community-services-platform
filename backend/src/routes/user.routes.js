const router = require('express').Router();
const { protect } = require('../middlewares/auth');
const auth = require('../controllers/auth.controller');
const review = require('../controllers/review.controller');

router.use(protect);
router.get('/me', auth.getMe);
router.put('/me', auth.updateMe);
router.get('/:user_id/reviews', review.listForVolunteer);

module.exports = router;
