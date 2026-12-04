import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SimpleHeader from '../components/SimpleHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Signup() {
  const [visiblePasswords, setVisiblePasswords] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const showToast = useToast();
  const { register } = useAuth();

  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    setError('');
    if (!form.reportValidity()) return;
    if (form.elements.password.value !== form.elements.confirm.value) {
      setError('Your passwords do not match.');
      form.elements.confirm.focus();
      return;
    }
    setSubmitting(true);
    try {
      await register({
        full_name: form.elements.name.value.trim(),
        email: form.elements.email.value.trim(),
        password: form.elements.password.value,
      });
      navigate('/dashboard');
      showToast('Your Foodie account has been created.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="standalone-page"><SimpleHeader /><main className="account-main"><section className="account-card">
      <span className="eyebrow">Come hungry, leave happy</span><h1>Create your account</h1>
      <p>Create a Foodie customer account. Your password is securely hashed by the server.</p>
      <form onSubmit={submit} noValidate>
        <div className="form-field"><label htmlFor="account-name">Your name</label><input id="account-name" name="name" type="text" autoComplete="name" minLength="2" placeholder="How should we call you?" required /></div>
        <div className="form-field"><label htmlFor="account-email">Email address</label><input id="account-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></div>
        {[
          ['account-password', 'Password', 'password', 'At least 8 characters'],
          ['account-confirm', 'Confirm password', 'confirm', 'Type your password again'],
        ].map(([id, label, name, placeholder]) => (
          <div className="form-field" key={id}><label htmlFor={id}>{label}</label><div className="password-wrap">
            <input id={id} name={name} type={visiblePasswords ? 'text' : 'password'} autoComplete="new-password" minLength="8" placeholder={placeholder} required />
            <button className="password-toggle" type="button" onClick={() => setVisiblePasswords((value) => !value)} aria-label={visiblePasswords ? 'Hide password' : 'Show password'}><i className={`fa-regular ${visiblePasswords ? 'fa-eye-slash' : 'fa-eye'}`} /></button>
          </div></div>
        ))}
        <p className="form-error" aria-live="polite">{error}</p>
        <button className="btn" type="submit" disabled={submitting}>{submitting ? 'Creating account…' : 'Create account'} <i className="fa-solid fa-arrow-right" /></button>
      </form>
      <p className="account-switch">Already have an account? <Link to="/login">Sign in</Link></p>
    </section></main></div>
  );
}
