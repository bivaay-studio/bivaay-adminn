import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Icon } from './Icon';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in Bivaay Studio Admin Portal:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      let friendlyMessage = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && typeof parsed.error === 'string') {
          friendlyMessage = `${parsed.error}${parsed.path ? ` (${parsed.operationType} on ${parsed.path})` : ''}`;
        }
      } catch {
        // Not JSON, keep plain error message
      }

      return (
        <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-outline rounded-lg bg-surface p-8 flex flex-col gap-4">
            <div className="flex items-center gap-3 text-secondary">
              <Icon name="error" className="text-headline-md" />
              <h1 className="font-headline text-headline-md text-primary">Something went wrong</h1>
            </div>
            <p className="font-body text-body-md text-on-surface-muted break-words">
              {friendlyMessage}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="px-6 py-2.5 rounded-full bg-primary text-on-primary font-label text-label-lg hover:bg-on-primary-container transition-colors cursor-pointer"
              >
                Reload Studio Portal
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
