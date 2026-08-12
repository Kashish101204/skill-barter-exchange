import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar.jsx';
import Spinner from '../components/common/Spinner.jsx';
import { getMyDashboardRequest } from '../api/user.api.js';

export default function Dashboard() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      setError('');
      try {
        const res = await getMyDashboardRequest();
        setSummary(res.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Could not load your dashboard');
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  return (
    <>
      <Navbar />
      <div className="page-container">
        {isLoading && <Spinner label="Loading your dashboard..." />}
        {error && <div className="form-error">{error}</div>}

        {summary && (
          <>
            <div className="dashboard-header">
              <div>
                <h1>Welcome back, {summary.user.full_name.split(' ')[0]} 👋</h1>
                <p className="dashboard-subtitle">
                  {summary.user.rating_count > 0
                    ? `⭐ ${summary.user.rating_average} average (${summary.user.rating_count} review${summary.user.rating_count === 1 ? '' : 's'})`
                    : 'No reviews yet - complete a trade to start building your reputation'}
                </p>
              </div>
            </div>

            <div className="stat-grid">
              <button className="stat-card" onClick={() => navigate('/requests')}>
                <span className="stat-value">{summary.barterSummary.pending}</span>
                <span className="stat-label">Pending requests</span>
              </button>
              <button className="stat-card" onClick={() => navigate('/requests')}>
                <span className="stat-value">{summary.barterSummary.accepted}</span>
                <span className="stat-label">Accepted trades</span>
              </button>
              <button className="stat-card" onClick={() => navigate('/requests')}>
                <span className="stat-value">{summary.barterSummary.completed}</span>
                <span className="stat-label">Completed trades</span>
              </button>
              <div className="stat-card">
                <span className="stat-value">{summary.skills.offered}</span>
                <span className="stat-label">Skills offered</span>
              </div>
              <div className="stat-card">
                <span className="stat-value">{summary.skills.wanted}</span>
                <span className="stat-label">Skills wanted</span>
              </div>
              <div className="stat-card">
                <span className="stat-value">{summary.unreadNotifications}</span>
                <span className="stat-label">Unread notifications</span>
              </div>
            </div>

            <div className="dashboard-actions">
              <button className="primary" style={{ width: 'auto', padding: '10px 20px' }} onClick={() => navigate('/requests')}>
                View barter requests
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
