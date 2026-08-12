const STATUS_STYLES = {
  pending: { background: '#fef3c7', color: '#92400e' },
  accepted: { background: '#d1fae5', color: '#065f46' },
  rejected: { background: '#fee4e2', color: '#b42318' },
  cancelled: { background: '#e5e7eb', color: '#374151' },
  countered: { background: '#dbeafe', color: '#1e40af' },
  completed: { background: '#ede9fe', color: '#5b21b6' },
};

export default function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.pending;
  return (
    <span className="status-badge" style={{ background: style.background, color: style.color }}>
      {status}
    </span>
  );
}
