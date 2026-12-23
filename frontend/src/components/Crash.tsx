import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Mark } from './Mark';

/** Catches an error in the interface, so that a blank page never replaces the notebook. */
export class Crash extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NotebookCW stopped:', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="crash" role="alert">
        <Mark size={44} />
        <h1>NotebookCW stopped.</h1>
        <p>Your sources are safe. Reload the page to continue. Answers that were on the screen have to be asked again.</p>
        <button type="button" className="primary" onClick={() => window.location.reload()}>Reload</button>
      </main>
    );
  }
}
