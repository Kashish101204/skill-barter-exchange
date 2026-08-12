import { useEffect, useState } from 'react';
import { getSkillsByUserRequest } from '../../api/skill.api';

/**
 * Lets the recipient of a request propose different terms. We fetch
 * their own offered skills (to pick what THEY offer) and the other
 * party's offered skills (to pick what they want instead) so the user
 * never has to type a raw skill id - it's always a valid, owned skill.
 */
export default function CounterOfferForm({ myUserId, otherUserId, onSubmit, onCancel, isSubmitting }) {
  const [myOfferedSkills, setMyOfferedSkills] = useState([]);
  const [theirOfferedSkills, setTheirOfferedSkills] = useState([]);
  const [offeredSkillId, setOfferedSkillId] = useState('');
  const [requestedSkillId, setRequestedSkillId] = useState('');
  const [message, setMessage] = useState('');
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    async function loadSkills() {
      try {
        const [mine, theirs] = await Promise.all([
          getSkillsByUserRequest(myUserId),
          getSkillsByUserRequest(otherUserId),
        ]);
        setMyOfferedSkills(mine.data.offered);
        setTheirOfferedSkills(theirs.data.offered);
      } catch {
        setLoadError('Could not load skills for the counter-offer form.');
      }
    }
    loadSkills();
  }, [myUserId, otherUserId]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!offeredSkillId || !requestedSkillId) return;
    onSubmit({ offeredSkillId, requestedSkillId, message });
  };

  if (loadError) return <div className="form-error">{loadError}</div>;

  return (
    <form className="counter-form" onSubmit={handleSubmit}>
      <div className="form-group">
        <label>What will you offer instead?</label>
        <select value={offeredSkillId} onChange={(e) => setOfferedSkillId(e.target.value)} required>
          <option value="">Select one of your offered skills</option>
          {myOfferedSkills.map((s) => (
            <option key={s.id} value={s.id}>{s.title} ({s.level})</option>
          ))}
        </select>
      </div>

      <div className="form-group">
        <label>What do you want instead?</label>
        <select value={requestedSkillId} onChange={(e) => setRequestedSkillId(e.target.value)} required>
          <option value="">Select one of their offered skills</option>
          {theirOfferedSkills.map((s) => (
            <option key={s.id} value={s.id}>{s.title} ({s.level})</option>
          ))}
        </select>
      </div>

      <div className="form-group">
        <label>Message (optional)</label>
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Explain your counter-offer"
        />
      </div>

      <div className="counter-form-actions">
        <button type="submit" className="primary" disabled={isSubmitting}>
          {isSubmitting ? 'Sending...' : 'Send counter-offer'}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
