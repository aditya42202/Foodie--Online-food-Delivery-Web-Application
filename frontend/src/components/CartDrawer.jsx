import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import CartItem from './CartItem';

const money = (amount) => `₹${amount.toLocaleString('en-IN')}`;

export default function CartDrawer({ open, onClose }) {
  const cart = useCart();
  const { products } = useStore();
  const showToast = useToast();
  const [code, setCode] = useState('');
  const [couponMessage, setCouponMessage] = useState(null);

  const submitCoupon = async (event) => {
    event.preventDefault();
    const result = await cart.applyCoupon(code);
    setCouponMessage(result);
    if (result.success) setCode('');
  };

  return (
    <>
      <div className={`drawer-backdrop${open ? ' active' : ''}`} onClick={onClose} />
      <aside className={`cart-tab${open ? ' cart-tab-active' : ''}`} aria-label="Shopping cart" aria-hidden={!open}>
        <div className="cart-header">
          <div><span className="eyebrow">Your order</span><h2>Your cart <span className="cart-heading-count">({cart.itemCount})</span></h2></div>
          <button className="icon-button close-btn" type="button" onClick={onClose} aria-label="Close shopping cart"><i className="fa-solid fa-xmark" /></button>
        </div>
        <div className="cart-list">
          {cart.items.map((item) => <CartItem key={item.lineId} item={item} product={products.find((product) => product.id === item.id)} />)}
        </div>
        {cart.items.length === 0 ? (
          <div className="cart-empty is-visible"><span>🛍️</span><h3>Your cart is waiting</h3><p>Add something delicious to get started.</p>
            <button className="btn btn-small continue-shopping" type="button" onClick={onClose}>Explore the menu</button></div>
        ) : (
          <div className="cart-summary">
            <form className="coupon-form" onSubmit={submitCoupon}>
              <label htmlFor="coupon-code">Have a coupon?</label>
              <div><input id="coupon-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Enter code" autoComplete="off" />
                <button type="submit">Apply</button></div>
              <p className={`coupon-message${(cart.coupon && cart.discount === 0) || (couponMessage && !couponMessage.success) ? ' error' : couponMessage || cart.coupon ? ' success' : ''}`} aria-live="polite">
                {cart.coupon && cart.discount === 0 ? cart.couponError : couponMessage?.message || (cart.coupon ? `${cart.coupon} applied.` : '')}
              </p>
            </form>
            {cart.coupon && <button className="text-button remove-coupon" type="button" onClick={() => {
              cart.removeCoupon();
              setCouponMessage({ success: true, message: 'Coupon removed.' });
            }}>Remove {cart.coupon}</button>}
            <div className="free-delivery-progress" role="progressbar" aria-label="Progress towards free delivery" aria-valuenow={cart.freeDeliveryProgress} aria-valuemin="0" aria-valuemax="100">
              <span style={{ width: `${cart.freeDeliveryProgress}%` }} />
            </div>
            <p className="free-delivery-note">{cart.delivery === 0 ? 'Free delivery applied.' : `Add ₹${Math.max(0, cart.freeDeliveryThreshold - cart.subtotal).toLocaleString('en-IN')} for free delivery.`}</p>
            <div className="summary-row"><span>Subtotal</span><strong>{money(cart.subtotal)}</strong></div>
            <div className="summary-row"><span>Delivery</span><strong>{money(cart.delivery)}</strong></div>
            {cart.discount > 0 && <div className="summary-row"><span>Discount</span><strong>−{money(cart.discount)}</strong></div>}
            <div className="summary-row summary-total"><span>Total</span><strong>{money(cart.total)}</strong></div>
            {cart.subtotal < cart.minOrder && <p className="coupon-message error">Minimum order for this restaurant: {money(cart.minOrder)}.</p>}
            <Link to="/checkout" className="btn checkout-btn" onClick={(event) => {
              if (!cart.items.length) { event.preventDefault(); showToast('Add a dish before checking out.', true); }
              else onClose();
            }}>Go to checkout <i className="fa-solid fa-arrow-right" /></Link>
            <button type="button" className="continue-shopping text-button" onClick={onClose}>Keep browsing</button>
          </div>
        )}
      </aside>
    </>
  );
}
