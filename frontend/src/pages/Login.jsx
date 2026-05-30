import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getApiError } from '../api/client';

export default function Login() {
  const navigate = useNavigate();
  const auth = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function validate() {
    const nextErrors = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email)) nextErrors.email = 'Enter a valid email address';
    if (!form.password) nextErrors.password = 'Password is required';
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setError('');

    try {
      await auth.login(form.email, form.password);
      navigate('/dashboard');
    } catch (err) {
      setError(getApiError(err, 'Unable to login'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="authPage">
      <section className="authPanel">
        <div className="authBrand">
          <span className="authMark">CB</span>
          <div>
            <h1>CodeBoard</h1>
            <p>Async code reviews for focused engineering teams.</p>
          </div>
        </div>

        <form className="formStack" onSubmit={handleSubmit}>
          <label>
            Email
            <input
              type="email"
              value={form.email}
              onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
              autoComplete="email"
            />
            {fieldErrors.email && <span className="fieldError">{fieldErrors.email}</span>}
          </label>

          <label>
            Password
            <input
              type="password"
              value={form.password}
              onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
              autoComplete="current-password"
            />
            {fieldErrors.password && <span className="fieldError">{fieldErrors.password}</span>}
          </label>

          {error && <div className="errorBox">{error}</div>}

          <button className="button buttonPrimary fullWidth" type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="authSwitch">
          New to CodeBoard? <Link to="/register">Create an account</Link>
        </p>
      </section>
    </main>
  );
}

