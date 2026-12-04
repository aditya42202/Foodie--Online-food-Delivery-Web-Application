import { useEffect, useState } from 'react';
import { api } from '../services/api';

const money = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

export default function DeliveryHistory() {
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.delivery.history().then(setHistory).catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  return <main className="wrapper account-page"><div className="page-heading"><span className="eyebrow">Your completed work</span><h1>Delivery history</h1>
    <p>Completed deliveries assigned to your account.</p></div>
    {error ? <div className="empty-state" role="alert"><p>{error}</p></div>
      : loading ? <p role="status">Loading delivery history…</p>
        : history.length ? <div className="checkout-panel">{history.map((delivery) => <article className="saved-address" key={delivery.order_id}>
          <strong>Order {delivery.order_number}</strong><p>Delivered {new Date(delivery.delivered_at).toLocaleString()}</p>
          <p>Order total: {money(delivery.order_total)}</p>
        </article>)}</div>
          : <div className="empty-state"><h3>No completed deliveries</h3><p>Your delivered orders will appear here.</p></div>}
  </main>;
}
