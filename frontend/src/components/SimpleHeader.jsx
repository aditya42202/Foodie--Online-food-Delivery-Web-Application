import { Link } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';

export default function SimpleHeader() {
  const { theme, toggleTheme } = useTheme();
  return (
    <header className="simple-header">
      <div className="wrapper">
        <Link to="/" className="logo"><span className="logo-mark"><i className="fa-solid fa-utensils" /></span>foodie<span className="logo-dot">.</span></Link>
        <div className="checkout-header-actions">
          <Link className="back-link" to="/menu"><i className="fa-solid fa-arrow-left" /> Back to menu</Link>
          <button className="icon-button theme-toggle" type="button" onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
            <i className={`fa-regular ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`} />
          </button>
        </div>
      </div>
    </header>
  );
}
