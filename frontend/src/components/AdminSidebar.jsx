import { Link } from 'react-router-dom';

export default function AdminSidebar() {
  return (
    <aside className="admin-sidebar">
      <Link to="/" className="logo"><span className="logo-mark"><i className="fa-solid fa-utensils" /></span>foodie<span className="logo-dot">.</span></Link>
      <span className="admin-sidebar-label">DEMO ADMIN</span>
      <nav aria-label="Admin navigation">
        <a href="#overview"><i className="fa-solid fa-chart-pie" /> Overview</a>
        <a href="#admin-analytics"><i className="fa-solid fa-chart-column" /> Analytics</a>
        <a href="#admin-orders"><i className="fa-solid fa-receipt" /> Orders</a>
        <a href="#admin-products"><i className="fa-solid fa-bowl-food" /> Products</a>
        <a href="#admin-restaurants"><i className="fa-solid fa-store" /> Restaurants</a>
        <a href="#admin-users"><i className="fa-solid fa-users" /> Users</a>
        <a href="#admin-coupons"><i className="fa-solid fa-ticket" /> Coupons</a>
      </nav>
      <Link className="admin-store-link" to="/">← Back to storefront</Link>
    </aside>
  );
}
