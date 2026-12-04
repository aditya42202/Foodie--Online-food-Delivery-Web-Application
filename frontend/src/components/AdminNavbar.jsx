import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

export default function AdminNavbar() {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const showToast = useToast();
  const { logout } = useAuth();
  const signOut = async () => {
    try {
      await logout();
      navigate('/login', { replace: true });
      showToast('You have signed out.');
    } catch (error) {
      showToast(error.message || 'Could not sign out. Please try again.', true);
    }
  };
  return (
    <header className="admin-navbar">
      <div><span className="eyebrow">Foodie storefront</span><h1>Admin dashboard</h1></div>
      <div>
        <button className="icon-button theme-toggle" type="button" onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
          <i className={`fa-regular ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`} />
        </button>
        <Link className="btn btn-small" to="/">View store</Link>
        <button className="admin-action-button" type="button" onClick={signOut}>Sign out</button>
      </div>
    </header>
  );
}
