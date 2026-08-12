const asyncHandler = require('../utils/asyncHandler');
const reviewModel = require('../models/review.model');

/**
 * POST /api/reviews
 * Ownership/eligibility (must be a completed trade, caller must be a
 * participant, one review per person per trade) is all enforced inside
 * reviewModel.createReview under the same row lock used everywhere else
 * in this codebase for barter_requests - see that file for why.
 */
const createReview = asyncHandler(async (req, res) => {
  const { barterRequestId, rating, comment } = req.body;

  const review = await reviewModel.createReview({
    barterRequestId,
    reviewerId: req.user.id,
    rating,
    comment,
  });

  res.status(201).json({ success: true, message: 'Review submitted', data: { review } });
});

/**
 * GET /api/reviews/user/:userId
 * Public: reviews are social proof, meant to be seen by anyone
 * considering a trade with this user.
 */
const listReviewsForUser = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  const result = await reviewModel.listReviewsForUser(req.params.userId, {
    page: Number(page),
    limit: Number(limit),
  });
  res.status(200).json({ success: true, data: result });
});

module.exports = { createReview, listReviewsForUser };
