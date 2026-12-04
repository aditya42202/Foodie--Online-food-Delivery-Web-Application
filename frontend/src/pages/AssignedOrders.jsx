import { useCallback, useEffect, useState } from 'react';
import DeliveryAvailability, { useDeliveryAvailability } from '../components/DeliveryAvailability';
import { api } from '../services/api';

const nextStatus = {
  accepted: ['picked_up', 'Confirm pickup'],
  picked_up: ['out_for_delivery', 'Out for delivery'],
  out_for_delivery: ['delivered', 'Confirm delivery'],
};

export default function AssignedOrders() {
  const { isOnline } = useDeliveryAvailability();
  const [available, setAvailable] = useState([]);
  const [assigned, setAssigned] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyOrder, setBusyOrder] = useState(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [availableRows, assignedRows] = await Promise.all([
        api.delivery.available(),
        api.delivery.assigned(),
      ]);
      setAvailable(availableRows);
      setAssigned(assignedRows.filter((row) => row.status !== 'delivered' && row.status !== 'cancelled'));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload, isOnline]);

  const perform = async (orderId, action) => {
    setBusyOrder(orderId);
    try {
      await action();
      await reload();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyOrder(null);
    }
  };

  return <main className="wrapper account-page">
    <div className="page-heading"><span className="eyebrow">Partner workspace</span><h1>Assigned orders</h1>
      <p>Available pickups and deliveries assigned to your account.</p></div>
    <DeliveryAvailability />
    {error && <div className="empty-state" role="alert"><p>{error}</p><button className="btn btn-small" type="button" onClick={reload}>Try again</button></div>}
    {loading ? <p role="status">Loading delivery requests…</p> : <>
      <section className="admin-section"><h2>Available pickups</h2>
        {available.length ? available.map((delivery) => <article className="checkout-panel saved-address" key={delivery.delivery_id}>
          <h3>Order {delivery.order_number}</h3><p><strong>Restaurant:</strong> {delivery.restaurant}</p>
          <p><strong>Pickup address:</strong> {delivery.restaurant_address}</p>
          <button className="btn btn-small" type="button" disabled={!isOnline || busyOrder === delivery.order_id}
            onClick={() => perform(delivery.order_id, () => api.delivery.accept(delivery.order_id))}>Accept delivery</button>
          <button className="admin-action-button" type="button" disabled={busyOrder === delivery.order_id}
            onClick={() => perform(delivery.order_id, () => api.delivery.reject(delivery.order_id))}>Reject</button>
        </article>) : <div className="empty-state"><h3>No pickup orders available</h3><p>New pickups appear after a restaurant marks an order ready.</p></div>}
      </section>
      <section className="admin-section"><h2>Your active deliveries</h2>
        {assigned.length ? assigned.map((delivery) => <article className="checkout-panel saved-address" key={delivery.delivery_id}>
          <h3>Order {delivery.order_number}</h3><p><strong>Status:</strong> {delivery.status.replaceAll('_', ' ')}</p>
          <p><strong>Restaurant:</strong> {delivery.restaurant}</p><p><strong>Pickup:</strong> {delivery.restaurant_address}</p>
          <p><strong>Deliver to:</strong> {delivery.delivery_address}, {delivery.delivery_city}</p>
          {delivery.status === 'accepted' && <button className="admin-action-button" type="button" disabled={busyOrder === delivery.order_id}
            onClick={() => perform(delivery.order_id, () => api.delivery.release(delivery.order_id))}>Release delivery</button>}
          {nextStatus[delivery.status] && <button className="btn btn-small" type="button" disabled={busyOrder === delivery.order_id}
            onClick={() => perform(delivery.order_id, () => api.delivery.updateStatus(delivery.order_id, nextStatus[delivery.status][0]))}>
            {nextStatus[delivery.status][1]}</button>}
        </article>) : <div className="empty-state"><h3>No active deliveries</h3><p>Accept an available pickup to get started.</p></div>}
      </section>
    </>}
  </main>;
}
