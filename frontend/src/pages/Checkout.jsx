import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SimpleHeader from '../components/SimpleHeader';
import FoodImage from '../components/FoodImage';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';

const money = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`;
const emptyAddress = { label: 'Home', recipient_name: '', phone: '', address_line: '', city: '', postal_code: '', is_default: false };

export default function Checkout() {
  const cart = useCart();
  const { user } = useAuth();
  const { createOrder, products } = useStore();
  const [addresses, setAddresses] = useState([]);
  const [address, setAddress] = useState(emptyAddress);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    if (!user || user.role !== 'customer') {
      setLoadingAddresses(false);
      return () => { active = false; };
    }
    api.addresses.list().then((rows) => {
      if (!active) return;
      setAddresses(rows);
      const preferred = rows.find((row) => row.is_default) || rows[0];
      if (preferred) {
        setSelectedAddressId(String(preferred.id));
        setAddress({
          label: preferred.label,
          recipient_name: preferred.recipient_name,
          phone: preferred.phone,
          address_line: preferred.address_line,
          city: preferred.city,
          postal_code: preferred.postal_code,
          is_default: preferred.is_default,
        });
      }
    }).catch((requestError) => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (active) setLoadingAddresses(false);
    });
    return () => { active = false; };
  }, [user]);

  const selectAddress = (event) => {
    const id = event.target.value;
    setSelectedAddressId(id);
    const selected = addresses.find((entry) => String(entry.id) === id);
    setAddress(selected ? {
      label: selected.label,
      recipient_name: selected.recipient_name,
      phone: selected.phone,
      address_line: selected.address_line,
      city: selected.city,
      postal_code: selected.postal_code,
      is_default: selected.is_default,
    } : emptyAddress);
  };

  const placeOrder = async (event) => {
    event.preventDefault();
    if (submitting || order) return;
    if (!event.currentTarget.reportValidity()) return;
    if (!user || user.role !== 'customer') {
      setError('Sign in with a customer account to place an order.');
      return;
    }
    if (!cart.items.length) {
      setError('Your cart is empty. Add a dish before placing an order.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      let addressId = selectedAddressId ? Number(selectedAddressId) : null;
      if (!addressId) {
        const saved = await api.addresses.create(address);
        addressId = saved.id;
        setAddresses((current) => [...current, saved]);
        setSelectedAddressId(String(saved.id));
      }
      const created = await createOrder({
        address_id: addressId,
        payment_method: 'cash_on_delivery',
        coupon_code: cart.coupon || null,
        delivery_instructions: deliveryInstructions.trim() || null,
      });
      if (!created) {
        setError('The order could not be placed. Review the cart and try again.');
        return;
      }
      setOrder(created);
      await cart.clearCart();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="standalone-page">
      <SimpleHeader />
      <main className="checkout-main wrapper">
        <div className="checkout-layout">
          <section className="checkout-panel">
            <span className="eyebrow">Almost there</span><h1>Delivery details</h1>
            {order ? (
              <div className="order-success" role="status"><i className="fa-regular fa-circle-check" /><h2>Order placed</h2>
                <p>Your order <strong>{order.order_number}</strong> was created.</p>
                <Link className="btn btn-small" to={`/order-tracking/${order.id}`}>Track your order</Link>
                <Link className="text-button" to="/my-orders">View all orders</Link></div>
            ) : !user ? (
              <div className="empty-state"><h3>Sign in to continue</h3><p>Orders and delivery addresses are saved to your customer account.</p><Link className="btn btn-small" to="/login">Sign in</Link></div>
            ) : user.role !== 'customer' ? (
              <div className="empty-state"><h3>Customer account required</h3><p>This account cannot place food orders.</p></div>
            ) : cart.items.length === 0 ? (
              <div className="empty-state"><span>🛍️</span><h3>Your cart is empty</h3><p>Add something delicious before checkout.</p><Link className="btn btn-small" to="/menu">Find something delicious</Link></div>
            ) : (
              <form onSubmit={placeOrder}>
                {loadingAddresses ? <p role="status">Loading saved addresses…</p> : addresses.length > 0 && <div className="form-field">
                  <label htmlFor="checkout-address">Choose a saved address</label>
                  <select id="checkout-address" value={selectedAddressId} onChange={selectAddress}>
                    <option value="">Enter a new address</option>
                    {addresses.map((saved) => <option key={saved.id} value={saved.id}>{saved.label} · {saved.address_line.slice(0, 40)}</option>)}
                  </select></div>}
                {!selectedAddressId && <>
                  <div className="form-field"><label htmlFor="address-label">Address label</label><input id="address-label" required maxLength="40" value={address.label} onChange={(event) => setAddress({ ...address, label: event.target.value })} /></div>
                  <div className="form-field"><label htmlFor="customer-name">Recipient name</label><input id="customer-name" required minLength="2" maxLength="100" autoComplete="name" value={address.recipient_name} onChange={(event) => setAddress({ ...address, recipient_name: event.target.value })} /></div>
                  <div className="form-field"><label htmlFor="customer-phone">Phone number</label><input id="customer-phone" type="tel" required minLength="7" maxLength="32" autoComplete="tel" value={address.phone} onChange={(event) => setAddress({ ...address, phone: event.target.value })} /></div>
                  <div className="form-field"><label htmlFor="delivery-address">Street address</label><textarea id="delivery-address" required minLength="5" maxLength="300" autoComplete="street-address" value={address.address_line} onChange={(event) => setAddress({ ...address, address_line: event.target.value })} /></div>
                  <div className="form-field"><label htmlFor="delivery-city">City</label><input id="delivery-city" required maxLength="100" value={address.city} onChange={(event) => setAddress({ ...address, city: event.target.value })} /></div>
                  <div className="form-field"><label htmlFor="delivery-postal">Postal code</label><input id="delivery-postal" required minLength="3" maxLength="20" value={address.postal_code} onChange={(event) => setAddress({ ...address, postal_code: event.target.value })} /></div>
                </>}
                <div className="form-field"><label htmlFor="delivery-instructions">Delivery instructions <span>(optional)</span></label>
                  <textarea id="delivery-instructions" maxLength="300" value={deliveryInstructions} onChange={(event) => setDeliveryInstructions(event.target.value)} placeholder="Landmark or delivery instructions" /></div>
                <h2>Payment method</h2>
                <div className="payment-options"><label className="payment-option">
                  <input type="radio" name="payment" value="cash_on_delivery" checked readOnly />
                  <span><strong>Cash on delivery</strong><small>Pay directly to the delivery partner. Online payments require gateway setup and are not enabled in checkout.</small></span>
                </label></div>
                <p className="form-error checkout-error" aria-live="polite">{error}</p>
                <button className="btn place-order-btn" type="submit" disabled={submitting || loadingAddresses}>{submitting ? 'Placing order...' : 'Place order'} <i className="fa-solid fa-arrow-right" /></button>
              </form>
            )}
          </section>
          <aside className="checkout-panel">
            <span className="eyebrow">The delicious details</span><h2>Your order</h2>
            {cart.items.length > 0 ? <>
              <div className="checkout-summary-list">
                {cart.items.map((item) => {
                  const product = products.find((entry) => entry.id === item.id);
                  const name = item.name || product?.name || 'Food item';
                  const unitPrice = Number(item.unitPrice ?? product?.price ?? 0);
                  return <div className="checkout-summary-item" key={item.lineId || item.id}>
                    <FoodImage src={product?.image || item.image} category={product?.category || item.category} alt={name} />
                    <strong>{name} × {item.quantity}</strong><span>{money(unitPrice * item.quantity)}</span></div>;
                })}
              </div>
              <div className="checkout-totals">
                <div className="summary-row"><span>Subtotal</span><strong>{money(cart.subtotal)}</strong></div>
                <div className="summary-row"><span>Tax</span><strong>{money(cart.tax)}</strong></div>
                <div className="summary-row"><span>Delivery charges</span><strong>{money(cart.delivery)}</strong></div>
                {cart.discount > 0 && <div className="summary-row"><span>Discount{cart.coupon ? ` (${cart.coupon})` : ''}</span><strong>−{money(cart.discount)}</strong></div>}
                <div className="summary-row summary-total"><span>Total payable</span><strong>{money(cart.total)}</strong></div>
              </div>
            </> : <p className="checkout-empty">Your cart is empty. <Link to="/menu">Find something delicious.</Link></p>}
          </aside>
        </div>
      </main>
    </div>
  );
}
