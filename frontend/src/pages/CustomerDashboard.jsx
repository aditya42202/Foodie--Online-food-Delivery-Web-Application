import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import FoodCard from '../components/FoodCard';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useWishlist } from '../context/WishlistContext';
import { api } from '../services/api';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const { orders, products, recentlyViewed, notifications, accountError, reloadUserData } = useStore();
  const { ids: wishlistIds } = useWishlist();
  const [reviews, setReviews] = useState([]);
  const [reviewsError, setReviewsError] = useState('');
  const [loadingReviews, setLoadingReviews] = useState(true);
  const recentProductIds = useMemo(() => [...new Set(orders
    .flatMap((order) => order.items.map((item) => Number(item.id)))
    .filter((id) => Number.isInteger(id)))].slice(0, 4), [orders]);
  const recentProducts = recentProductIds.map((id) => products.find((product) => product.id === id)).filter(Boolean);

  useEffect(() => {
    api.reviews.mine().then(setReviews).catch((error) => setReviewsError(error.message))
      .finally(() => setLoadingReviews(false));
  }, []);

  return <main className="wrapper account-page customer-dashboard">
    <div className="page-heading"><span className="eyebrow">Your Foodie space</span><h1>Hello, {user?.full_name || 'Customer'}!</h1>
      <p>Your orders, saved food and account tools.</p></div>
    {accountError && <p className="form-error" role="alert">{accountError} <button type="button" className="text-button" onClick={reloadUserData}>Retry</button></p>}
    <div className="admin-stats">
      <article className="admin-stat-card"><span>Orders</span><strong>{orders.length}</strong></article>
      <article className="admin-stat-card"><span>Delivered</span><strong>{orders.filter((order) => order.status === 'delivered').length}</strong></article>
      <article className="admin-stat-card"><span>Saved dishes</span><strong>{wishlistIds.length}</strong></article>
      <article className="admin-stat-card"><span>Verified reviews</span><strong>{loadingReviews ? '…' : reviews.length}</strong></article>
    </div>
    <div className="customer-dashboard-grid">
      <section className="checkout-panel"><div className="admin-section-heading"><h2>Recent orders</h2><Link to="/my-orders">View all</Link></div>
        {orders.length ? orders.slice(0, 3).map((order) => <article className="customer-order-row" key={order.id}>
          <div><strong>{order.orderNumber}</strong><small>{new Date(order.createdAt).toLocaleDateString()}</small></div>
          <span>{order.status.replaceAll('_', ' ')}</span><Link to={`/order-tracking/${order.id}`}>Track</Link>
        </article>) : <div className="empty-state"><span>🧾</span><h3>No orders yet</h3><Link className="btn btn-small" to="/menu">Browse the menu</Link></div>}
      </section>
      <section className="checkout-panel"><div className="admin-section-heading"><h2>Account shortcuts</h2></div>
        <div className="customer-shortcuts"><Link to="/profile">Account settings</Link><Link to="/address-book">Delivery addresses</Link><Link to="/wishlist">Saved food</Link><Link to="/my-orders">Orders and invoices</Link></div>
      </section>
    </div>
    {recentProducts.length > 0 && <section className="product-related"><div className="section-heading"><div><span className="eyebrow">From your orders</span><h2>Recently ordered</h2></div></div>
      <div className="card-list">{recentProducts.map((product) => <FoodCard key={product.id} product={product} />)}</div>
    </section>}
    {recentlyViewed.length > 0 && <p className="field-help">You recently viewed {recentlyViewed.length} dishes. <Link to="/menu">Continue exploring</Link>.</p>}
    <section className="checkout-panel customer-reviews"><div className="admin-section-heading"><h2>My reviews</h2></div>
      {reviewsError ? <p className="form-error" role="alert">{reviewsError}</p> : reviews.length ? reviews.map((review) => <article className="food-review" key={review.id}>
        <div><strong>{review.product_name}</strong><span className="card-rating">{'★'.repeat(review.rating)}</span></div><p>{review.comment}</p>
      </article>) : <p className="field-help">{loadingReviews ? 'Loading your reviews…' : 'You have not reviewed any delivered dishes yet.'}</p>}
    </section>
    <section className="checkout-panel customer-notifications"><div className="admin-section-heading"><h2>Latest notifications</h2></div>
      {notifications.length ? notifications.slice(0, 3).map((notification) => <p key={notification.id}><strong>{notification.title}</strong> — {notification.message}</p>)
        : <p className="field-help">No notifications yet.</p>}
    </section>
  </main>;
}
