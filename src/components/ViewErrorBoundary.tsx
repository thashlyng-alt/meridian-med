import React from "react";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

interface ViewErrorBoundaryProps {
  resetKey: string;
  viewLabel: string;
  onGoHome: () => void;
  children: React.ReactNode;
}

interface ViewErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ViewErrorBoundary extends React.Component<
  ViewErrorBoundaryProps,
  ViewErrorBoundaryState
> {
  constructor(props: ViewErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: unknown): ViewErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error instanceof Error ? error.message : "An unexpected error occurred in this view.",
    };
  }

  componentDidUpdate(prevProps: ViewErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: "" });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <div className="max-w-md w-full rounded-2xl border border-[var(--border-dim)] bg-[var(--bg-surface)] p-6 space-y-4 shadow-lg text-center">
            <div className="w-11 h-11 mx-auto rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold">
                {this.props.viewLabel} needed a quick reset
              </h2>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                {this.state.errorMessage || "Your notes, decks, and workspace data are safely preserved."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, errorMessage: "" })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reload View
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: "" });
                  this.props.onGoHome();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                Return to Notebook
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
