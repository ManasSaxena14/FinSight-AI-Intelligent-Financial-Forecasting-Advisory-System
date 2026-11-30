import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[FinSight AI] Rendering error:', error, errorInfo);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="grid min-h-dvh place-items-center bg-ground p-6">
        <div className="w-full max-w-md">
          <h1 className="title text-[2rem]">This page hit an error</h1>
          <p className="mt-3 text-[17px] leading-relaxed text-fg-muted">Reloading usually fixes it. Your saved data is not affected.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button onClick={() => window.location.reload()}
              className="btn-primary inline-flex h-11 items-center rounded-ctl px-5 font-semibold">
              Reload the page
            </button>
            <button onClick={() => { window.location.href = '/'; }}
              className="press inline-flex h-11 items-center rounded-ctl border border-line-strong px-5 font-medium text-fg hover:bg-sunk-2">
              Back to overview
            </button>
          </div>
          {import.meta.env.DEV && (
            <pre className="mt-8 max-h-40 overflow-auto rounded-ctl bg-deep-950 p-3 text-left text-xs text-neg">
              {this.state.error?.toString()}
            </pre>
          )}
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
