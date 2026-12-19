import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { redactPiiText } from '../utils/security';
import { BRAND_NAME } from '../constants/brand';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error?.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readable);
      if (parsed?.error) {
        readable = `Sync permission issue (${String(parsed.operationType || 'read')}): ${String(parsed.error)}`;
      }
    } catch {
      // Keep original error message
    }
    const clean = redactPiiText(readable).slice(0, 220);
    return { hasError: true, message: clean || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error(`${BRAND_NAME} UI boundary caught error:`, redactPiiText(error?.message || 'Unknown UI error'));
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#080713] text-[#F8F9FF] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl bg-[#17132B] border border-white/10 p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-lg font-bold text-[#F8F9FF]">
              Something interrupted playback
            </h1>
            <p className="text-xs text-[#A9A5C7] leading-relaxed break-words">
              {this.state.message}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-[#F8F9FF] text-xs font-bold inline-flex items-center gap-2 transition-colors"
              >
                <span>Try Again</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-bold inline-flex items-center gap-2 hover:opacity-95 transition-opacity"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload {BRAND_NAME}</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
