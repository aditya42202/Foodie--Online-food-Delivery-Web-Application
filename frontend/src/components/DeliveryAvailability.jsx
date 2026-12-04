import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';

export function useDeliveryAvailability() {
  const [isOnline, setIsOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const showToast = useToast();

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const state = await api.delivery.getAvailability();
      setIsOnline(state.is_online);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const updateAvailability = useCallback(async (nextValue) => {
    setLoading(true);
    try {
      const state = await api.delivery.availability(nextValue);
      setIsOnline(state.is_online);
      setError('');
      showToast(`You are now ${state.is_online ? 'online' : 'offline'}.`);
    } catch (requestError) {
      setError(requestError.message);
      showToast(requestError.message, true);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  return { isOnline, setIsOnline: updateAvailability, loading, error, reload };
}

export default function DeliveryAvailability() {
  const { isOnline, setIsOnline, loading, error, reload } = useDeliveryAvailability();

  return (
    <section className="delivery-availability checkout-panel" aria-label="Delivery availability">
      <div>
        <span className={`availability-label${isOnline ? '' : ' unavailable'}`}><span />{loading ? 'Checking availability…' : isOnline ? 'Online and accepting orders' : 'Offline'}</span>
        <p className="field-help">{isOnline ? 'New pickup requests will be shown in your available orders.' : 'You will not receive new pickup requests while offline.'}</p>
        {error && <p className="form-error" role="alert">{error} <button type="button" className="text-button" onClick={reload}>Retry</button></p>}
      </div>
      <button className="admin-action-button" type="button" aria-pressed={isOnline} disabled={loading || Boolean(error)}
        onClick={() => setIsOnline(!isOnline)}>
        Go {isOnline ? 'offline' : 'online'}
      </button>
    </section>
  );
}
