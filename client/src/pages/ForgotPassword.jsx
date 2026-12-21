import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import AuthSide from '../components/AuthSide.jsx';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState('email'); // email -> reset
  const [email, setEmail] = useState('');
  const [form, setForm] = useState({ code: '', password: '', confirmPassword: '' });
  const [devCode, setDevCode] = useState('');
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const sendCode = async (e) => {
    e?.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const r = await api('/auth/forgot-password', { method: 'POST', body: { email } });
      if (r.devCode) {
        setDevCode(r.devCode);
        setForm((f) => ({ ...f, code: r.devCode }));
      }
      setStep('reset');
      setInfo(`If an account exists for ${email}, we've sent a 6-digit code. It works for 10 minutes. Check your spam folder too.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) return setError('Passwords do not match');
    setBusy(true);
    try {
      await api('/auth/reset-password', { method: 'POST', body: { email, ...form } });
      navigate('/login', { state: { notice: 'Password updated. Please log in with your new password.' }, replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="center-screen">
      <div className="auth-card">
        <AuthSide tone="teal" photo="/auth-login" />

        {step === 'email' ? (
          <form className="auth-form" onSubmit={sendCode}>
            <h1>Forgot password?</h1>
            <p className="muted">Enter your email and we'll send you a 6-digit code.</p>
            <label>Email</label>
            <input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            {error && <div className="error">{error}</div>}
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send code'}</button>
            <p className="switch"><Link to="/login">← Back to login</Link></p>
          </form>
        ) : (
          <form className="auth-form" onSubmit={resetPassword}>
            <h1>Set a new password</h1>
            {info && <div className="notice">{info}</div>}
            {devCode && (
              <div className="dev-box">
                Local test mode: your code is <strong>{devCode}</strong> (already filled in below).
              </div>
            )}
            <label>6-digit code</label>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.replace(/\D/g, '') })}
              required
            />
            <label>New password</label>
            <input type="password" placeholder="At least 6 characters" value={form.password} onChange={set('password')} required />
            <label>Confirm new password</label>
            <input type="password" placeholder="Re-enter password" value={form.confirmPassword} onChange={set('confirmPassword')} required />
            {error && <div className="error">{error}</div>}
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
            <p className="switch">
              <button type="button" className="link-btn inline-link" onClick={sendCode} disabled={busy}>Resend code</button>
              {' · '}
              <button type="button" className="link-btn inline-link" onClick={() => { setStep('email'); setError(''); setDevCode(''); }}>Use a different email</button>
            </p>
            <p className="switch"><Link to="/login">← Back to login</Link></p>
          </form>
        )}
      </div>
    </div>
  );
}
