const router = require('express').Router();
const { protect, restrictTo } = require('../middlewares/auth');
const requests = require('../controllers/request.controller');
const chat = require('../controllers/chat.controller');
const review = require('../controllers/review.controller');

router.use(protect);

router.post('/', restrictTo('needy'), requests.create);
router.get('/', restrictTo('volunteer'), requests.listAvailable);
router.get('/my', restrictTo('needy', 'volunteer'), requests.myRequests); // must stay before /:request_id

router.get('/:request_id', requests.getOne);
router.get('/:request_id/matches', restrictTo('needy', 'admin'), requests.matches);
router.put('/:request_id/accept', restrictTo('volunteer'), requests.accept);
router.put('/:request_id/complete', restrictTo('needy'), requests.complete);
router.put('/:request_id/cancel', restrictTo('needy'), requests.cancel);

// Chat
router.post('/:request_id/messages', restrictTo('needy', 'volunteer'), chat.send);
router.get('/:request_id/messages', chat.list);

// Review
router.post('/:request_id/review', restrictTo('needy'), review.create);

module.exports = router;
