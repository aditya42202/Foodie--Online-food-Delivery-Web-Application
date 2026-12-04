import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function Profile() {
  const { user, saveProfile } = useAuth();
  const [profile, setProfile] = useState({
    name: user?.full_name || '',
    email: user?.email || '',
    mobile: user?.phone || '',
  });
  const [passwords, setPasswords] = useState({ current: '', next: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const showToast = useToast();

  const submitProfile = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const updated = {
      full_name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim().toLowerCase(),
      phone: form.elements.mobile.value.trim() || null,
    };
    setSaving(true);
    try {
      const saved = await saveProfile(updated);
      setProfile({ name: saved.full_name, email: saved.email, mobile: saved.phone || '' });
      setError('');
      showToast('Your profile has been updated.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    setSaving(true);
    try {
      await api.auth.changePassword({
        current_password: passwords.current,
        new_password: passwords.next,
      });
      setPasswords({ current: '', next: '' });
      setError('');
      showToast('Your password has been changed.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="wrapper account-page">
      <div className="page-heading"><span className="eyebrow">Your account</span><h1>My profile</h1>
        <p>Update your details for a more personal Foodie experience.</p></div>
      <section className="checkout-panel profile-panel">
        <p className="field-help">Profile photo upload is not configured.</p>
        <form className="profile-form" onSubmit={submitProfile} noValidate>
          <div className="form-field"><label htmlFor="profile-name">Full name</label>
            <input id="profile-name" name="name" required minLength="2" autoComplete="name" value={profile.name}
              onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} /></div>
          <div className="form-field"><label htmlFor="profile-email">Email address</label>
            <input id="profile-email" name="email" type="email" required autoComplete="email" value={profile.email}
              onChange={(event) => setProfile((current) => ({ ...current, email: event.target.value }))} /></div>
          <div className="form-field"><label htmlFor="profile-mobile">Mobile number</label>
            <input id="profile-mobile" name="mobile" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}"
              maxLength="10" placeholder="10-digit mobile number" value={profile.mobile}
              onChange={(event) => setProfile((current) => ({ ...current, mobile: event.target.value }))} />
            <small className="field-help">Optional. Use a 10-digit Indian mobile number.</small></div>
          <p className="form-error" aria-live="polite">{error}</p>
          <button className="btn" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'} <i className="fa-solid fa-check" /></button>
        </form>
      </section>
      <section className="checkout-panel profile-panel">
        <h2>Change password</h2>
        <form className="profile-form" onSubmit={changePassword} noValidate>
          <div className="form-field"><label htmlFor="current-password">Current password</label>
            <input id="current-password" type="password" autoComplete="current-password" minLength="1" required
              value={passwords.current} onChange={(event) => setPasswords((current) => ({ ...current, current: event.target.value }))} /></div>
          <div className="form-field"><label htmlFor="new-password">New password</label>
            <input id="new-password" type="password" autoComplete="new-password" minLength="8" maxLength="128" required
              value={passwords.next} onChange={(event) => setPasswords((current) => ({ ...current, next: event.target.value }))} /></div>
          <button className="btn" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Change password'}</button>
        </form>
      </section>
      <div className="page-link-row"><Link to="/my-orders">View my orders</Link><Link to="/address-book">Manage addresses</Link></div>
    </main>
  );
}
