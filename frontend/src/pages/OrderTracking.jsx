import { Link, useParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import FoodImage from '../components/FoodImage';

export default function OrderTracking() {
  const { id } = useParams();
  const { orders, orderSteps, products, accountLoading, accountError, reloadUserData } = useStore();
  const order = orders.find((entry) => String(entry.id) === id);

  if (accountLoading) {
    return <main className="wrapper account-page"><div className="empty-state" role="status">Loading order status…</div></main>;
  }
  if (accountError) {
    return <main className="wrapper account-page"><div className="empty-state" role="alert">
      <p>{accountError}</p><button className="btn btn-small" type="button" onClick={reloadUserData}>Try again</button>
    </div></main>;
  }
  if (!order) {
    return <main className="wrapper account-page"><div className="empty-state"><span>🔎</span>
      <h3>We couldn't find that order</h3><p>Check the order ID and try again.</p><Link className="btn btn-small" to="/my-orders">Go to my orders</Link></div></main>;
  }

  const statusIndex = orderSteps.indexOf(order.status);
  const cancelled = order.status === 'cancelled';
  const progress = cancelled ? 0 : statusIndex < 0 ? 0 : Math.round(statusIndex / (orderSteps.length - 1) * 100);

  return (
    <main className="wrapper account-page">
      <div className="page-heading"><span className="eyebrow">Your delivery</span><h1>Track order</h1>
        <p>Order <strong>{order.orderNumber}</strong> · {new Date(order.createdAt).toLocaleString()}</p></div>
      <section className="checkout-panel tracking-panel">
        <div className="tracking-order-items" aria-label="Items in this order">
          {order.items.map((item) => {
            const product = products.find((entry) => entry.id === Number(item.id));
            const name = item.name || product?.name || 'Food item';
            return <div className="tracking-order-item" key={item.lineId || item.id}>
              <FoodImage src={product?.image || item.image} category={product?.category || item.category} alt={name} />
              <span>{name} × {item.quantity}</span>
            </div>;
          })}
        </div>
        <div className="tracking-heading"><div><span className="eyebrow">Current status</span><h2>{cancelled ? 'Cancelled' : order.status.replaceAll('_', ' ')}</h2></div>
          <i className={`fa-solid ${cancelled || statusIndex === orderSteps.length - 1 ? 'fa-circle-check' : 'fa-truck-fast'}`} aria-hidden="true" /></div>
        <div className={`delivery-estimate${cancelled ? ' cancelled' : ''}`} role="status">
          <strong>{cancelled ? 'This order was cancelled.' : `Latest status: ${order.status.replaceAll('_', ' ')}.`}</strong>
        </div>
        <div className="delivery-progress" role="progressbar" aria-label="Order status progress" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100">
          <span style={{ width: `${progress}%` }} />
        </div>
        {!cancelled && <ol className="order-timeline">
          {orderSteps.map((step, index) => (
            <li className={`${index < statusIndex ? 'complete' : ''}${index === statusIndex ? ' current' : ''}`} key={step}>
              <span className="timeline-dot">{index < statusIndex ? <i className="fa-solid fa-check" /> : index + 1}</span>
              <div><strong>{step.replaceAll('_', ' ')}</strong><small>{index < statusIndex ? 'Complete' : index === statusIndex ? 'Current status' : 'Awaiting update'}</small></div>
            </li>
          ))}
        </ol>}
        {cancelled && order.cancellationReason && <p className="cancellation-reason"><strong>Cancellation reason:</strong> {order.cancellationReason}</p>}
        <p className="field-help">Status updates are recorded by restaurant and delivery partner actions.</p>
      </section>
      <Link className="text-button tracking-back" to="/my-orders">Back to my orders</Link>
    </main>
  );
}
