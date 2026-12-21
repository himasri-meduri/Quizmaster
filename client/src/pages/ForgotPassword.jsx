import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import AuthSide from '../components/AuthSide.jsx';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleReset(e) {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) return setError('Passwords do not match');
    setBusy(true);
    try {
      const data = await api('/auth/reset-password-direct', {
        method: 'POST',
        body: { email, password, confirmPassword },
      });
      alert(data.message || 'Password updated successfully!');
      navigate('/login');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center-screen">
      <div className="auth-card">
        <AuthSide tone="teal" photo="/auth-login" />
        <form className="auth-form" onSubmit={handleReset}>
          <h1>Forgot password?</h1>
          <p className="muted">Enter your email and set a new password.</p>

          <label>Email</label>
          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label>New password</label>
          <input
            type="password"
            placeholder="At least 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <label>Confirm new password</label>
          <input
            type="password"
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          {error && <div className="error">{error}</div>}

          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Updating…' : 'Reset password'}
          </button>

          <p className="switch">
            <Link to="/login">← Back to login</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
