import { useState } from 'react';
import StatusBadge from './StatusBadge.jsx';
import CounterOfferForm from './CounterOfferForm.jsx';
import ReviewForm from '../reviews/ReviewForm.jsx';

/**
 * Renders one barter request and the actions available to the current
 * user for it. Which buttons show depends on BOTH the request's status
 * AND whether the current user is the requester or the recipient -
 * mirroring exactly the role checks enforced server-side, so the UI
 * never offers an action the API would reject.
 */
export default function RequestCard({ request, currentUserId, onAccept, onReject, onCancel, onCounter, onComplete }) {
  const [showCounterForm, setShowCounterForm] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [actionError, setActionError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRequester = request.requester_id === currentUserId;
  const isRecipient = request.recipient_id === currentUserId;
  const myConfirmed = isRequester ? request.requester_confirmed : request.recipient_confirmed;

  const runAction = async (fn) => {
    setActionError('');
    setIsSubmitting(true);
    try {
      await fn();
    } catch (err) {
      setActionError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCounterSubmit = async (payload) => {
    setActionError('');
    setIsSubmitting(true);
    try {
      await onCounter(request.id, payload);
      setShowCounterForm(false);
    } catch (err) {
      setActionError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="request-card">
      <div className="request-card-header">
        <StatusBadge status={request.status} />
        <span className="request-direction">{isRequester ? 'You sent this' : 'You received this'}</span>
      </div>

      <div className="request-swap">
        <div>
          <span className="swap-label">{isRequester ? 'You offer' : `${request.requester_name} offers`}</span>
          <strong>{request.offered_skill_title}</strong>
          <span className="swap-level">{request.offered_skill_level}</span>
        </div>
        <span className="swap-arrow">⇄</span>
        <div>
          <span className="swap-label">{isRequester ? `${request.recipient_name} offers` : 'You offer'}</span>
          <strong>{request.requested_skill_title}</strong>
          <span className="swap-level">{request.requested_skill_level}</span>
        </div>
      </div>

      {request.message && <p className="request-message">"{request.message}"</p>}

      {request.status === 'accepted' && (
        <p className="request-confirm-status">
          {myConfirmed
            ? 'You confirmed this trade is complete. Waiting on the other person.'
            : 'Mark complete once the exchange has actually happened.'}
        </p>
      )}

      {actionError && <div className="form-error">{actionError}</div>}

      <div className="request-actions">
        {request.status === 'pending' && isRecipient && (
          <>
            <button className="primary small" disabled={isSubmitting} onClick={() => runAction(() => onAccept(request.id))}>Accept</button>
            <button className="secondary small" disabled={isSubmitting} onClick={() => runAction(() => onReject(request.id))}>Reject</button>
            <button className="secondary small" disabled={isSubmitting} onClick={() => setShowCounterForm((v) => !v)}>Counter-offer</button>
          </>
        )}
        {request.status === 'pending' && isRequester && (
          <button className="secondary small" disabled={isSubmitting} onClick={() => runAction(() => onCancel(request.id))}>Cancel request</button>
        )}
        {request.status === 'accepted' && !myConfirmed && (
          <button className="primary small" disabled={isSubmitting} onClick={() => runAction(() => onComplete(request.id))}>Mark complete</button>
        )}
        {request.status === 'accepted' && (
          <button className="secondary small" disabled={isSubmitting} onClick={() => runAction(() => onCancel(request.id))}>Cancel trade</button>
        )}
        {request.status === 'completed' && !reviewSubmitted && (
          <button className="secondary small" onClick={() => setShowReviewForm((v) => !v)}>Leave a review</button>
        )}
        {request.status === 'completed' && reviewSubmitted && (
          <span className="review-submitted-tag">Review submitted ✓</span>
        )}
      </div>

      {showReviewForm && (
        <ReviewForm
          barterRequestId={request.id}
          onSubmitted={() => { setReviewSubmitted(true); setShowReviewForm(false); }}
          onCancel={() => setShowReviewForm(false)}
        />
      )}

      {showCounterForm && (
        <CounterOfferForm
          myUserId={currentUserId}
          otherUserId={isRecipient ? request.requester_id : request.recipient_id}
          onSubmit={handleCounterSubmit}
          onCancel={() => setShowCounterForm(false)}
          isSubmitting={isSubmitting}
        />
      )}
    </div>
  );
}
