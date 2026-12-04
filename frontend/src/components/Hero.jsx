import { Link } from 'react-router-dom';
import pizza from '../assets/images/pizza.jpg';
import { useAuth } from '../context/AuthContext';

export default function Hero() {
  const { user } = useAuth();

  return (
    <section className="hero wrapper" id="home">
      <div className="hero-copy">
        <span className="eyebrow"><span className="eyebrow-dot" />Browse menus from Foodie restaurants</span>
        <div className="hero-location">
          <i className="fa-solid fa-location-dot" aria-hidden="true" />
          <span><strong>Delivery address</strong><small>Collected securely at checkout</small></span>
          {user?.role === 'customer'
            ? <Link to="/address-book">Manage addresses</Link>
            : <Link to="/login">Sign in</Link>}
        </div>
        <h1>Good food.<br />Good <span>mood.</span></h1>
        <p>Explore restaurant menus and order directly from participating kitchens.</p>
        <div className="hero-actions">
          <Link to="/menu" className="btn">Explore menu <i className="fa-solid fa-arrow-right" /></Link>
          <div className="delivery-note"><span className="delivery-icon"><i className="fa-solid fa-motorcycle" /></span>
            <span><strong>Order updates</strong><small>Track progress in your account</small></span>
          </div>
        </div>
      </div>
      <div className="hero-art">
        <div className="hero-orbit" />
        <img src={pizza} alt="Decorative pizza illustration" />
        <div className="hero-badge"><span>Foodie</span><strong>menu</strong></div>
        <div className="hero-float-card"><span className="float-emoji">🍽️</span><span><strong>Pick your meal</strong><small>from real menus</small></span></div>
      </div>
    </section>
  );
}
