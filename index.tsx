import React from 'react';
import './index.css';
import { createRoot } from 'react-dom/client';
import App from './App';
import { BrandImageProvider } from './BrandImageContext';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rf-loading-shell"><div className="rf-card rf-loading-card"><h1>RiceFlow tidak dapat dimuat</h1><p>Coba muat ulang halaman. Jika masalah tetap terjadi, hubungi administrator.</p><button className="rf-primary" onClick={() => window.location.reload()}>Muat ulang</button></div></div>
      );
    }
    return this.props.children;
  }
}

const root = createRoot(document.getElementById('root')!);
root.render(
  <ErrorBoundary>
    <BrandImageProvider>
      <App />
    </BrandImageProvider>
  </ErrorBoundary>
);
