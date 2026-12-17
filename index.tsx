import React from 'react';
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
        <div className="p-8 m-8 bg-red-50 border-4 border-red-500 rounded-xl">
          <h1 className="text-3xl font-black text-red-600 mb-4">CRASH DETECTED</h1>
          <p className="text-xl font-bold font-mono text-red-800 break-words">
            {this.state.error?.toString()}
          </p>
          <pre className="mt-4 p-4 bg-white rounded overflow-auto text-sm">
            {this.state.error?.stack}
          </pre>
        </div>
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
