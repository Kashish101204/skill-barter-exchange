const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const barterRequestModel = require('../models/barterRequest.model');
const skillModel = require('../models/skill.model');

/**
 * Shared validation for create + counter: the offered skill must belong
 * to the caller (you can only offer what you actually have listed), and
 * the requested skill must belong to someone else and be an 'offered'
 * skill (you can't "request" someone's wanted listing - that's backwards).
 * This lives in the controller, not the model, because it's a business
 * rule about who's allowed to propose what, not a data-access concern.
 */
async function validateSkillPair({ callerId, offeredSkillId, requestedSkillId }) {
  const [offered, requested] = await Promise.all([
    skillModel.findSkillById(offeredSkillId),
    skillModel.findSkillById(requestedSkillId),
  ]);

  if (!offered) throw new ApiError(404, 'Offered skill not found');
  if (!requested) throw new ApiError(404, 'Requested skill not found');

  if (offered.user_id !== callerId) {
    throw new ApiError(403, 'You can only offer a skill from your own listings');
  }
  if (offered.type !== 'offered') {
    throw new ApiError(422, 'The skill you offer must be one of your "offered" listings');
  }
  if (requested.user_id === callerId) {
    throw new ApiError(422, 'You cannot request your own skill');
  }
  if (requested.type !== 'offered') {
    throw new ApiError(422, 'You can only request a skill someone else is offering');
  }

  return { offered, requested };
}

/**
 * POST /api/barter-requests
 * The recipient is derived from the requested skill's owner - never
 * taken from the client - so a user can't misdirect a request to
 * someone unrelated to the skill actually being asked for.
 */
const createRequest = asyncHandler(async (req, res) => {
  const { offeredSkillId, requestedSkillId, message } = req.body;

  const { requested } = await validateSkillPair({
    callerId: req.user.id,
    offeredSkillId,
    requestedSkillId,
  });

  const request = await barterRequestModel.createBarterRequest({
    requesterId: req.user.id,
    recipientId: requested.user_id,
    offeredSkillId,
    requestedSkillId,
    message,
  });

  res.status(201).json({ success: true, message: 'Barter request sent', data: { request } });
});

/**
 * GET /api/barter-requests
 * ?box=sent|received|all  ?status=pending|...  ?page=  &limit=
 */
const listRequests = asyncHandler(async (req, res) => {
  const { box = 'all', status, page = 1, limit = 10 } = req.query;
  const result = await barterRequestModel.listRequestsForUser(req.user.id, {
    box,
    status,
    page: Number(page),
    limit: Number(limit),
  });
  res.status(200).json({ success: true, data: result });
});

/**
 * GET /api/barter-requests/dashboard
 * Status counts for the four dashboard tabs (plus rejected/countered,
 * exposed too in case the frontend wants them later).
 */
const getDashboard = asyncHandler(async (req, res) => {
  const summary = await barterRequestModel.getDashboardSummary(req.user.id);
  res.status(200).json({ success: true, data: { summary } });
});

/**
 * GET /api/barter-requests/:id
 * Only participants (requester or recipient) may view a request -
 * barter proposals are private negotiations, not public listings.
 */
const getRequest = asyncHandler(async (req, res) => {
  const request = await barterRequestModel.findRequestById(req.params.id);
  if (!request) throw new ApiError(404, 'Barter request not found');

  const isParticipant = request.requester_id === req.user.id || request.recipient_id === req.user.id;
  if (!isParticipant) throw new ApiError(403, 'You are not a participant in this request');

  res.status(200).json({ success: true, data: { request } });
});

/**
 * PATCH /api/barter-requests/:id/accept
 * Recipient-only: they're the one being asked to agree to the swap.
 */
const acceptRequest = asyncHandler(async (req, res) => {
  const request = await barterRequestModel.acceptRequest(req.params.id, req.user.id);
  res.status(200).json({ success: true, message: 'Request accepted', data: { request } });
});

/**
 * PATCH /api/barter-requests/:id/reject
 * Recipient-only: declining a proposal.
 */
const rejectRequest = asyncHandler(async (req, res) => {
  const request = await barterRequestModel.rejectRequest(req.params.id, req.user.id);
  res.status(200).json({ success: true, message: 'Request rejected', data: { request } });
});

/**
 * PATCH /api/barter-requests/:id/cancel
 * Either participant: the requester can withdraw a pending ask, or
 * either side can call off an already-accepted trade before it's done.
 */
const cancelRequest = asyncHandler(async (req, res) => {
  const request = await barterRequestModel.cancelRequest(req.params.id, req.user.id);
  res.status(200).json({ success: true, message: 'Request cancelled', data: { request } });
});

/**
 * POST /api/barter-requests/:id/counter
 * Recipient-only: propose different terms instead of a flat accept/reject.
 */
const counterRequest = asyncHandler(async (req, res) => {
  const { offeredSkillId, requestedSkillId, message } = req.body;

  await validateSkillPair({
    callerId: req.user.id,
    offeredSkillId,
    requestedSkillId,
  });

  const request = await barterRequestModel.counterRequest(req.params.id, req.user.id, {
    offeredSkillId,
    requestedSkillId,
    message,
  });

  res.status(201).json({ success: true, message: 'Counter offer sent', data: { request } });
});

/**
 * PATCH /api/barter-requests/:id/complete
 * Either participant confirms their side of the trade happened; the
 * request only flips to 'completed' once both have confirmed.
 */
const confirmCompletion = asyncHandler(async (req, res) => {
  const request = await barterRequestModel.confirmCompletion(req.params.id, req.user.id);
  res.status(200).json({ success: true, message: 'Confirmation recorded', data: { request } });
});

module.exports = {
  createRequest,
  listRequests,
  getDashboard,
  getRequest,
  acceptRequest,
  rejectRequest,
  cancelRequest,
  counterRequest,
  confirmCompletion,
};
