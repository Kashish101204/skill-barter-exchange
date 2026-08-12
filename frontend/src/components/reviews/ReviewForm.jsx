import { useState } from 'react';
import { createReviewRequest } from '../../api/review.api';

export default function ReviewForm({ barterRequestId, onSubmitted, onCancel }) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (rating === 0) {
      setError('Please select a star rating');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      await createReviewRequest({ barterRequestId, rating, comment });
      onSubmitted();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit review');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="counter-form" onSubmit={handleSubmit}>
      {error && <div className="form-error">{error}</div>}

      <div className="star-picker" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            className="star-button"
            aria-label={`${star} star${star > 1 ? 's' : ''}`}
            onMouseEnter={() => setHoverRating(star)}
            onMouseLeave={() => setHoverRating(0)}
            onClick={() => setRating(star)}
          >
            {(hoverRating || rating) >= star ? '★' : '☆'}
          </button>
        ))}
      </div>

      <div className="form-group">
        <label>Comment (optional)</label>
        <input
          type="text"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="How did the trade go?"
        />
      </div>

      <div className="counter-form-actions">
        <button type="submit" className="primary" disabled={isSubmitting}>
          {isSubmitting ? 'Submitting...' : 'Submit review'}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
