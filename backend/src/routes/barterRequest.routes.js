const express = require('express');
const router = express.Router();

const {
  createRequest,
  listRequests,
  getDashboard,
  getRequest,
  acceptRequest,
  rejectRequest,
  cancelRequest,
  counterRequest,
  confirmCompletion,
} = require('../controllers/barterRequest.controller');

const {
  createRequestValidator,
  counterRequestValidator,
  requestIdParamValidator,
  listRequestsValidator,
} = require('../validators/barterRequest.validators');

const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth.middleware');

// Every barter-request route requires auth - these are private
// negotiations between two specific users, never public.
router.use(protect);

// Static path before the dynamic `/:id` routes.
router.get('/dashboard', getDashboard);

router.get('/', listRequestsValidator, validate, listRequests);
router.post('/', createRequestValidator, validate, createRequest);

router.get('/:id', requestIdParamValidator, validate, getRequest);
router.patch('/:id/accept', requestIdParamValidator, validate, acceptRequest);
router.patch('/:id/reject', requestIdParamValidator, validate, rejectRequest);
router.patch('/:id/cancel', requestIdParamValidator, validate, cancelRequest);
router.post('/:id/counter', requestIdParamValidator, counterRequestValidator, validate, counterRequest);
router.patch('/:id/complete', requestIdParamValidator, validate, confirmCompletion);

module.exports = router;
