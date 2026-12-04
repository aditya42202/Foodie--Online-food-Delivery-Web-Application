import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import SimpleHeader from '../components/SimpleHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showResetHelp, setShowResetHelp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const showToast = useToast();
  const { login } = useAuth();

  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    setError('');
    if (!form.reportValidity()) return;
    setSubmitting(true);
    try {
      const user = await login({
        email: form.elements.email.value.trim(),
        password: form.elements.password.value,
        remember_me: rememberMe,
      });
      const destination = user.role === 'admin' ? '/admin'
        : user.role === 'delivery_partner' ? '/delivery/dashboard'
          : user.role === 'restaurant_owner' ? '/restaurant/dashboard'
          : location.state?.from || '/';
      navigate(destination, { replace: true });
      showToast('You are signed in.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="standalone-page"><SimpleHeader /><main className="account-main"><section className="account-card">
      <span className="eyebrow">Welcome back</span><h1>Sign in to Foodie</h1>
      <p>Sign in with your Foodie account. Your password is verified by the Foodie API.</p>
      <form onSubmit={submit} noValidate>
        <div className="form-field"><label htmlFor="account-email">Email address</label><input id="account-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></div>
        <div className="form-field"><label htmlFor="account-password">Password</label><div className="password-wrap">
          <input id="account-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" minLength="8" placeholder="At least 8 characters" required />
          <button className="password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}><i className={`fa-regular ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} /></button>
        </div></div>
        <div className="auth-options">
          <label><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} /> Remember me on this device</label>
          <button type="button" className="text-button" onClick={() => setShowResetHelp((visible) => !visible)}>Forgot password?</button>
        </div>
        {showResetHelp && <p className="field-help" role="status">Password reset is not configured for this service. Contact support if you cannot access your account.</p>}
        <p className="form-error" aria-live="polite">{error}</p>
        <button className="btn" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'} <i className="fa-solid fa-arrow-right" /></button>
      </form>
      <p className="account-switch">New to Foodie? <Link to="/signup">Create an account</Link></p>
    </section></main></div>
  );
}
