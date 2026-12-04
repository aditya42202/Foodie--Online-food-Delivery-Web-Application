import { Link } from 'react-router-dom';
import { readSession } from '../utils/auth';

export default function Footer() {
  const session = readSession();
  return (
    <footer className="site-footer">
      <div className="wrapper footer-grid">
        <div className="footer-brand">
          <Link to="/" className="logo"><span className="logo-mark"><i className="fa-solid fa-utensils" /></span>foodie<span className="logo-dot">.</span></Link>
          <p>Good food, good mood. Bringing a little extra joy to your table, one delivery at a time.</p>
          <div className="footer-socials">
            <a href="https://www.instagram.com/" aria-label="Instagram"><i className="fa-brands fa-instagram" /></a>
            <a href="https://www.facebook.com/" aria-label="Facebook"><i className="fa-brands fa-facebook-f" /></a>
            <a href="https://x.com/" aria-label="X"><i className="fa-brands fa-x-twitter" /></a>
          </div>
        </div>
        <div><h3>Explore</h3><Link to="/menu">Our menu</Link><Link to="/offers">Offers</Link><Link to="/support">Customer support</Link><a href="/#services">How it works</a><a href="/#reviews">Reviews</a></div>
        <div><h3>Account</h3>{!session && <><Link to="/login">Sign in</Link><Link to="/signup">Create account</Link></>}
          {session?.role === 'customer' && <><Link to="/dashboard">Customer dashboard</Link><Link to="/profile">My profile</Link><Link to="/my-orders">My orders</Link></>}
          {session?.role === 'admin' && <Link to="/admin">Admin dashboard</Link>}
          {session?.role === 'delivery_partner' && <Link to="/delivery/dashboard">Partner dashboard</Link>}
          {session?.role === 'restaurant_owner' && <Link to="/restaurant/dashboard">Restaurant dashboard</Link>}
          <Link to="/wishlist">Your wishlist</Link></div>
        <div><h3>Say hello</h3><Link to="/support">Contact support</Link><a href="mailto:hello@foodie.example">hello@foodie.example</a><p>Here for you, every day.</p></div>
      </div>
      <div className="wrapper footer-bottom">
        <span>© 2026 Foodie. Made with love (and a little bit of spice).</span>
        <button className="back-to-top" type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <i className="fa-solid fa-arrow-up" /> Back to top
        </button>
      </div>
    </footer>
  );
}
