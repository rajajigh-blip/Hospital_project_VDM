import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({
      error: error,
      errorInfo: errorInfo
    });
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '2.5rem', background: '#fef2f2', color: '#991b1b', minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
          <div style={{ maxWidth: '800px', margin: '0 auto', background: '#ffffff', borderRadius: '1rem', padding: '2rem', boxShadow: '0 10px 25px rgba(0,0,0,0.08)', border: '1.5px solid #fecaca' }}>
            <h2 style={{ fontSize: '1.6rem', fontWeight: '800', color: '#b91c1c', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              ⚠️ Something went wrong in the UI
            </h2>
            <p style={{ color: '#64748b', fontSize: '0.95rem', marginBottom: '1.5rem', lineHeight: '1.5' }}>
              The application encountered a client-side error. Click below to reload with the latest updates or review the technical details.
            </p>

            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.75rem', flexWrap: 'wrap' }}>
              <button
                onClick={() => {
                  window.location.reload();
                }}
                style={{ padding: '0.65rem 1.25rem', backgroundColor: '#2563eb', color: '#ffffff', border: 'none', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                🔄 Reload Page
              </button>
              <button
                onClick={() => {
                  try {
                    localStorage.removeItem('ghvdm_deleted_regs');
                  } catch (e) {}
                  window.location.href = '/';
                }}
                style={{ padding: '0.65rem 1.25rem', backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '0.5rem', fontWeight: '700', cursor: 'pointer', fontSize: '0.9rem' }}
              >
                🏠 Return to Home
              </button>
            </div>

            <details open style={{ whiteSpace: 'pre-wrap', backgroundColor: '#fff1f2', padding: '1rem 1.25rem', borderRadius: '0.6rem', border: '1px solid #fecdd3', fontSize: '0.85rem', color: '#881337' }}>
              <summary style={{ fontWeight: '700', cursor: 'pointer', marginBottom: '0.5rem', color: '#be123c' }}>
                Error Details (Technical Information)
              </summary>
              <div style={{ fontWeight: '800', fontFamily: 'monospace', marginBottom: '0.5rem', wordBreak: 'break-all' }}>
                {this.state.error && this.state.error.toString()}
              </div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: '#9f1239', maxHeight: '200px', overflowY: 'auto' }}>
                {this.state.errorInfo && this.state.errorInfo.componentStack}
              </div>
            </details>
          </div>
        </div>
      );
    }
    return this.props.children; 
  }
}

export default ErrorBoundary;
