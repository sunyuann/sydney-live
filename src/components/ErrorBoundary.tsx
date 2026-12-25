"use client";

import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  failed: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="flex h-dvh items-center justify-center bg-[var(--bg-deep)] px-6 text-center">
          <p className="max-w-sm font-[family-name:var(--font-body)] text-sm text-[var(--text-muted)]">
            The live window paused. Refresh to reopen Sydney.
          </p>
        </main>
      );
    }
    return this.props.children;
  }
}
