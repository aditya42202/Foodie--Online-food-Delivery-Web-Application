import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import FoodCard from '../components/FoodCard';
import FoodImage from '../components/FoodImage';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useWishlist } from '../context/WishlistContext';

const money = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`;

export default function ProductDetails() {
  const { id } = useParams();
  const productId = Number(id);
  const { products, reviews, trackProduct, restaurants, loadProductReviews, catalogLoading, catalogError, reloadCatalog } = useStore();
  const { addToCart } = useCart();
  const { ids, toggleWishlist } = useWishlist();
  const [selectedImage, setSelectedImage] = useState('');
  const [zoomed, setZoomed] = useState(false);
  const product = products.find((entry) => entry.id === productId);
  const gallery = [...new Set([product?.image, ...(product?.gallery || [])].filter(Boolean))];
  const restaurant = restaurants.find((entry) => entry.id === Number(product?.restaurantId));
  const productReviews = reviews[productId] || [];

  useEffect(() => {
    if (product) {
      trackProduct(product.id);
      loadProductReviews(product.id);
    }
  }, [product, trackProduct, loadProductReviews]);

  useEffect(() => {
    setSelectedImage(product?.image || '');
    setZoomed(false);
  }, [product?.id, product?.image]);

  const related = useMemo(() => product
    ? products.filter((entry) => entry.id !== product.id && entry.category === product.category).slice(0, 3)
    : [], [products, product]);

  if (catalogError) {
    return <main className="wrapper account-page"><div className="empty-state" role="alert">
      <h3>Product details could not be loaded</h3><p>{catalogError}</p>
      <button className="btn btn-small" type="button" onClick={reloadCatalog}>Try again</button>
    </div></main>;
  }
  if (catalogLoading) return <main className="wrapper account-page"><p role="status">Loading product…</p></main>;
  if (!product) {
    return <main className="wrapper account-page"><div className="empty-state"><span>🍽️</span>
      <h3>We couldn't find that dish</h3><p>It may have been removed from the menu.</p>
      <Link className="btn btn-small" to="/menu">Back to the menu</Link></div></main>;
  }

  const available = product.available !== false && restaurant?.isOpen !== false;
  const dietaryLabel = product.vegetarian === true ? 'Vegetarian'
    : product.vegetarian === false ? 'Non-vegetarian' : 'Dietary information unavailable';

  return (
    <main className="wrapper product-detail-page">
      <nav className="product-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/menu">Menu</Link><span>/</span><span>{product.name}</span></nav>
      <section className="product-detail-layout">
        <div className="product-detail-image">
          <button className={`product-main-image${zoomed ? ' is-zoomed' : ''}`} type="button"
            onClick={() => setZoomed((current) => !current)} aria-label={`${zoomed ? 'Zoom out' : 'Zoom in'} on ${product.name}`}>
            <FoodImage src={selectedImage || product.image}
              fallbackSrc={gallery.find((image) => image !== (selectedImage || product.image))}
              category={product.category} alt={product.name} loading="eager" />
          </button>
          {gallery.length > 1 && <div className="product-image-gallery" aria-label="Product image gallery">
            {gallery.map((image, index) => <button className={image === selectedImage ? 'is-selected' : ''}
              type="button" key={image} aria-label={`View ${product.name} image ${index + 1}`}
              aria-pressed={image === selectedImage} onClick={() => { setSelectedImage(image); setZoomed(false); }}>
              <FoodImage src={image} fallbackSrc={product.image} category={product.category} alt="" />
            </button>)}
          </div>}
        </div>
        <div className="product-detail-copy">
          <span className="eyebrow">{product.category}</span>
          <h1>{product.name}</h1>
          <div className="product-detail-meta">
            {productReviews.length > 0 && <span className="card-rating">★ {(productReviews.reduce((sum, review) => sum + review.rating, 0) / productReviews.length).toFixed(1)} · {productReviews.length} reviews</span>}
            <span className={`type-label${product.vegetarian === undefined ? '' : ` type-${product.vegetarian ? 'veg' : 'non-veg'}`}`}>
              {product.vegetarian !== undefined && <span className="type-indicator" />}{dietaryLabel}</span>
          </div>
          <p className="product-detail-description">{product.description}</p>
          {restaurant && <p className="product-restaurant-link"><strong>From:</strong> <Link to={`/restaurants/${restaurant.id}`}>{restaurant.name}</Link>
            <span> · {restaurant.isOpen === false ? 'Closed' : 'Open'}</span></p>}
          <div className="product-buy-row"><div><span className="field-help">Price</span><strong>{money(product.price)}</strong></div>
            <span className={`availability-label${available ? '' : ' unavailable'}`}><span />{available ? 'Available now' : 'Currently unavailable'}</span></div>
          <div className="product-detail-actions">
            <button className="btn" type="button" disabled={!available} onClick={() => addToCart(product.id)}>
              Add to cart · {money(product.price)} <i className="fa-solid fa-bag-shopping" /></button>
            <button className={`icon-button wishlist-button-detail${ids.includes(product.id) ? ' is-favorite' : ''}`} type="button"
              aria-pressed={ids.includes(product.id)} aria-label={ids.includes(product.id) ? 'Remove from wishlist' : 'Add to wishlist'}
              onClick={() => toggleWishlist(product.id)}>
              <i className={`${ids.includes(product.id) ? 'fa-solid' : 'fa-regular'} fa-heart`} />
            </button>
          </div>
        </div>
      </section>
      <section className="product-related">
        <div className="section-heading collection-heading"><div><span className="eyebrow">Customer feedback</span><h2>Reviews</h2></div></div>
        {productReviews.length ? productReviews.map((review) => <article className="food-review" key={review.id}>
          <div><strong>{review.name}</strong><span className="card-rating">{'★'.repeat(review.rating)}</span></div><p>{review.comment}</p>
        </article>) : <p className="field-help">No verified customer reviews yet.</p>}
      </section>
      {related.length > 0 && <section className="product-related">
        <div className="section-heading collection-heading"><div><span className="eyebrow">More from the menu</span><h2>Related dishes</h2>
          <p>Other available dishes in {product.category}.</p></div></div>
        <div className="card-list">{related.map((entry) => <FoodCard key={entry.id} product={entry} />)}</div>
      </section>}
    </main>
  );
}
