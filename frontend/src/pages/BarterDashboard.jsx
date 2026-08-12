import { useEffect, useState, useCallback } from 'react';
import Navbar from '../components/layout/Navbar.jsx';
import RequestCard from '../components/barter/RequestCard.jsx';
import Spinner from '../components/common/Spinner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  listBarterRequestsRequest,
  getBarterDashboardRequest,
  acceptBarterRequestRequest,
  rejectBarterRequestRequest,
  cancelBarterRequestRequest,
  counterBarterRequestRequest,
  completeBarterRequestRequest,
} from '../api/barterRequest.api';

// Dashboard tabs map directly to the four statuses called out in the
// requirements. "countered" and "rejected" are still visible via the
// "All" tab so nothing silently disappears from history.
const TABS = [
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'all', label: 'All' },
];

const BOXES = [
  { key: 'all', label: 'All' },
  { key: 'sent', label: 'Sent by me' },
  { key: 'received', label: 'Received' },
];

export default function BarterDashboard() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [activeTab, setActiveTab] = useState('pending');
  const [activeBox, setActiveBox] = useState('all');
  const [requests, setRequests] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSummary = useCallback(async () => {
    try {
      const res = await getBarterDashboardRequest();
      setSummary(res.data.summary);
    } catch {
      // Non-fatal: the tab counts just won't show if this fails.
    }
  }, []);

  const loadRequests = useCallback(async (page = 1) => {
    setIsLoading(true);
    setError('');
    try {
      const params = { box: activeBox, page, limit: 10 };
      if (activeTab !== 'all') params.status = activeTab;
      const res = await listBarterRequestsRequest(params);
      setRequests(res.data.requests);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load requests');
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, activeBox]);

  useEffect(() => { loadSummary(); }, [loadSummary]);
  useEffect(() => { loadRequests(1); }, [loadRequests]);

  const refresh = () => {
    loadSummary();
    loadRequests(pagination.page);
  };

  const handleAccept = async (id) => { await acceptBarterRequestRequest(id); refresh(); };
  const handleReject = async (id) => { await rejectBarterRequestRequest(id); refresh(); };
  const handleCancel = async (id) => { await cancelBarterRequestRequest(id); refresh(); };
  const handleComplete = async (id) => { await completeBarterRequestRequest(id); refresh(); };
  const handleCounter = async (id, payload) => { await counterBarterRequestRequest(id, payload); refresh(); };

  return (
    <>
      <Navbar />
      <div className="page-container">
        <h1>Barter Requests</h1>

        <div className="tab-bar">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              className={`tab ${activeTab === tab.key ? 'tab-active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
              {summary && tab.key !== 'all' && (
                <span className="tab-count">{summary[tab.key] ?? 0}</span>
              )}
            </button>
          ))}
        </div>

        <div className="box-filter">
          {BOXES.map((box) => (
            <button
              key={box.key}
              className={`chip ${activeBox === box.key ? 'chip-active' : ''}`}
              onClick={() => setActiveBox(box.key)}
            >
              {box.label}
            </button>
          ))}
        </div>

        {error && <div className="form-error">{error}</div>}
        {isLoading && <Spinner label="Loading requests..." />}

        {!isLoading && requests.length === 0 && (
          <p className="empty-state">No requests here yet.</p>
        )}

        <div className="request-list">
          {requests.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              currentUserId={user?.id}
              onAccept={handleAccept}
              onReject={handleReject}
              onCancel={handleCancel}
              onCounter={handleCounter}
              onComplete={handleComplete}
            />
          ))}
        </div>

        {pagination.totalPages > 1 && (
          <div className="pagination">
            <button
              disabled={pagination.page <= 1}
              onClick={() => loadRequests(pagination.page - 1)}
            >
              Previous
            </button>
            <span>Page {pagination.page} of {pagination.totalPages}</span>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => loadRequests(pagination.page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </>
  );
}
