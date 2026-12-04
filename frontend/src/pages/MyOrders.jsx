import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { downloadInvoice } from '../utils/invoice';
import FoodImage from '../components/FoodImage';
import { api } from '../services/api';

const money = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

export default function MyOrders() {
  const { orders, orderSteps, cancelOrder, products, addReview, accountLoading, accountError, reloadUserData } = useStore();
  const { restoreItems } = useCart();
  const navigate = useNavigate();
  const showToast = useToast();
  const [expanded, setExpanded] = useState('');
  const [cancellationTarget, setCancellationTarget] = useState('');
  const [cancellationReason, setCancellationReason] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState({});

  const customerOrders = orders;
  const filteredOrders = customerOrders.filter((order) => {
    if (statusFilter === 'All') return true;
    return order.status === statusFilter;
  }).filter((order) => !search.trim() ||
    `${order.orderNumber} ${order.items.map((item) => item.name).join(' ')}`.toLowerCase().includes(search.trim().toLowerCase()));

  const reorder = async (order) => {
    if (await restoreItems(order.items)) navigate('/cart');
  };

  const submitCancellation = async (order) => {
    if (!cancellationReason.trim()) {
      showToast('Add a reason before cancelling your order.', true);
      return;
    }
    if (!window.confirm(`Are you sure you want to cancel order ${order.orderNumber}?`)) return;
    if (await cancelOrder(order.id, cancellationReason)) {
      showToast(`Order ${order.id} cancelled.`);
      setCancellationTarget('');
      setCancellationReason('');
    } else {
      showToast('This order can no longer be cancelled.', true);
    }
  };

  const downloadInvoice = async (order) => {
    try {
      const invoice = await api.orders.invoice(order.id);
      downloadInvoice(invoice, order.orderNumber);
    } catch (error) {
      showToast(error.message, true);
    }
  };

  return (
    <main className="wrapper account-page">
      <div className="page-heading"><span className="eyebrow">Good food memories</span><h1>My orders</h1>
        <p>Check past orders, track a delivery, or get your favourites again.</p></div>
      {accountError ? <div className="empty-state" role="alert"><p>{accountError}</p><button className="btn btn-small" type="button" onClick={reloadUserData}>Try again</button></div>
        : accountLoading ? <div className="empty-state" role="status">Loading your orders…</div>
        : customerOrders.length === 0 ? (
        <div className="empty-state"><span>🧾</span><h3>No orders just yet</h3><p>Your Foodie orders will show up here after checkout.</p>
          <Link className="btn btn-small" to="/menu">Explore the menu</Link></div>
      ) : (
        <>
        <div className="order-history-tools"><label htmlFor="order-search">Search orders</label>
          <input id="order-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Order ID, food or customer" />
          <label htmlFor="order-status-filter">Filter by status</label><select id="order-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            {['All', ...orderSteps, 'cancelled'].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
          </select></div>
        <div className="orders-list">
          {filteredOrders.length === 0 && <div className="empty-state"><span>🔎</span><h3>No matching orders</h3><p>Change your search or status filter.</p></div>}
          {filteredOrders.map((order) => {
            const status = order.status;
            const detailsOpen = expanded === order.id;
            const firstItem = order.items[0];
            const firstProduct = products.find((entry) => entry.id === Number(firstItem?.id));
            return (
              <article className="checkout-panel order-card-panel" key={order.id}>
                <div className="order-panel-heading">
                  <div><span className="eyebrow">Order ID</span><h2>{order.orderNumber}</h2><p>{new Date(order.createdAt).toLocaleString()}</p></div>
                  <span className="status-pill">{status.replaceAll('_', ' ')}</span>
                </div>
                <div className="order-summary-line">
                  <span>{order.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} food items</span>
                  {firstItem && <FoodImage src={firstProduct?.image || firstItem.image}
                    category={firstProduct?.category || firstItem.category} alt={firstItem.name || firstProduct?.name || 'Order food'} />}
                  <strong>{money(order.total)}</strong>
                </div>
                <div className="order-actions">
                  <button className="text-button" type="button" onClick={() => setExpanded(detailsOpen ? '' : order.id)}>{detailsOpen ? 'Hide details' : 'View order details'}</button>
                  <Link className="text-button" to={`/order-tracking/${order.id}`}>Track order</Link>
                  <button className="btn btn-small" type="button" onClick={() => reorder(order)}>Reorder</button>
                  <button className="text-button" type="button" onClick={() => downloadInvoice(order)}>Download invoice</button>
                  {order.status !== 'cancelled' && order.statusIndex < 2 && <button className="text-button cancel-order-button" type="button"
                    onClick={() => { setCancellationTarget(order.id); setCancellationReason(''); }}>Cancel order</button>}
                </div>
                {cancellationTarget === order.id && <div className="cancellation-form">
                  <label htmlFor={`cancel-reason-${order.id}`}>Why are you cancelling?</label>
                  <textarea id={`cancel-reason-${order.id}`} value={cancellationReason} maxLength="300"
                    onChange={(event) => setCancellationReason(event.target.value)} placeholder="Add a cancellation reason..." />
                  <p className="field-help">Cancellation is only available before food preparation starts.</p>
                  <div><button className="btn btn-small cancel-confirm-button" type="button" disabled={!cancellationReason.trim()} onClick={() => submitCancellation(order)}>Confirm cancellation</button>
                    <button className="text-button" type="button" onClick={() => setCancellationTarget('')}>Keep order</button></div>
                </div>}
                {detailsOpen && <div className="order-details">
                  {order.items.map((item) => {
                    const product = products.find((entry) => entry.id === Number(item.id));
                    const unitPrice = Number(item.unitPrice ?? product?.price ?? 0);
                    const name = item.name || product?.name || 'Food item';
                    return <div className="checkout-summary-item" key={item.lineId || item.id}>
                      <FoodImage src={product?.image || item.image} category={product?.category || item.category} alt={name} />
                      <strong>{name} × {item.quantity}
                        {item.customization?.size && <small className="checkout-item-options"> · {item.customization.size}</small>}</strong>
                      <span>{money(unitPrice * item.quantity)}</span></div>;
                  })}
                  <p><strong>Payment:</strong> {order.paymentMethod === 'cash_on_delivery' ? 'Cash on delivery' : order.paymentMethod}</p>
                  <p><strong>Payment status:</strong> {order.paymentStatus}</p>
                  <div className="checkout-totals">
                    <div className="summary-row"><span>Subtotal</span><strong>{money(order.subtotal || 0)}</strong></div>
                    <div className="summary-row"><span>Tax</span><strong>{money(order.tax || 0)}</strong></div>
                    <div className="summary-row"><span>Delivery</span><strong>{money(order.deliveryCharge || 0)}</strong></div>
                      {order.discount > 0 && <div className="summary-row"><span>Discount</span><strong>−{money(order.discount)}</strong></div>}
                    <div className="summary-row summary-total"><span>Order total</span><strong>{money(order.total)}</strong></div>
                  </div>
                  {status === 'delivered' && order.items.some((item) => item.id) && <div className="order-feedback"><label htmlFor={`feedback-${order.id}`}>Review a dish in your order</label>
                    <div className="star-picker" role="group" aria-label="Choose a rating from 1 to 5">
                      {[1, 2, 3, 4, 5].map((rating) => <button key={rating} type="button" aria-label={`${rating} star${rating === 1 ? '' : 's'}`}
                        aria-pressed={feedback[order.id]?.rating === rating}
                        onClick={() => setFeedback((current) => ({ ...current, [order.id]: { ...current[order.id], rating } }))}>
                        {rating <= (feedback[order.id]?.rating || 0) ? '★' : '☆'}
                      </button>)}
                    </div>
                    <textarea id={`feedback-${order.id}`} maxLength="300" value={feedback[order.id]?.comment || ''}
                      onChange={(event) => setFeedback((current) => ({ ...current, [order.id]: { ...current[order.id], comment: event.target.value } }))} />
                    <button className="btn btn-small" type="button" disabled={!feedback[order.id]?.rating || !feedback[order.id]?.comment?.trim()}
                      onClick={async () => {
                        const review = feedback[order.id];
                        const reviewableItem = order.items.find((item) => item.id);
                        const saved = await addReview(reviewableItem.id, {
                          rating: review.rating, comment: review.comment.trim(),
                        });
                        if (saved) setFeedback((current) => ({ ...current, [order.id]: { rating: 0, comment: '' } }));
                      }}>Submit review</button></div>}
                </div>}
              </article>
            );
          })}
        </div>
        </>
      )}
    </main>
  );
}
