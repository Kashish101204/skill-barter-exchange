import { Component } from 'react';

/**
 * Catches render-time errors anywhere below it in the tree so a single
 * bad component can't blank the entire app with a white screen. This is
 * a class component because React error boundaries currently have no
 * hook equivalent - componentDidCatch/getDerivedStateFromError are the
 * only API for this.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // In production this is where you'd forward to an error-tracking
    // service (Sentry, etc). For now, log so it's visible in dev tools.
    console.error('Unhandled UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="auth-page">
          <div className="auth-card">
            <h1>Something went wrong</h1>
            <p>Please refresh the page. If the problem continues, try logging in again.</p>
            <button className="primary" onClick={() => window.location.reload()}>
              Refresh
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
