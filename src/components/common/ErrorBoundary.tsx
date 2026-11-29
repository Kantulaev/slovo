import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{children: React.ReactNode}, State> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): State {
    return {hasError: true, message: error?.message || 'An unexpected error occurred.'};
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#FCF9F2] dark:bg-[#121614] text-[#222B24] dark:text-[#F4EFE6]">
          <div className="max-w-md w-full surface-card p-6 space-y-4 text-center">
            <h1 className="font-serif text-2xl font-bold">Something went wrong</h1>
            <p className="text-sm text-[#6B766C] dark:text-[#98A69C] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-primary w-full"
            >
              Reload SLOVO
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
