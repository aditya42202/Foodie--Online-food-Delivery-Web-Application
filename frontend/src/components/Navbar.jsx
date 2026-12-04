import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

function Logo() {
  return <Link to="/" className="logo"><span className="logo-mark"><i className="fa-solid fa-utensils" /></span>foodie<span className="logo-dot">.</span></Link>;
}

export default function Navbar({ onOpenCart }) {
  const { itemCount } = useCart();
  const { user, logout } = useAuth();
  const { notifications, markNotificationsRead } = useStore();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const showToast = useToast();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const links = [['Home', '/'], ['Restaurants', '/restaurants'], ['Explore menu', '/menu'], ['Offers', '/offers'], ['Support', '/support']];
  const signOut = async () => {
    try {
      await logout();
      setMenuOpen(false);
      showToast('You have signed out.');
    } catch (error) {
      showToast(error.message || 'Could not sign out. Please try again.', true);
    }
  };
  useEffect(() => {
    setMenuOpen(false);
    setNotificationsOpen(false);
  }, [location.pathname]);
  return (
    <header className="site-header">
      <nav className="navbar wrapper" aria-label="Main navigation">
        <Logo />
        <ul className="navlist">
          {links.map(([label, to]) => <li key={label}><NavLink to={to}>{label}</NavLink></li>)}
        </ul>
        <div className="header-actions">
          <button className="icon-button theme-toggle" type="button" onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title="Toggle color theme">
            <i className={`fa-regular ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`} />
          </button>
          <Link className="icon-button wishlist-link" to="/wishlist" aria-label="View wishlist" title="Wishlist"><i className="fa-regular fa-heart" /></Link>
          <div className="notification-wrap">
            <button className="icon-button notification-button" type="button" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
              aria-expanded={notificationsOpen} title="Notifications" onClick={() => {
                const opening = !notificationsOpen;
                setNotificationsOpen(opening);
                if (opening) markNotificationsRead();
              }}>
              <i className="fa-regular fa-bell" />{unreadCount > 0 && <span className="notification-count">{unreadCount}</span>}
            </button>
            {notificationsOpen && <section className="notification-panel" aria-label="Notification center">
              <div className="notification-panel-heading"><strong>Notifications</strong></div>
              {notifications.length === 0 ? <p className="field-help">You're all caught up.</p> :
                notifications.slice(0, 6).map((notification) => (
                  <article className={`notification-item${notification.read ? '' : ' unread'}`} key={notification.id}>
                    <strong>{notification.title}</strong><p>{notification.message}</p>
                    <small>{new Date(notification.createdAt).toLocaleString()}</small>
                  </article>
                ))}
              <Link to="/my-orders" onClick={() => setNotificationsOpen(false)}>View my orders</Link>
            </section>}
          </div>
          <button className="icon-button cart-icon" type="button" onClick={onOpenCart} aria-label="Open shopping cart" title="Shopping cart">
            <i className="fa-solid fa-bag-shopping" /><span className="cart-value">{itemCount}</span>
          </button>
          {user && <Link className="icon-button profile-link"
            to={user.role === 'admin' ? '/admin'
              : user.role === 'delivery_partner' ? '/delivery/dashboard'
              : user.role === 'restaurant_owner' ? '/restaurant/dashboard'
              : '/dashboard'}
            aria-label="Open dashboard" title="My dashboard"><i className="fa-regular fa-user" /></Link>}
          {user
            ? <button className="btn btn-small sign-in-link" type="button" onClick={signOut}>Sign out</button>
            : <Link to="/login" className="btn btn-small sign-in-link">Sign in <i className="fa-regular fa-user" /></Link>}
          <button className="icon-button hamburger" type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen}
            onClick={() => setMenuOpen((value) => !value)}>
            <i className={`fa-solid ${menuOpen ? 'fa-xmark' : 'fa-bars'}`} />
          </button>
          <ul className={`mobile-menu${menuOpen ? ' active' : ''}`}>
            {links.map(([label, to]) => <li key={label}><Link to={to} onClick={() => setMenuOpen(false)}>{label}</Link></li>)}
            <li><Link to="/wishlist" onClick={() => setMenuOpen(false)}>Your wishlist</Link></li>
            {user?.role === 'customer' && <li><Link to="/dashboard" onClick={() => setMenuOpen(false)}>Customer dashboard</Link></li>}
            {user?.role === 'delivery_partner' && <li><Link to="/delivery/dashboard" onClick={() => setMenuOpen(false)}>Partner dashboard</Link></li>}
            {user?.role === 'admin' && <li><Link to="/admin" onClick={() => setMenuOpen(false)}>Admin dashboard</Link></li>}
            {user?.role === 'customer' && <li><Link to="/profile" onClick={() => setMenuOpen(false)}>My profile</Link></li>}
            <li><Link to="/my-orders" onClick={() => setMenuOpen(false)}>My orders</Link></li>
            <li><Link to="/offers" onClick={() => setMenuOpen(false)}>Offers</Link></li>
            <li><Link to="/support" onClick={() => setMenuOpen(false)}>Customer support</Link></li>
            <li><Link to="/address-book" onClick={() => setMenuOpen(false)}>Address book</Link></li>
            {user?.role === 'admin' && <li><Link to="/admin" onClick={() => setMenuOpen(false)}>Admin dashboard</Link></li>}
            {user?.role === 'restaurant_owner' && <li><Link to="/restaurant/dashboard" onClick={() => setMenuOpen(false)}>Restaurant dashboard</Link></li>}
            <li>{user
              ? <button className="mobile-account-button" type="button" onClick={signOut}>Sign out</button>
              : <Link to="/login" onClick={() => setMenuOpen(false)}>Sign in / Create account</Link>}</li>
          </ul>
        </div>
      </nav>
    </header>
  );
}
