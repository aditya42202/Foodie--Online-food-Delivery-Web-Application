import { useState } from 'react';
import { Link } from 'react-router-dom';
import CartItem from '../components/CartItem';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';

const money = (amount) => `₹${amount.toLocaleString('en-IN')}`;

export default function Cart() {
  const cart = useCart();
  const { products } = useStore();
  const [code, setCode] = useState('');
  const [message, setMessage] = useState(null);

  const applyCoupon = async (event) => {
    event.preventDefault();
    const result = await cart.applyCoupon(code);
    setMessage(result);
    if (result.success) setCode('');
  };

  return (
    <main className="wrapper cart-page">
      <div className="cart-page-heading"><span className="eyebrow">Your order</span><h1>Your cart</h1></div>
      {cart.items.length === 0 ? (
        <div className="empty-state"><span>🛍️</span><h3>Your cart is waiting</h3><p>Add something delicious to get started.</p>
          <Link className="btn btn-small" to="/menu">Explore the menu</Link></div>
      ) : (
        <>
        <div className="cart-page-layout">
          <section className="checkout-panel"><h2>Items ({cart.itemCount})</h2>
            {cart.items.map((item) => <CartItem key={item.lineId} item={item} product={products.find((product) => product.id === item.id)} />)}
          </section>
          <aside className="checkout-panel cart-page-summary">
            <span className="eyebrow">The delicious details</span><h2>Order summary</h2>
            <form className="coupon-form" onSubmit={applyCoupon}>
              <label htmlFor="cart-page-coupon">Have a coupon?</label>
              <div><input id="cart-page-coupon" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Enter code" autoComplete="off" /><button type="submit">Apply</button></div>
              <p className={`coupon-message${(cart.coupon && cart.discount === 0) || (message && !message.success) ? ' error' : message || cart.coupon ? ' success' : ''}`} aria-live="polite">
                {cart.coupon && cart.discount === 0 ? cart.couponError : message?.message || (cart.coupon ? `${cart.coupon} applied.` : '')}</p>
            </form>
            {cart.coupon && <button className="text-button remove-coupon" type="button" onClick={() => {
              cart.removeCoupon();
              setMessage({ success: true, message: 'Coupon removed.' });
            }}>Remove {cart.coupon}</button>}
            <div className="summary-row"><span>Original price</span><strong>{money(cart.subtotal)}</strong></div>
            <div className="summary-row"><span>Delivery charges</span><strong>{money(cart.delivery)}</strong></div>
            {cart.delivery === 0 && cart.subtotal > 0 && <p className="free-delivery-note">Free delivery applied on this order.</p>}
            {cart.delivery > 0 && <p className="free-delivery-note">Add ₹{Math.max(0, cart.freeDeliveryThreshold - cart.subtotal).toLocaleString('en-IN')} more for free delivery.</p>}
            <div className="free-delivery-progress" role="progressbar" aria-label="Progress towards free delivery" aria-valuenow={cart.freeDeliveryProgress} aria-valuemin="0" aria-valuemax="100">
              <span style={{ width: `${cart.freeDeliveryProgress}%` }} />
            </div>
            {cart.subtotal < cart.minOrder && <p className="coupon-message error">Restaurant minimum order is {money(cart.minOrder)}.</p>}
            {cart.discount > 0 && <div className="summary-row"><span>Discount{cart.coupon ? ` (${cart.coupon})` : ''}</span><strong>−{money(cart.discount)}</strong></div>}
            <div className="summary-row summary-total"><span>Final payable amount</span><strong>{money(cart.total)}</strong></div>
            {cart.isMultiRestaurant && <p className="coupon-message error">A cart can only contain one restaurant's food. Remove items from one restaurant to continue.</p>}
            <Link className="btn checkout-btn" to="/checkout">Proceed to checkout <i className="fa-solid fa-arrow-right" /></Link>
            <Link className="text-button" to="/menu">Continue shopping</Link>
          </aside>
        </div>
        {cart.savedItems.length > 0 && <section className="checkout-panel saved-cart-section"><h2>Saved for later ({cart.savedItems.length})</h2>
          {cart.savedItems.map((item) => <div className="checkout-summary-item" key={item.lineId}><strong>{item.name}</strong>
            <button className="text-button" type="button" onClick={() => cart.moveSavedToCart(item.lineId)}>Move to cart</button></div>)}
        </section>}
        </>
      )}
    </main>
  );
}
