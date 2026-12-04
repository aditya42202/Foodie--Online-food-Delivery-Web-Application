import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

const money = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`;

export default function Offers() {
  const { applyCoupon, coupons } = useCart();
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [activeCode, setActiveCode] = useState('');

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setActiveCode(code);
      setMessage(`${code} copied. Add items to your cart, then apply it.`);
    } catch (error) {
      console.error('Could not copy the offer code.', error);
      setMessage('Could not copy the code. You can select and copy it manually.');
    }
  };

  const applyOffer = async (code) => {
    const result = await applyCoupon(code);
    setActiveCode(code);
    setMessage(result.message);
  };

  return (
    <main className="wrapper offers-page">
      <div className="page-heading"><span className="eyebrow">Good food, better value</span><h1>Offers & coupons</h1>
        <p>Current coupons published by Foodie.</p></div>
      {message && <p className="offer-feedback" role="status">{message}</p>}
      <section className="coupon-grid" aria-label="Available coupons">
        {coupons.map((offer) => {
          const expiresAt = offer.expires_at ? new Date(offer.expires_at) : null;
          const expired = expiresAt && expiresAt < new Date();
          return <article className="coupon-card" key={offer.id}>
            <span className="eyebrow">{offer.discount_type === 'percent' ? `${offer.discount_value}% off` : `${money(offer.discount_value)} off`}</span>
            <h2>{offer.code}</h2><p>{offer.discount_type === 'percent'
              ? `Save ${offer.discount_value}% on a qualifying order.`
              : `Save ${money(offer.discount_value)} on a qualifying order.`}</p>
            <div className="coupon-conditions"><span>Minimum order <strong>{money(offer.minimum_order)}</strong></span>
              <span>Expires <strong>{expiresAt ? expiresAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No expiry set'}</strong></span></div>
            <div className="coupon-actions">
              <button className="admin-action-button" type="button" onClick={() => copyCode(offer.code)} disabled={Boolean(expired)}>Copy coupon</button>
              {user ? <button className="btn btn-small" type="button" onClick={() => applyOffer(offer.code)} disabled={Boolean(expired)}>Apply coupon</button>
                : <Link className="btn btn-small" to="/login">Sign in to apply</Link>}
            </div>
            {expired && <small className="field-help">This offer has expired.</small>}
          </article>;
        })}
        {coupons.length === 0 && <div className="empty-state"><span>🎟️</span><h3>No offers available</h3><p>No active coupons are currently published.</p></div>}
      </section>
      <p className="field-help offers-hint">Coupon eligibility and final totals are validated by the server at checkout.</p>
      <Link className="btn btn-small" to="/menu">Browse the menu <i className="fa-solid fa-arrow-right" /></Link>
    </main>
  );
}
