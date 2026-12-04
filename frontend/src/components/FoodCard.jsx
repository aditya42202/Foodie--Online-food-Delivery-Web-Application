import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useWishlist } from '../context/WishlistContext';
import FoodImage from './FoodImage';

export default function FoodCard({ product }) {
  const [showReviews, setShowReviews] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const unavailable = product.available === false;
  const { reviews, addReview, trackProduct, loadProductReviews } = useStore();
  const { addToCart } = useCart();
  const { ids, toggleWishlist } = useWishlist();
  const favorite = ids.includes(product.id);
  const productReviews = reviews[product.id] || [];
  const average = productReviews.length
    ? productReviews.reduce((sum, review) => sum + review.rating, 0) / productReviews.length
    : null;

  const toggleReviews = () => {
    const opening = !showReviews;
    setShowReviews(opening);
    if (opening) {
      trackProduct(product.id);
      loadProductReviews(product.id);
    }
  };

  const submitReview = (event) => {
    event.preventDefault();
    if (!rating || !comment.trim()) return;
    addReview(product.id, { rating, comment: comment.trim() }).then((saved) => {
      if (saved) {
        setRating(0);
        setComment('');
      }
    });
  };

  return (
    <article className={`order-card${product.vegetarian === undefined ? '' : ` type-${product.vegetarian ? 'veg' : 'non-veg'}`}`}>
      <div className="card-image">
        <Link to={`/product/${product.id}`} aria-label={`View ${product.name} details`}><FoodImage src={product.image}
          fallbackSrc={product.gallery?.find((image) => image !== product.image)} category={product.category} alt={product.name} /></Link>
        <button className={`wishlist-button${favorite ? ' is-favorite' : ''}`} type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={`${favorite ? 'Remove from' : 'Add to'} wishlist`} aria-pressed={favorite}>
          <i className={`${favorite ? 'fa-solid' : 'fa-regular'} fa-heart`} aria-hidden="true" />
        </button>
      </div>
      <div className="card-meta">
        <h3><Link to={`/product/${product.id}`}>{product.name}</Link></h3>
        {average !== null && <span className="card-rating">★ {average.toFixed(1)} ({productReviews.length})</span>}
      </div>
      <p className="card-description">{product.description}</p>
      <div className="card-footer">
        <span className="card-price">₹{product.price.toLocaleString('en-IN')} <small>each</small></span>
        <span className="type-label"><span className="type-indicator" aria-hidden="true" />{unavailable ? 'Unavailable' : product.vegetarian === undefined ? 'Dietary info unavailable' : product.vegetarian ? 'Veg' : 'Non-veg'}</span>
        <button className="add-to-cart" type="button" disabled={unavailable} onClick={() => addToCart(product.id)}
          aria-label={unavailable ? `${product.name} is currently unavailable` : `Add ${product.name} to cart`}>
          <i className={`fa-solid ${unavailable ? 'fa-ban' : 'fa-plus'}`} aria-hidden="true" />
        </button>
      </div>
      <button className="review-toggle" type="button" onClick={toggleReviews}>
        {showReviews ? 'Hide reviews' : `Reviews${productReviews.length ? ` (${productReviews.length})` : ''}`}
      </button>
      {showReviews && <div className="food-reviews">
        {productReviews.length > 0 ? productReviews.map((review) => (
          <article className="food-review" key={review.id}>
            <div><strong>{review.name}</strong><span className="card-rating">{'★'.repeat(review.rating)}</span></div>
            <p>{review.comment}</p>
          </article>
        )) : <p className="field-help">No customer reviews yet. Be the first to share one.</p>}
        <form className="review-form" onSubmit={submitReview}>
          <label>Rate this dish</label><div className="star-picker" role="group" aria-label="Choose a rating from 1 to 5">
            {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" aria-label={`${value} star${value === 1 ? '' : 's'}`}
              aria-pressed={rating === value} onClick={() => setRating(value)}>{value <= rating ? '★' : '☆'}</button>)}
          </div>
          <label className="visually-hidden" htmlFor={`review-${product.id}`}>Write a review</label>
          <textarea id={`review-${product.id}`} required maxLength="300" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Share what you thought..." />
          <button className="btn btn-small" type="submit" disabled={!rating || !comment.trim()}>Submit review</button>
        </form>
      </div>}
    </article>
  );
}
