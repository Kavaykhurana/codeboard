import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getApiError } from '../api/client';

export default function Register() {
  const navigate = useNavigate();
  const auth = useAuth();
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function validate() {
    const nextErrors = {};
    if (form.username.trim().length < 3) nextErrors.username = 'Username must be at least 3 characters';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) nextErrors.email = 'Enter a valid email address';
    if (form.password.length < 6) nextErrors.password = 'Password must be at least 6 characters';
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setError('');

    try {
      await auth.register(form.username, form.email, form.password);
      navigate('/dashboard');
    } catch (err) {
      setError(getApiError(err, 'Unable to register'));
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
            <h1>Create your workspace</h1>
            <p>Submit snippets, assign reviewers, and resolve line-level feedback.</p>
          </div>
        </div>

        <form className="formStack" onSubmit={handleSubmit}>
          <label>
            Username
            <input
              value={form.username}
              onChange={(event) => setForm((prev) => ({ ...prev, username: event.target.value }))}
              autoComplete="username"
            />
            {fieldErrors.username && <span className="fieldError">{fieldErrors.username}</span>}
          </label>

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
              autoComplete="new-password"
            />
            {fieldErrors.password && <span className="fieldError">{fieldErrors.password}</span>}
          </label>

          {error && <div className="errorBox">{error}</div>}

          <button className="button buttonPrimary fullWidth" type="submit" disabled={loading}>
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="authSwitch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  );
}

