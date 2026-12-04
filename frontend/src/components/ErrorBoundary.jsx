import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Foodie rendered an unexpected error.', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="wrapper account-page">
          <div className="empty-state" role="alert">
            <span>⚠️</span>
            <h1>Something went wrong</h1>
            <p>The page could not be rendered. Your saved cart and account data are unchanged.</p>
            <button className="btn btn-small" type="button" onClick={() => window.location.assign('/')}>Return home</button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
