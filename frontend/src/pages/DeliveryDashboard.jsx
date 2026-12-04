import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DeliveryAvailability from '../components/DeliveryAvailability';
import { api } from '../services/api';

const money = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

export default function DeliveryDashboard() {
  const [earnings, setEarnings] = useState(null);
  const [available, setAvailable] = useState([]);
  const [assigned, setAssigned] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([api.delivery.earnings(), api.delivery.available(), api.delivery.assigned()])
      .then(([earningData, availableRows, assignedRows]) => {
        if (!active) return;
        setEarnings(earningData);
        setAvailable(availableRows);
        setAssigned(assignedRows.filter((row) => row.status !== 'delivered' && row.status !== 'cancelled'));
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <main className="wrapper account-page"><div className="page-heading"><span className="eyebrow">Partner workspace</span><h1>Delivery dashboard</h1>
    <p>Manage delivery availability and view your actual assignment and earnings data.</p></div>
    {error ? <div className="empty-state" role="alert"><p>{error}</p><Link className="btn btn-small" to="/delivery/assigned">Open assigned orders</Link></div>
      : loading ? <p role="status">Loading delivery dashboard…</p> : <div className="admin-stats">
        <article className="admin-stat-card"><span>Estimated earnings</span><strong>{money(earnings.estimated_earnings)}</strong></article>
        <article className="admin-stat-card"><span>Completed deliveries</span><strong>{earnings.completed_deliveries}</strong></article>
        <article className="admin-stat-card"><span>Available pickups</span><strong>{available.length}</strong></article>
        <article className="admin-stat-card"><span>Active deliveries</span><strong>{assigned.length}</strong></article>
      </div>}
    {!loading && earnings && <p className="field-help">Estimated earnings use the configured partner share ({Number(earnings.partner_share_rate) * 100}%) of delivery fees.</p>}
    <DeliveryAvailability />
    <nav className="delivery-nav" aria-label="Delivery partner navigation"><Link className="btn btn-small" to="/delivery/assigned">Assigned orders</Link><Link className="btn btn-small" to="/delivery/history">Delivery history</Link><Link className="btn btn-small" to="/delivery/earnings">Earnings</Link></nav></main>;
}
