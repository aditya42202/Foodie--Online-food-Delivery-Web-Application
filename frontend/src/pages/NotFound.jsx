import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="wrapper not-found-page">
      <span className="eyebrow">Oops, wrong table</span>
      <h1>404</h1><h2>We couldn't find that page</h2>
      <p>The page may have moved, or the address might be mistyped.</p>
      <Link to="/" className="btn">Back to Foodie <i className="fa-solid fa-arrow-right" /></Link>
    </main>
  );
}
