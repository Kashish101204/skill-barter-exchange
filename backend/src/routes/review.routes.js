const express = require('express');
const router = express.Router();

const { createReview, listReviewsForUser } = require('../controllers/review.controller');
const { createReviewValidator, userIdParamValidator, listReviewsValidator } = require('../validators/review.validators');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth.middleware');

// Public: anyone can read a user's reviews before deciding to trade with them.
router.get('/user/:userId', userIdParamValidator, listReviewsValidator, validate, listReviewsForUser);

// Private: only a participant in a completed trade may leave a review.
router.post('/', protect, createReviewValidator, validate, createReview);

module.exports = router;
