import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="authPage">
      <section className="authPanel">
        <div className="authBrand">
          <span className="authMark">CB</span>
          <div>
            <h1>Page not found</h1>
            <p>The route you opened does not exist in CodeBoard.</p>
          </div>
        </div>
        <Link className="button buttonPrimary fullWidth" to="/dashboard">
          Back to dashboard
        </Link>
      </section>
    </main>
  );
}

