import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import FoodCard from '../components/FoodCard';
import FoodImage from '../components/FoodImage';
import RestaurantCard from '../components/RestaurantCard';

export default function RestaurantDetails() {
  const { id } = useParams();
  const { restaurants, products, reviews, loadProductReviews, catalogLoading, catalogError, reloadCatalog } = useStore();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const restaurant = restaurants.find((item) => item.id === Number(id));
  const matchingProducts = restaurant
    ? products.filter((product) => Number(product.restaurantId) === restaurant.id)
    : [];
  useEffect(() => {
    matchingProducts.forEach((product) => loadProductReviews(product.id));
  }, [restaurant?.id, products, loadProductReviews]);

  if (catalogError) return <main className="wrapper account-page"><div className="empty-state" role="alert"><p>{catalogError}</p><button className="btn btn-small" type="button" onClick={reloadCatalog}>Try again</button></div></main>;
  if (catalogLoading) return <main className="wrapper account-page"><p role="status">Loading restaurant…</p></main>;
  if (!restaurant) return <main className="wrapper account-page"><div className="empty-state"><span>🍽️</span><h1>Restaurant not found</h1><Link className="btn btn-small" to="/restaurants">Browse restaurants</Link></div></main>;

  const availability = restaurant.isOpen !== false;
  const categories = [...new Set(matchingProducts.map((product) => product.category).filter(Boolean))];
  const menuProducts = matchingProducts.filter((product) =>
    (category === 'All' || product.category === category) &&
    `${product.name} ${product.description || ''}`
      .toLowerCase().includes(search.trim().toLowerCase()));
  const customerReviews = matchingProducts.flatMap((product) =>
    (reviews[product.id] || []).map((review) => ({ ...review, productName: product.name })))
    .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
  const similarRestaurants = restaurants.filter((entry) => entry.id !== restaurant.id &&
    entry.isOpen !== false && entry.categoryId === restaurant.categoryId).slice(0, 4);

  return (
    <main className="wrapper account-page">
      <nav className="product-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/restaurants">Restaurants</Link><span>/</span><span>{restaurant.name}</span></nav>
      <section className="restaurant-hero"><div className="restaurant-hero-visual">
        <FoodImage className="restaurant-banner" src={restaurant.banner || restaurant.image}
          fallbackSrc={restaurant.gallery?.[0]} alt={`${restaurant.name} cuisine`} />
        <img className="restaurant-logo" src={restaurant.logo} alt={`${restaurant.name} logo`} />
      </div><div><span className="eyebrow">Restaurant details</span><h1>{restaurant.name}</h1><p>{restaurant.description}</p>
        <div className="product-detail-meta">
          <span className={`availability-label${availability ? '' : ' unavailable'}`}><span />{availability ? 'Open now' : 'Currently closed'}</span></div>
        <p><strong>Address:</strong> {restaurant.address}, {restaurant.city}</p>
        <p><strong>Minimum order:</strong> ₹{restaurant.minOrder}</p></div></section>
      {restaurant.gallery?.length > 0 && <section className="restaurant-gallery" aria-label={`${restaurant.name} food gallery`}>
        {restaurant.gallery.map((image, index) => <FoodImage key={image} src={image} fallbackSrc={restaurant.banner}
          alt={`${restaurant.name} menu photo ${index + 1}`} />)}
      </section>}
      <section className="product-related restaurant-menu">
        <div className="section-heading"><div><span className="eyebrow">Fresh from the kitchen</span><h2>Explore the menu</h2>
          <p>{matchingProducts.length} menu items from {restaurant.name}.</p></div></div>
        <div className="restaurant-menu-tools">
          <div className="search-field"><label className="visually-hidden" htmlFor="restaurant-menu-search">Search this menu</label>
            <i className="fa-solid fa-magnifying-glass" /><input id="restaurant-menu-search" value={search}
              onChange={(event) => setSearch(event.target.value)} placeholder="Search menu items" /></div>
          <div className="restaurant-category-filters" role="group" aria-label="Filter menu by category">
            {['All', ...categories].map((item) => <button key={item} type="button"
              className={category === item ? 'active' : ''} aria-pressed={category === item}
              onClick={() => setCategory(item)}>{item}</button>)}
          </div>
        </div>
        {!availability && <p className="field-help">This restaurant is closed. Menu items cannot be ordered right now.</p>}
        {menuProducts.length ? <div className="card-list">{menuProducts.map((product) => <FoodCard key={product.id} product={{ ...product, available: availability && product.available !== false }} />)}</div> :
          <div className="empty-state"><span>🍽️</span><h3>{matchingProducts.length ? 'No dishes match your search' : 'No menu items yet'}</h3>
            <p>{matchingProducts.length ? 'Try another dish name or category.' : 'This restaurant has not added dishes to its menu.'}</p>
            {(search || category !== 'All') && <button className="btn btn-small" type="button"
              onClick={() => { setSearch(''); setCategory('All'); }}>Clear menu filters</button>}</div>}
      </section>
      <section className="product-related restaurant-reviews">
        <div className="section-heading"><div><span className="eyebrow">Diner feedback</span><h2>Customer reviews</h2></div></div>
        {customerReviews.length ? <div className="restaurant-review-list">{customerReviews.slice(0, 8).map((review) =>
          <article className="food-review" key={review.id}>
            <div><strong>{review.name}</strong><span className="card-rating">{'★'.repeat(review.rating)}</span></div>
            <p>{review.comment}</p><small>{review.productName}</small>
          </article>)}</div> :
          <div className="empty-state"><span>💬</span><h3>No reviews yet</h3><p>Customer dish reviews will appear here.</p></div>}
      </section>
      {similarRestaurants.length > 0 && <section className="product-related">
        <div className="section-heading"><div><span className="eyebrow">More good food nearby</span><h2>Similar restaurants</h2></div></div>
        <div className="card-list">{similarRestaurants.map((entry) =>
          <RestaurantCard key={entry.id} restaurant={entry} />)}</div>
      </section>}
    </main>
  );
}
