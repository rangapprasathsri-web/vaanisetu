import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: ''
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected UI error occurred.'
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('VaaniSetu ErrorBoundary caught:', error, info);
  }

  handleRecover = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF8F4] px-4 text-[#141413]">
          <div className="editorial-card max-w-md rounded-3xl p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C87A14]/15 text-[#C87A14]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-serif text-2xl text-[#141413]">
              VaaniSetu Recovered Safely
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
              Your session progress remains safely stored in IndexedDB. Click below to restore the interface.
            </p>
            {this.state.errorMessage && (
              <p className="mt-2 rounded-xl border border-[#E5E0D5] bg-[#F3EFE6] px-3 py-2 font-mono text-[11px] text-[#9A5B0B]">
                {this.state.errorMessage}
              </p>
            )}
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={this.handleRecover}
                className="inline-flex items-center gap-2 rounded-full bg-[#141413] px-4 py-2 text-xs font-bold text-[#FAF8F4] transition hover:bg-[#E85D2A]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restore Workspace
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 rounded-full border border-[#E5E0D5] bg-white px-4 py-2 text-xs font-semibold text-[#141413] transition hover:border-[#141413]"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
