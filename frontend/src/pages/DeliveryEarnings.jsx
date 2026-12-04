import { useEffect, useState } from 'react';
import { api } from '../services/api';

const money = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

export default function DeliveryEarnings() {
  const [earnings, setEarnings] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.delivery.earnings().then(setEarnings).catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  return <main className="wrapper account-page"><div className="page-heading"><span className="eyebrow">Delivery partner</span><h1>Earnings</h1>
    <p>Estimated earnings from completed deliveries.</p></div>
    {error ? <div className="empty-state" role="alert"><p>{error}</p></div>
      : loading ? <p role="status">Loading earnings…</p>
        : <section className="admin-stats">
          <article className="admin-stat-card"><span>Estimated earnings</span><strong>{money(earnings.estimated_earnings)}</strong></article>
          <article className="admin-stat-card"><span>Gross delivery fees</span><strong>{money(earnings.gross_delivery_fees)}</strong></article>
          <article className="admin-stat-card"><span>Completed deliveries</span><strong>{earnings.completed_deliveries}</strong></article>
        </section>}
    {earnings && <p className="field-help">Estimated partner share: {Number(earnings.partner_share_rate) * 100}%. This is a calculation from recorded delivery fees, not a payment or payout.</p>}
  </main>;
}
