import React from 'react';
import {AlertTriangle, RotateCcw} from 'lucide-react';
import {slovoLogger} from '../../utils/logger';

interface ErrorBoundaryProps {
  name?: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    slovoLogger.error(`ErrorBoundary:${this.props.name ?? 'App'}`, error.message, info.componentStack);
  }

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="surface-card p-6 text-center space-y-3 border border-[#E7DEC9] dark:border-[#2C3A32] rounded-2xl">
        <AlertTriangle className="w-6 h-6 mx-auto text-[#C7791C] dark:text-[#F2C16B]" />
        <p className="text-sm font-semibold text-[#222B24] dark:text-[#F4EFE6]">
          Something went wrong while rendering {this.props.name ?? 'this view'}.
        </p>
        <button
          type="button"
          onClick={() => this.setState({hasError: false})}
          className="btn-secondary text-xs inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Try Again
        </button>
      </div>
    );
  }
}
